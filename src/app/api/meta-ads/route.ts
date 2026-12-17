import { NextRequest, NextResponse } from "next/server";
import { fetchMetaAdsSnapshot } from "@/lib/metaAds";
import { getAvailableMetaAccounts } from "@/lib/metaAccounts";
import { askGroqMetaAds } from "@/lib/groq";
import { askGeminiMetaAds } from "@/lib/gemini";
import { resolveMetaAdsIntent } from "@/lib/intents";
import { createChatRecord, saveMetaSnapshotIfDue } from "@/lib/mongodb";
import {
  type ConversationChannel,
  extractMetaAnswerAndSuggestions,
  getMetaAdsFollowUpSuggestions,
} from "@/lib/aiContext";
import {
  DATE_PRESETS,
  detectDateRangeFromQuery,
  resolveIsoDateRange,
  toIsoDateRange,
} from "@/lib/dateRange";

export async function GET(req: NextRequest) {
  const accountId = req.nextUrl.searchParams.get("account") ?? undefined;
  const preset = req.nextUrl.searchParams.get("preset") ?? "last_7_days";
  const startDate = req.nextUrl.searchParams.get("startDate");
  const endDate = req.nextUrl.searchParams.get("endDate");

  try {
    const dateRange = resolveIsoDateRange(preset, startDate, endDate);
    const snapshot = await fetchMetaAdsSnapshot(accountId, dateRange);
    const accounts = getAvailableMetaAccounts().map(
      ({ id, name, accountId: actId, currency, configured }) => ({
        id,
        name,
        accountId: actId,
        currency,
        configured,
      })
    );

    await saveMetaSnapshotIfDue(snapshot);

    return NextResponse.json(
      { ...snapshot, accounts },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Meta Ads GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch Meta Ads data" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      query?: string;
      account?: string;
      preset?: string;
      startDate?: string;
      endDate?: string;
      sessionId?: string;
      channel?: ConversationChannel;
      history?: Array<{ query: string; answer: string }>;
    };

    const query = body.query?.trim() || "How are our Meta Ads performing?";
    const channel: ConversationChannel = body.channel === "live" ? "live" : "chat";
    const history = Array.isArray(body.history) ? body.history : [];
    const sessionId = body.sessionId;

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
    const isoRange = detectedRange
      ? toIsoDateRange(detectedRange)
      : resolveIsoDateRange(activePreset, body.startDate, body.endDate);

    const presetLabel =
      DATE_PRESETS.find((p) => p.value === activePreset)?.label ?? activePreset;
    const dateRangeLabel = detectedRange
      ? `${detectedRange.label} (${isoRange.since} to ${isoRange.until})`
      : `${presetLabel} (${isoRange.since} to ${isoRange.until})`;

    const snapshot = await fetchMetaAdsSnapshot(body.account, isoRange);

    const groqRaw = await askGroqMetaAds(query, snapshot, history, dateRangeLabel, channel);
    if (groqRaw) {
      const { answer, followUps } = extractMetaAnswerAndSuggestions(groqRaw, query, snapshot);
      await createChatRecord({
        sessionId,
        source: "meta",
        query,
        answer,
        intent: "meta_groq_ai",
        mode: "groq",
      });
      return NextResponse.json({
        query,
        intent: "meta_groq_ai",
        mode: "groq",
        dateRangeLabel,
        answer,
        followUps,
        snapshot,
      });
    }

    const geminiRaw = await askGeminiMetaAds(query, snapshot, history, dateRangeLabel, channel);
    if (geminiRaw) {
      const { answer, followUps } = extractMetaAnswerAndSuggestions(geminiRaw, query, snapshot);
      await createChatRecord({
        sessionId,
        source: "meta",
        query,
        answer,
        intent: "meta_gemini_ai",
        mode: "gemini",
      });
      return NextResponse.json({
        query,
        intent: "meta_gemini_ai",
        mode: "gemini",
        dateRangeLabel,
        answer,
        followUps,
        snapshot,
      });
    }

    const { intent, answer } = resolveMetaAdsIntent(query, snapshot, dateRangeLabel);
    const followUps = getMetaAdsFollowUpSuggestions(query, snapshot);
    await createChatRecord({
      sessionId,
      source: "meta",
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
    console.error("Meta Ads POST error:", error);
    return NextResponse.json(
      { error: "Failed to process Meta Ads query" },
      { status: 500 }
    );
  }
}
