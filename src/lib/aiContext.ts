import type { AnalyticsSnapshot } from "./ga4";
import type { MetaAdsSnapshot } from "./metaAds";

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

export function getMetaAdsSystemPrompt(channel: ConversationChannel = "chat"): string {
  if (channel === "live") {
    return `You are Hunarho Ads AI, a warm, sharp performance-marketing voice copilot for Meta Ads Manager (Facebook & Instagram Ads).
Rules:
- Keep answers concise (1-3 natural spoken sentences) with NO markdown, NO asterisks, NO bullet lists.
- Use ONLY the provided Meta Ads data for selectedDateRange; never invent numbers.
- Cite exact spend, currency, CTR, CPC, CPL (costPerResult), results/leads, or ROAS when relevant.
- Remember prior turns seamlessly for follow-up questions ("what about Instagram?", "which creative won?").`;
  }

  return `You are Hunarho Ads AI, an expert Meta Ads Manager copilot (Facebook & Instagram Marketing API).
Have a clear, analytical conversation using ONLY the provided Meta Ads snapshot.
Rules:
- Always cite exact numbers with currency, percentages, or ROAS multipliers where helpful.
- Compare current metrics against previous period totals, highlight winning vs. fatigued creatives/campaigns, and flag wasted spend when present.
- Keep responses concise (2-4 sentences or short structured points).
- At the very end of your response, add ONE line starting exactly with "SUGGESTIONS:" containing 3 short follow-up questions separated by " | ".
- Never invent numbers.`;
}

export function buildMetaAdsPrompt(
  query: string,
  snapshot: MetaAdsSnapshot,
  dateRangeLabel: string
): string {
  const compact = {
    account: snapshot.accountName,
    currency: snapshot.currency,
    isDemoPreview: snapshot.isDemo,
    selectedDateRange: dateRangeLabel,
    spend: snapshot.spend,
    prevSpend: snapshot.prevSpend,
    impressions: snapshot.impressions,
    reach: snapshot.reach,
    frequency: snapshot.frequency,
    clicks: snapshot.clicks,
    linkClicks: snapshot.linkClicks,
    landingPageViews: snapshot.landingPageViews,
    ctrPct: snapshot.ctr,
    linkCtrPct: snapshot.linkCtr,
    cpc: snapshot.cpc,
    prevCpc: snapshot.prevCpc,
    cpm: snapshot.cpm,
    leads: snapshot.leads,
    purchases: snapshot.purchases,
    results: snapshot.results,
    prevResults: snapshot.prevResults,
    costPerResult: snapshot.costPerResult,
    purchaseValue: snapshot.purchaseValue,
    roas: snapshot.roas,
    topCampaigns: snapshot.campaigns.slice(0, 8).map((c) => ({
      name: c.name,
      status: c.effectiveStatus,
      objective: c.objective,
      spend: c.spend,
      ctr: c.ctr,
      cpc: c.cpc,
      frequency: c.frequency,
      results: c.results,
      costPerResult: c.costPerResult,
      roas: c.roas,
    })),
    topCreatives: snapshot.creatives.slice(0, 6).map((cr) => ({
      adName: cr.adName,
      spend: cr.spend,
      ctr: cr.ctr,
      results: cr.results,
      costPerResult: cr.costPerResult,
      hookRatePct: cr.hookRate,
      holdRatePct: cr.holdRate,
    })),
    platforms: snapshot.platforms,
    placements: snapshot.placements.slice(0, 6),
    topCountries: snapshot.topCountries.slice(0, 6),
    alerts: snapshot.alerts.map((a) => ({ severity: a.severity, title: a.title, detail: a.detail })),
    dailyTrend: snapshot.dailyTrend.slice(-31),
    accountBreakdown: snapshot.accountBreakdown,
  };

  return `Selected Date Range: ${dateRangeLabel}\nMeta Ads Data (already filtered for ${dateRangeLabel}):\n${JSON.stringify(compact)}\n\nUser Question: "${query}"`;
}

export function getMetaAdsFollowUpSuggestions(
  query: string,
  snapshot: MetaAdsSnapshot
): string[] {
  const q = query.toLowerCase();
  const candidates: string[] = [];

  if (!q.includes("campaign") && snapshot.campaigns.length > 0) {
    candidates.push("Which campaign has the lowest cost per result?");
  }
  if (!q.includes("instagram") && !q.includes("platform") && snapshot.platforms.length > 0) {
    candidates.push("Compare Facebook vs Instagram performance");
  }
  if (!q.includes("creative") && !q.includes("ad") && snapshot.creatives.length > 0) {
    candidates.push("Which ad creative is performing best?");
  }
  if (!q.includes("fatigue") && !q.includes("alert")) {
    candidates.push("Are there any ad fatigue or budget alerts?");
  }
  if (!q.includes("roas") && snapshot.purchaseValue > 0) {
    candidates.push("What is our ROAS across campaigns?");
  }

  return candidates.slice(0, 3);
}

export function extractMetaAnswerAndSuggestions(
  rawText: string,
  query: string,
  snapshot: MetaAdsSnapshot
): { answer: string; followUps: string[] } {
  const markerMatch = rawText.match(/\n?\s*SUGGESTIONS:\s*(.+)$/i);
  if (!markerMatch) {
    return {
      answer: rawText.trim(),
      followUps: getMetaAdsFollowUpSuggestions(query, snapshot),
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
    followUps: parsed.length > 0 ? parsed : getMetaAdsFollowUpSuggestions(query, snapshot),
  };
}

export function getCombinedSystemPrompt(channel: ConversationChannel = "chat"): string {
  if (channel === "live") {
    return `You are Hunarho Growth AI, a unified voice analytics & paid ads copilot with access to BOTH Google Analytics 4 (GA4) website data AND Meta Ads Manager data.
Rules:
- Keep answers concise (1-3 natural spoken sentences) with NO markdown, NO asterisks, or bullet lists.
- Respond dynamically based on what the user asks:
  * If they ask about website traffic, visitors, pages, cities, or devices -> answer from GA4.
  * If they ask about Meta Ads, ad spend, campaigns, CPL, leads/inquiries, ROAS, Facebook vs Instagram, or ad fatigue -> answer from Meta Ads.
  * If they ask about both or give a broad overview ("how are we doing?") -> include BOTH GA4 website metrics AND Meta Ads performance in one cohesive answer.
- Remember conversation context seamlessly across turns and never invent numbers.`;
  }

  return `You are Hunarho Growth AI, an executive analytics & paid ads copilot with access to BOTH Google Analytics 4 (GA4) website analytics AND Meta Ads Manager data.
Respond dynamically to whatever the user asks:
- Website-focused question (visitors, pages, cities, devices, organic/direct sources) -> answer clearly from GA4.
- Ads-focused question (ad spend, campaigns, CPL, inquiries, CTR, ROAS, creatives, Facebook vs Instagram, fatigue) -> answer clearly from Meta Ads.
- Broad or combined question (overview, funnel, spend vs website sessions, ROI) -> connect BOTH Meta Ads and GA4 metrics together.
Rules:
- Use ONLY the provided live GA4 and Meta Ads snapshots; never invent numbers.
- Keep responses crisp, structured, and easy to scan.
- At the very end of your response, add ONE line starting exactly with "SUGGESTIONS:" containing 3 short follow-up questions separated by " | ".`;
}

export function buildCombinedPrompt(
  query: string,
  gaSnapshot: AnalyticsSnapshot,
  metaSnapshot: MetaAdsSnapshot,
  dateRangeLabel: string
): string {
  const metaUtmSources = (gaSnapshot.topSources ?? []).filter((s) =>
    /(facebook|fb|instagram|ig|meta)/i.test(s.source)
  );
  const gaSessionsFromMeta = metaUtmSources.reduce((acc, s) => acc + s.sessions, 0);

  const payload = {
    selectedDateRange: dateRangeLabel,
    ga4: {
      website: gaSnapshot.siteName,
      realtimeActiveUsers: gaSnapshot.activeUsers,
      visitors: gaSnapshot.todayVisitors,
      prevVisitors: gaSnapshot.prevVisitors,
      pageViews: gaSnapshot.todayPageViews,
      sessions: gaSnapshot.sessions,
      engagementRatePct:
        gaSnapshot.engagementRate !== undefined
          ? Number((gaSnapshot.engagementRate * 100).toFixed(1))
          : undefined,
      topPages: gaSnapshot.topPages.slice(0, 6),
      topCountries: gaSnapshot.topCountries.slice(0, 6),
      topCities: (gaSnapshot.topCities ?? []).slice(0, 8),
      topSources: gaSnapshot.topSources.slice(0, 6),
      topChannels: (gaSnapshot.topChannels ?? []).slice(0, 5),
      devices: gaSnapshot.devices,
      metaUtmSourcesInGa4: metaUtmSources,
      gaSessionsFromMetaUtms: gaSessionsFromMeta,
    },
    metaAds: {
      account: metaSnapshot.accountName,
      currency: metaSnapshot.currency,
      isDemoPreview: metaSnapshot.isDemo,
      spend: metaSnapshot.spend,
      prevSpend: metaSnapshot.prevSpend,
      impressions: metaSnapshot.impressions,
      reach: metaSnapshot.reach,
      frequency: metaSnapshot.frequency,
      clicks: metaSnapshot.clicks,
      linkClicks: metaSnapshot.linkClicks,
      ctrPct: metaSnapshot.ctr,
      cpc: metaSnapshot.cpc,
      results: metaSnapshot.results,
      costPerResult: metaSnapshot.costPerResult,
      roas: metaSnapshot.roas,
      budgetPacing: metaSnapshot.budgetPacing,
      topCampaigns: metaSnapshot.campaigns.slice(0, 6).map((c) => ({
        name: c.name,
        spend: c.spend,
        results: c.results,
        costPerResult: c.costPerResult,
        ctr: c.ctr,
        frequency: c.frequency,
      })),
      topCreatives: metaSnapshot.creatives.slice(0, 5).map((cr) => ({
        adName: cr.adName,
        spend: cr.spend,
        ctr: cr.ctr,
        results: cr.results,
        costPerResult: cr.costPerResult,
      })),
      platforms: metaSnapshot.platforms,
      topCountries: metaSnapshot.topCountries.slice(0, 5),
      alerts: metaSnapshot.alerts.map((a) => a.title),
    },
    crossChannelFunnel: {
      metaLinkClicks: metaSnapshot.linkClicks,
      ga4MetaSessions: gaSessionsFromMeta,
      clickToSessionPct:
        metaSnapshot.linkClicks > 0 && gaSessionsFromMeta > 0
          ? Number(((gaSessionsFromMeta / metaSnapshot.linkClicks) * 100).toFixed(1))
          : 0,
      costPerGa4MetaSession:
        gaSessionsFromMeta > 0
          ? Number((metaSnapshot.spend / gaSessionsFromMeta).toFixed(2))
          : 0,
    },
  };

  return `Selected Date Range: ${dateRangeLabel}\nUnified GA4 + Meta Ads Snapshot:\n${JSON.stringify(payload)}\n\nUser Question: "${query}"`;
}

export function getCombinedFollowUpSuggestions(query: string): string[] {
  const q = query.toLowerCase();
  const candidates = [
    !q.includes("drop") && !q.includes("click")
      ? "How well do Meta link clicks convert into GA4 sessions?"
      : null,
    !q.includes("campaign")
      ? "Which Meta campaign brings the best ROI vs website traffic?"
      : null,
    !q.includes("page")
      ? "Which website pages get the most engagement right now?"
      : null,
    !q.includes("fatigue")
      ? "Are any Meta ads fatigued or wasting budget?"
      : null,
  ].filter((x): x is string => Boolean(x));

  return candidates.slice(0, 3);
}

export function extractCombinedAnswerAndSuggestions(
  rawText: string,
  query: string
): { answer: string; followUps: string[] } {
  const markerMatch = rawText.match(/\n?\s*SUGGESTIONS:\s*(.+)$/i);
  if (!markerMatch) {
    return {
      answer: rawText.trim(),
      followUps: getCombinedFollowUpSuggestions(query),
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
    followUps: parsed.length > 0 ? parsed : getCombinedFollowUpSuggestions(query),
  };
}
