import { NextRequest, NextResponse } from "next/server";
import { fetchAnalyticsSnapshot } from "@/lib/ga4";
import { fetchMetaAdsSnapshot } from "@/lib/metaAds";
import { askGroqCombined } from "@/lib/groq";
import { askGeminiCombined } from "@/lib/gemini";
import { resolveMetaAdsIntent, resolveVoiceIntent } from "@/lib/intents";
import { createChatRecord } from "@/lib/mongodb";
import {
  type ConversationChannel,
  extractCombinedAnswerAndSuggestions,
  getCombinedFollowUpSuggestions,
} from "@/lib/aiContext";
import {
  DATE_PRESETS,
  detectDateRangeFromQuery,
  resolveDateRange,
  toIsoDateRange,
} from "@/lib/dateRange";

function fmtMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      query?: string;
      site?: string;
      account?: string;
      preset?: string;
      startDate?: string;
      endDate?: string;
      sessionId?: string;
      channel?: ConversationChannel;
      history?: Array<{ query: string; answer: string }>;
    };

    const query = body.query?.trim() || "Summarize our GA4 website traffic and Meta Ads performance";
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
    const gaRange = detectedRange ?? resolveDateRange(activePreset, body.startDate, body.endDate);
    const metaRange = toIsoDateRange(gaRange);

    const presetLabel =
      DATE_PRESETS.find((p) => p.value === activePreset)?.label ?? activePreset;
    const dateRangeLabel = detectedRange
      ? `${detectedRange.label} (${metaRange.since} to ${metaRange.until})`
      : `${presetLabel} (${metaRange.since} to ${metaRange.until})`;

    const [gaSnapshot, metaSnapshot] = await Promise.all([
      fetchAnalyticsSnapshot(body.site, {
        startDate: gaRange.startDate,
        endDate: gaRange.endDate,
      }),
      fetchMetaAdsSnapshot(body.account, metaRange),
    ]);

    const groqRaw = await askGroqCombined(
      query,
      gaSnapshot,
      metaSnapshot,
      history,
      dateRangeLabel,
      channel
    );
    if (groqRaw) {
      const { answer, followUps } = extractCombinedAnswerAndSuggestions(groqRaw, query);
      await createChatRecord({
        sessionId,
        source: "combined",
        query,
        answer,
        intent: "combined_groq_ai",
        mode: "groq",
      });
      return NextResponse.json({
        query,
        intent: "combined_groq_ai",
        mode: "groq",
        dateRangeLabel,
        answer,
        followUps,
      });
    }

    const geminiRaw = await askGeminiCombined(
      query,
      gaSnapshot,
      metaSnapshot,
      history,
      dateRangeLabel,
      channel
    );
    if (geminiRaw) {
      const { answer, followUps } = extractCombinedAnswerAndSuggestions(geminiRaw, query);
      await createChatRecord({
        sessionId,
        source: "combined",
        query,
        answer,
        intent: "combined_gemini_ai",
        mode: "gemini",
      });
      return NextResponse.json({
        query,
        intent: "combined_gemini_ai",
        mode: "gemini",
        dateRangeLabel,
        answer,
        followUps,
      });
    }

    const qLower = query.toLowerCase();
    const asksAds =
      /\b(ad|ads|meta|facebook|instagram|fb|ig|spend|spent|cpl|cpc|cpm|ctr|roas|campaign|creative|fatigue|inquir|admission|lead)\b/i.test(
        qLower
      );
    const asksGa =
      /\b(ga4|website|visitor|visitors|active|page|pages|pageview|city|cities|country|countries|device|mobile|desktop|browser|session|traffic|source)\b/i.test(
        qLower
      );

    let answer: string;
    if (asksAds && !asksGa) {
      answer = resolveMetaAdsIntent(query, metaSnapshot, dateRangeLabel).answer;
    } else if (asksGa && !asksAds) {
      answer = resolveVoiceIntent(query, gaSnapshot, dateRangeLabel).answer;
    } else {
      answer = `Across ${dateRangeLabel}, GA4 recorded ${gaSnapshot.todayVisitors.toLocaleString()} visitors (${gaSnapshot.todayPageViews.toLocaleString()} pageviews, ${gaSnapshot.activeUsers} active now) on ${gaSnapshot.siteName}, while Meta Ads (${metaSnapshot.accountName}) spent ${fmtMoney(metaSnapshot.spend, metaSnapshot.currency)} for ${metaSnapshot.linkClicks.toLocaleString()} link clicks and ${metaSnapshot.results} results at ${fmtMoney(metaSnapshot.costPerResult, metaSnapshot.currency)} CPL.`;
    }
    const followUps = getCombinedFollowUpSuggestions(query);
    await createChatRecord({
      sessionId,
      source: "combined",
      query,
      answer,
      intent: "combined_rules",
      mode: "rules",
    });

    return NextResponse.json({
      query,
      intent: "combined_rules",
      mode: "rules",
      dateRangeLabel,
      answer,
      followUps,
    });
  } catch (error) {
    console.error("POST /api/meta-ads/combined error:", error);
    return NextResponse.json(
      { error: "Failed to process combined analytics query" },
      { status: 500 }
    );
  }
}
