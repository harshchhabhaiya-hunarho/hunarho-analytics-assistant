import { NextRequest, NextResponse } from "next/server";
import { fetchMetaAdsSnapshot, type MetaAdsSnapshot } from "@/lib/metaAds";
import { DATE_PRESETS, resolveIsoDateRange } from "@/lib/dateRange";
import { askGroqMetaAds } from "@/lib/groq";
import { askGeminiMetaAds } from "@/lib/gemini";
import { buildDeterministicMetaBrief } from "@/lib/executiveSummary";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      account?: string;
      preset?: string;
      startDate?: string;
      endDate?: string;
      snapshot?: MetaAdsSnapshot;
    };

    const preset = body.preset ?? "last_7_days";
    const isoRange = resolveIsoDateRange(preset, body.startDate, body.endDate);
    const presetLabel = DATE_PRESETS.find((p) => p.value === preset)?.label ?? preset;
    const rangeLabel = `${presetLabel} (${isoRange.since} to ${isoRange.until})`;

    const snapshot = body.snapshot ?? (await fetchMetaAdsSnapshot(body.account, isoRange));

    const briefPrompt = `Create a crisp 3-bullet executive Meta Ads briefing summarizing total spend & growth vs prior period, top campaign & platform (Facebook vs Instagram), CPL/ROAS efficiency, and any fatigue or budget alerts for ${rangeLabel}. Start each line with "- " and output ONLY the 3 bullets without SUGGESTIONS:.`;

    const aiRaw =
      (await askGroqMetaAds(briefPrompt, snapshot, [], rangeLabel, "chat")) ??
      (await askGeminiMetaAds(briefPrompt, snapshot, [], rangeLabel, "chat"));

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
      bullets: buildDeterministicMetaBrief(snapshot, presetLabel),
      mode: "summary",
      rangeLabel,
    });
  } catch (error) {
    console.error("POST /api/meta-ads/executive-brief error:", error);
    return NextResponse.json(
      { error: "Failed to build Meta Ads executive brief" },
      { status: 500 }
    );
  }
}
