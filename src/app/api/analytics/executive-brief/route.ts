import { NextRequest, NextResponse } from "next/server";
import { fetchAnalyticsSnapshot, type AnalyticsSnapshot } from "@/lib/ga4";
import { DATE_PRESETS, resolveDateRange } from "@/lib/dateRange";
import { askGroqAnalytics } from "@/lib/groq";
import { askGeminiAnalytics } from "@/lib/gemini";
import { buildDeterministicBrief } from "@/lib/executiveSummary";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      site?: string;
      preset?: string;
      startDate?: string;
      endDate?: string;
      snapshot?: AnalyticsSnapshot;
    };

    const preset = body.preset ?? "last_7_days";
    const dateRange = resolveDateRange(preset, body.startDate, body.endDate);
    const presetLabel =
      DATE_PRESETS.find((p) => p.value === preset)?.label ?? preset;
    const rangeLabel = `${presetLabel} (${dateRange.startDate} to ${dateRange.endDate})`;

    const snapshot =
      body.snapshot ?? (await fetchAnalyticsSnapshot(body.site, dateRange));

    const briefPrompt = `Create a crisp 3-bullet executive manager briefing summarizing the key metrics, growth vs previous period, audience quality (new vs returning, engagement rate, bounce rate, avg session time), top country/source, and key pages/events for ${rangeLabel}. Start each line with "- " and output ONLY the 3 bullets without SUGGESIONS:.`;

    const aiRaw =
      (await askGroqAnalytics(briefPrompt, snapshot, [], rangeLabel, "chat")) ??
      (await askGeminiAnalytics(briefPrompt, snapshot, [], rangeLabel, "chat"));

    if (aiRaw) {
      const cleaned = aiRaw
        .replace(/\n?\s*SUGGESTIONS:[\s\S]*$/i, "")
        .split("\n")
        .map((line) => line.replace(/^[-•*\d.)\s]+/, "").trim())
        .filter((line) => line.length > 10)
        .slice(0, 4);

      if (cleaned.length >= 2) {
        return NextResponse.json({ bullets: cleaned, mode: "ai", rangeLabel });
      }
    }

    return NextResponse.json({
      bullets: buildDeterministicBrief(snapshot, presetLabel),
      mode: "summary",
      rangeLabel,
    });
  } catch (error) {
    console.error("POST /api/analytics/executive-brief error:", error);
    return NextResponse.json(
      { error: "Failed to build executive brief" },
      { status: 500 }
    );
  }
}
