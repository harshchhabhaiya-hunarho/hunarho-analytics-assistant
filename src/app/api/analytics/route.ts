import { NextRequest, NextResponse } from "next/server";
import { fetchAnalyticsSnapshot } from "@/lib/ga4";
import { askGeminiAnalytics } from "@/lib/gemini";
import { askGroqAnalytics } from "@/lib/groq";
import { resolveVoiceIntent } from "@/lib/intents";
import { saveSnapshotIfDue, createChatRecord } from "@/lib/mongodb";
import { getConfiguredSites } from "@/lib/sites";
import { getRequestUser } from "@/lib/auth";
import {
  type ConversationChannel,
  extractAnswerAndSuggestions,
  getFollowUpSuggestions,
} from "@/lib/aiContext";
import {
  DATE_PRESETS,
  detectDateRangeFromQuery,
  resolveDateRange,
} from "@/lib/dateRange";

export async function GET(req: NextRequest) {
  const siteId = req.nextUrl.searchParams.get("site") ?? undefined;
  const preset = req.nextUrl.searchParams.get("preset");
  const startDate = req.nextUrl.searchParams.get("startDate");
  const endDate = req.nextUrl.searchParams.get("endDate");
  try {
    const dateRange = resolveDateRange(preset, startDate, endDate);

    const snapshot = await fetchAnalyticsSnapshot(siteId, dateRange);
    const sites = getConfiguredSites().map(({ id, name, url, propertyId }) => ({
      id,
      name,
      url,
      configured: Boolean(propertyId),
    }));
    await saveSnapshotIfDue(snapshot);
    return NextResponse.json(
      { ...snapshot, sites },
      { headers: { "Cache-Control": "no-store" } }
    );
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
      channel?: ConversationChannel;
      history?: Array<{ query: string; answer: string }>;
    };
    const query = body.query?.trim() || "How many people are active right now?";
    const channel: ConversationChannel = body.channel === "live" ? "live" : "chat";
    const history = Array.isArray(body.history) ? body.history : [];
    const sessionId = body.sessionId;
    const sessionUser = await getRequestUser(req);

    // Preserve active conversational date range from recent turns if the follow-up omits one
    let detectedRange = detectDateRangeFromQuery(query);
    if (!detectedRange && history.length > 0) {
      for (let i = history.length - 1; i >= 0; i--) {
        const fromHistory = detectDateRangeFromQuery(history[i]?.query ?? "");
        if (fromHistory) {
          detectedRange = fromHistory;
          break;
        }
      }
    }

    const activePreset = body.preset ?? "last_7_days";
    const dateRange =
      detectedRange ??
      resolveDateRange(activePreset, body.startDate, body.endDate);
    const presetLabel =
      DATE_PRESETS.find((p) => p.value === activePreset)?.label ?? activePreset;
    const dateRangeLabel = detectedRange
      ? `${detectedRange.label} (${detectedRange.startDate} to ${detectedRange.endDate})`
      : `${presetLabel} (${dateRange.startDate} to ${dateRange.endDate})`;

    const snapshot = await fetchAnalyticsSnapshot(body.site, {
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
    });

    const groqRaw = await askGroqAnalytics(query, snapshot, history, dateRangeLabel, channel);
    if (groqRaw) {
      const { answer, followUps } = extractAnswerAndSuggestions(
        groqRaw,
        query,
        snapshot,
        dateRangeLabel
      );
      await createChatRecord({
        sessionId,
        userId: sessionUser?.userId,
        userName: sessionUser?.userName,
        query,
        answer,
        intent: "groq_ai",
        mode: "groq",
      });
      return NextResponse.json({
        query,
        intent: "groq_ai",
        mode: "groq",
        dateRangeLabel,
        answer,
        followUps,
        snapshot,
      });
    }

    const geminiRaw = await askGeminiAnalytics(query, snapshot, history, dateRangeLabel, channel);
    if (geminiRaw) {
      const { answer, followUps } = extractAnswerAndSuggestions(
        geminiRaw,
        query,
        snapshot,
        dateRangeLabel
      );
      await createChatRecord({
        sessionId,
        userId: sessionUser?.userId,
        userName: sessionUser?.userName,
        query,
        answer,
        intent: "gemini_ai",
        mode: "gemini",
      });
      return NextResponse.json({
        query,
        intent: "gemini_ai",
        mode: "gemini",
        dateRangeLabel,
        answer,
        followUps,
        snapshot,
      });
    }

    const { intent, answer } = resolveVoiceIntent(query, snapshot, dateRangeLabel);
    const followUps = getFollowUpSuggestions(query, snapshot, dateRangeLabel);
    await createChatRecord({
      sessionId,
      userId: sessionUser?.userId,
      userName: sessionUser?.userName,
      query,
      answer,
      intent,
      mode: "rules",
    });

    return NextResponse.json({
      query,
      intent,
      mode: "rules",
      dateRangeLabel,
      answer,
      followUps,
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
