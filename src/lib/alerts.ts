import type { AnalyticsSnapshot } from "./ga4";

export type AlertSeverity = "positive" | "warning" | "critical";

export interface AnalyticsAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
}

/**
 * Inspects a live GA4 snapshot for meaningful spikes, drops, high bounce rates,
 * or sudden zero-traffic outages compared to the previous matching period.
 */
export function detectAnomalies(snapshot: AnalyticsSnapshot | null): AnalyticsAlert[] {
  if (!snapshot) return [];
  const alerts: AnalyticsAlert[] = [];
  const site = snapshot.siteName || "Website";
  const current = snapshot.todayVisitors ?? 0;
  const prev = snapshot.prevVisitors ?? 0;

  if (!snapshot.isDemo && current === 0 && prev >= 5) {
    alerts.push({
      id: `zero-${snapshot.siteId}`,
      severity: "critical",
      title: `Zero visitors on ${site}`,
      detail: `0 visitors recorded vs ${prev.toLocaleString()} in the previous period — verify GA4 tracking tag.`,
    });
  } else if (prev >= 5) {
    const pct = Math.round(((current - prev) / prev) * 100);
    if (pct >= 50) {
      alerts.push({
        id: `surge-${snapshot.siteId}`,
        severity: "positive",
        title: `Traffic surge (+${pct}%) on ${site}`,
        detail: `${current.toLocaleString()} visitors vs ${prev.toLocaleString()} in the previous period.`,
      });
    } else if (pct <= -35 && prev >= 8) {
      alerts.push({
        id: `drop-${snapshot.siteId}`,
        severity: "warning",
        title: `Traffic drop (${pct}%) on ${site}`,
        detail: `${current.toLocaleString()} visitors vs ${prev.toLocaleString()} in the previous period.`,
      });
    }
  }

  if ((snapshot.sessions ?? 0) >= 10 && (snapshot.bounceRate ?? 0) > 0.78) {
    const bouncePct = Math.round((snapshot.bounceRate ?? 0) * 100);
    alerts.push({
      id: `bounce-${snapshot.siteId}`,
      severity: "warning",
      title: `Elevated bounce rate (${bouncePct}%) on ${site}`,
      detail: "Visitors are leaving after 1 page — review top landing pages and load speed.",
    });
  }

  return alerts;
}
