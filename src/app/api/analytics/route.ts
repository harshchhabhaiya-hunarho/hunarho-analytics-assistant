import { NextRequest, NextResponse } from "next/server";
import { fetchAnalyticsSnapshot } from "@/lib/ga4";
import { askGeminiAnalytics } from "@/lib/gemini";
import { askGroqAnalytics } from "@/lib/groq";
import { resolveVoiceIntent } from "@/lib/intents";
import { saveSnapshotIfDue, createChatRecord } from "@/lib/mongodb";
import { getConfiguredSites } from "@/lib/sites";
import { detectPresetFromQuery, resolveDateRange } from "@/lib/dateRange";

export async function GET(req: NextRequest) {
  try {
    const siteId = req.nextUrl.searchParams.get("site") ?? undefined;
    const preset = req.nextUrl.searchParams.get("preset");
    const startDate = req.nextUrl.searchParams.get("startDate");
    const endDate = req.nextUrl.searchParams.get("endDate");
    const dateRange = resolveDateRange(preset, startDate, endDate);

    const snapshot = await fetchAnalyticsSnapshot(siteId, dateRange);
    const sites = getConfiguredSites().map(({ id, name, url, propertyId }) => ({
      id,
      name,
      url,
      configured: Boolean(propertyId),
    }));
    void saveSnapshotIfDue(snapshot);
    return NextResponse.json({ ...snapshot, sites });
  } catch (error) {
    console.error("GA4 GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics data" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      query?: string;
      site?: string;
      preset?: string;
      startDate?: string;
      endDate?: string;
      sessionId?: string;
      history?: Array<{ query: string; answer: string }>;
    };
    const query = body.query?.trim() || "How many people are active right now?";
    const history = Array.isArray(body.history) ? body.history : [];
    const sessionId = body.sessionId;
    const detectedPreset = detectPresetFromQuery(query);
    const activePreset = detectedPreset ?? body.preset ?? "today";
    const dateRange = resolveDateRange(activePreset, body.startDate, body.endDate);
    const dateRangeLabel = `${dateRange.startDate} to ${dateRange.endDate}`;

    const snapshot = await fetchAnalyticsSnapshot(body.site, dateRange);

    const groqAnswer = await askGroqAnalytics(query, snapshot, history, dateRangeLabel);
    if (groqAnswer) {
      void createChatRecord({ sessionId, query, answer: groqAnswer, intent: "groq_ai", mode: "groq" });
      return NextResponse.json({
        query,
        intent: "groq_ai",
        mode: "groq",
        answer: groqAnswer,
        snapshot,
      });
    }

    const geminiAnswer = await askGeminiAnalytics(query, snapshot, history, dateRangeLabel);
    if (geminiAnswer) {
      void createChatRecord({ sessionId, query, answer: geminiAnswer, intent: "gemini_ai", mode: "gemini" });
      return NextResponse.json({
        query,
        intent: "gemini_ai",
        mode: "gemini",
        answer: geminiAnswer,
        snapshot,
      });
    }

    const { intent, answer } = resolveVoiceIntent(query, snapshot);
    void createChatRecord({ sessionId, query, answer, intent, mode: "rules" });

    return NextResponse.json({
      query,
      intent,
      mode: "rules",
      answer,
      snapshot,
    });
  } catch (error) {
    console.error("GA4 POST error:", error);
    return NextResponse.json(
      { error: "Failed to process voice analytics query" },
      { status: 500 }
    );
  }
}
