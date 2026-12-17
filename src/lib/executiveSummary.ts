import type { AnalyticsSnapshot } from "./ga4";
import type { MetaAdsSnapshot } from "./metaAds";

export function formatSessionDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "0s";
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

export function buildDeterministicBrief(
  snapshot: AnalyticsSnapshot,
  rangeLabel: string
): string[] {
  const prev = snapshot.prevVisitors ?? 0;
  const pct =
    prev > 0
      ? Math.round(((snapshot.todayVisitors - prev) / prev) * 100)
      : snapshot.todayVisitors > 0
        ? 100
        : 0;
  const growthText =
    prev > 0
      ? `${pct >= 0 ? "+" : ""}${pct}% vs previous period (${prev.toLocaleString()})`
      : snapshot.todayVisitors > 0
        ? "up vs 0 in prior period"
        : "flat";

  const newU = snapshot.newUsers ?? 0;
  const retU = snapshot.returningUsers ?? 0;
  const totalSplit = Math.max(newU + retU, 1);
  const newPct = snapshot.todayVisitors > 0 ? Math.round((newU / totalSplit) * 100) : 0;
  const retPct = snapshot.todayVisitors > 0 ? Math.max(0, 100 - newPct) : 0;
  const engPct =
    snapshot.engagementRate !== undefined
      ? (snapshot.engagementRate * 100).toFixed(1)
      : "0.0";
  const avgTime = formatSessionDuration(snapshot.avgSessionSeconds ?? 0);

  const topCountry = snapshot.topCountries[0];
  const topSource = snapshot.topSources[0];
  const contactViews = snapshot.topPages
    .filter((p) => (p.path ?? "").toLowerCase().includes("contact"))
    .reduce((acc, p) => acc + p.activeUsers, 0);

  return [
    `Traffic (${rangeLabel}): ${snapshot.todayVisitors.toLocaleString()} visitors (${growthText}) generated ${snapshot.todayPageViews.toLocaleString()} pageviews, with ${snapshot.activeUsers} live right now.`,
    `Audience Quality: ${newPct}% new (${newU}) vs ${retPct}% returning (${retU}) visitors, ${engPct}% engagement rate, and ${avgTime} avg. session duration.`,
    `Top Markets & Drivers: ${topCountry ? `${topCountry.country} (${topCountry.activeUsers} users)` : "No geo data"} led traffic via ${topSource ? `${topSource.source} (${topSource.sessions} sessions)` : "direct visits"}${contactViews > 0 ? `, with ${contactViews} /contact views` : ""}.`,
  ];
}

function fmtMetaCurrency(amount: number, currency: string): string {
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

export function buildDeterministicMetaBrief(
  snapshot: MetaAdsSnapshot,
  rangeLabel: string
): string[] {
  const prevSpend = snapshot.prevSpend ?? 0;
  const spendDelta =
    prevSpend > 0
      ? Math.round(((snapshot.spend - prevSpend) / prevSpend) * 100)
      : 0;
  const spendTrend =
    prevSpend > 0
      ? `${spendDelta >= 0 ? "+" : ""}${spendDelta}% vs prior (${fmtMetaCurrency(prevSpend, snapshot.currency)})`
      : "baseline window";

  const topCamp = snapshot.campaigns[0];
  const topPlatform = snapshot.platforms[0];
  const topAlert = snapshot.alerts[0];

  return [
    `Spend & Volume (${rangeLabel}): ${fmtMetaCurrency(snapshot.spend, snapshot.currency)} spent (${spendTrend}) delivered ${snapshot.impressions.toLocaleString()} impressions, ${snapshot.clicks.toLocaleString()} clicks (${snapshot.ctr}% CTR), and ${snapshot.results} results at ${fmtMetaCurrency(snapshot.costPerResult, snapshot.currency)} CPL.`,
    `Campaign & Channel Leader: ${topCamp ? `"${topCamp.name}" led with ${fmtMetaCurrency(topCamp.spend, snapshot.currency)} spend and ${topCamp.results} results` : "No active campaigns"}, while ${topPlatform ? `${topPlatform.platform} drove ${topPlatform.results} results (${topPlatform.ctr}% CTR)` : "platform data is pending"}.`,
    `Efficiency & Alerts: Average frequency is ${snapshot.frequency.toFixed(2)} (CPC ${fmtMetaCurrency(snapshot.cpc, snapshot.currency)}, ROAS ${snapshot.roas.toFixed(2)}x). ${topAlert ? `Action needed: ${topAlert.title}.` : "No critical ad fatigue or wasted-spend alerts."}`,
  ];
}
