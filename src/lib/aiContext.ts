import type { AnalyticsSnapshot } from "./ga4";

export type ConversationChannel = "chat" | "live";

export function getAISystemPrompt(channel: ConversationChannel = "chat"): string {
  if (channel === "live") {
    return `You are Hunarho Analytics AI, a warm, articulate, conversational voice analytics partner.
Speak naturally as if talking directly to a teammate reviewing their website performance.
Rules:
- Keep answers concise (1-3 natural spoken sentences) with NO markdown, NO asterisks, NO bullet lists, and NO symbols.
- Use ONLY the provided live GA4 data; totalVisitorsInSelectedRange and totalPageViewsInSelectedRange reflect selectedDateRange (not just today).
- Remember prior conversation turns seamlessly for follow-up questions (e.g. "what about mobile?" or "which city?").
- When helpful, add one brief analytical insight (like a top share percentage or peak day) or invite a natural next question.
- Never invent numbers. If data is missing or zero, say so honestly and helpfully.`;
  }

  return `You are Hunarho Analytics AI, a warm, insightful, conversational website analytics copilot.
Have a genuinely helpful dialogue with the user: answer clearly, remember conversation context across turns, surface key percentages or comparisons (such as desktop vs mobile share, top route paths like / or /contact, peak days, or pages per visitor), and offer actionable observations.
Rules:
- Use ONLY the provided live GA4 data; totalVisitorsInSelectedRange and totalPageViewsInSelectedRange reflect selectedDateRange (e.g. "Last 1 month", "Last 7 days"), NOT just today.
- Keep responses well-structured, concise, and easy to scan (2-4 sentences, or brief clear points for rankings). Avoid noisy markdown clutter.
- Remember previous turns in history when answering follow-ups ("what about countries?", "compare that", "why?").
- If the user greets you or asks generally, respond warmly and highlight a quick live snapshot.
- At the very end of your response, add ONE line starting exactly with "SUGGESTIONS:" containing 3 short, relevant follow-up questions separated by " | " that the user might naturally ask next.
- Never invent numbers.`;
}

/**
 * Compacts the GA4 snapshot into a token-efficient JSON payload with unambiguous
 * range-scoped metric keys so Groq and Gemini never hit payload limits or confuse
 * selected-range totals with today's numbers.
 */
export function buildAnalyticsPrompt(
  query: string,
  snapshot: AnalyticsSnapshot,
  dateRangeLabel: string
): string {
  const avgPagesPerVisitor =
    snapshot.todayVisitors > 0
      ? Number((snapshot.todayPageViews / snapshot.todayVisitors).toFixed(2))
      : 0;

  const peakDay = (snapshot.dailyTrend ?? []).reduce<{
    date: string;
    visitors: number;
    pageViews: number;
  } | null>((best, cur) => (!best || cur.visitors > best.visitors ? cur : best), null);

  const compactSnapshot = {
    website: snapshot.siteName,
    selectedDateRange: dateRangeLabel,
    realtimeActiveUsersLast30Min: snapshot.activeUsers,
    totalVisitorsInSelectedRange: snapshot.todayVisitors,
    totalPageViewsInSelectedRange: snapshot.todayPageViews,
    previousPeriodVisitors: snapshot.prevVisitors,
    previousPeriodPageViews: snapshot.prevPageViews,
    newUsers: snapshot.newUsers,
    returningUsers: snapshot.returningUsers,
    sessions: snapshot.sessions,
    engagementRatePct:
      snapshot.engagementRate !== undefined
        ? Number((snapshot.engagementRate * 100).toFixed(1))
        : undefined,
    bounceRatePct:
      snapshot.bounceRate !== undefined
        ? Number((snapshot.bounceRate * 100).toFixed(1))
        : undefined,
    avgSessionSeconds: snapshot.avgSessionSeconds,
    avgPagesPerVisitor,
    topEvents: (snapshot.topEvents ?? []).slice(0, 8),
    peakDayInTrend: peakDay,
    topPages: snapshot.topPages.slice(0, 8),
    topCountries: snapshot.topCountries.slice(0, 8),
    topCities: (snapshot.topCities ?? []).slice(0, 15),
    topSources: snapshot.topSources.slice(0, 6),
    topChannels: (snapshot.topChannels ?? []).slice(0, 6),
    devices: snapshot.devices,
    topBrowsers: (snapshot.topBrowsers ?? []).slice(0, 5),
    topOS: (snapshot.topOS ?? []).slice(0, 5),
    dailyTrendDays: snapshot.dailyTrend?.length ?? 0,
    dailyTrend: (snapshot.dailyTrend ?? []).slice(-31),
    siteBreakdown: snapshot.siteBreakdown,
  };

  return `Selected Date Range: ${dateRangeLabel}\nGA4 Data (already filtered for ${dateRangeLabel}):\n${JSON.stringify(compactSnapshot)}\n\nUser Question: "${query}"`;
}

export function getFollowUpSuggestions(
  query: string,
  snapshot: AnalyticsSnapshot,
  dateRangeLabel: string
): string[] {
  const q = query.toLowerCase();
  const candidates: string[] = [];

  if (!q.includes("page") && snapshot.topPages.length > 0) {
    candidates.push("Which pages got the most views?");
  }
  if (!q.includes("country") && !q.includes("countries") && snapshot.topCountries.length > 0) {
    candidates.push("Which countries are bringing the most visitors?");
  }
  if (!q.includes("city") && !q.includes("cities") && (snapshot.topCities?.length ?? 0) > 0) {
    candidates.push("What are the top cities?");
  }
  if (!q.includes("device") && !q.includes("mobile") && !q.includes("desktop")) {
    candidates.push("Compare desktop vs mobile users");
  }
  if (!q.includes("source") && !q.includes("channel") && snapshot.topSources.length > 0) {
    candidates.push("Where is our traffic coming from?");
  }
  if (!q.includes("month") && !dateRangeLabel.toLowerCase().includes("1 month")) {
    candidates.push("How did we perform in the last 1 month?");
  }
  if (!q.includes("trend") && !q.includes("peak") && (snapshot.dailyTrend?.length ?? 0) > 1) {
    candidates.push("Which day had the highest traffic?");
  }

  return candidates.slice(0, 3);
}

export function extractAnswerAndSuggestions(
  rawText: string,
  query: string,
  snapshot: AnalyticsSnapshot,
  dateRangeLabel: string
): { answer: string; followUps: string[] } {
  const markerMatch = rawText.match(/\n?\s*SUGGESTIONS:\s*(.+)$/i);
  if (!markerMatch) {
    return {
      answer: rawText.trim(),
      followUps: getFollowUpSuggestions(query, snapshot, dateRangeLabel),
    };
  }

  const answer = rawText.slice(0, markerMatch.index).trim();
  const parsed = markerMatch[1]
    .split("|")
    .map((s) => s.trim().replace(/^[-•\d.)\s]+/, ""))
    .filter((s) => s.length > 4)
    .slice(0, 3);

  return {
    answer: answer || rawText.trim(),
    followUps:
      parsed.length > 0 ? parsed : getFollowUpSuggestions(query, snapshot, dateRangeLabel),
  };
}
