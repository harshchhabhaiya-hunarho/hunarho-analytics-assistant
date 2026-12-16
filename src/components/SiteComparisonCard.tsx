"use client";

import { ArrowUpRight, Globe } from "lucide-react";
import type { SiteSummary } from "@/lib/ga4";

interface SiteComparisonCardProps {
  sites: SiteSummary[];
  rangeLabel: string;
  onSelectSite?: (siteId: string) => void;
}

/**
 * Side-by-side multi-property comparison table showing active users, visitors,
 * pageviews, engagement rate, and GA4 key events across configured websites.
 */
export function SiteComparisonCard({
  sites,
  rangeLabel,
  onSelectSite,
}: SiteComparisonCardProps) {
  if (sites.length === 0) return null;

  const maxVisitors = Math.max(...sites.map((s) => s.todayVisitors), 1);

  return (
    <section className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-status-live/75 bg-gradient-to-br from-[#297757]/[0.06] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 text-sm font-semibold">
          <Globe className="h-4 w-4 text-status-live" />
          Website Comparison
        </h3>
        <span className="text-xs text-text-muted">{rangeLabel}</span>
      </div>

      <div className="mt-4 overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[580px] text-left text-xs print:min-w-0 print:text-[10px]">
          <thead>
            <tr className="border-b border-border-subtle text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              <th className="py-2 pr-3">Property</th>
              <th className="py-2 px-3 text-right">Live 30m</th>
              <th className="py-2 px-3 text-right">Visitors</th>
              <th className="py-2 px-3 text-right">Pageviews</th>
              <th className="py-2 px-3 text-right">Sessions</th>
              <th className="py-2 px-3 text-right">Engagement</th>
              <th className="py-2 pl-3 text-right">Key Events</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle/50">
            {sites.map((site) => {
              const sharePct = Math.round((site.todayVisitors / maxVisitors) * 100);
              const engPct =
                site.engagementRate !== undefined
                  ? `${(site.engagementRate * 100).toFixed(1)}%`
                  : "—";
              return (
                <tr
                  key={site.id}
                  onClick={() => onSelectSite?.(site.id)}
                  className={
                    onSelectSite
                      ? "hover:bg-brand-primary/[0.06] dark:hover:bg-white/[0.04] cursor-pointer transition-colors"
                      : ""
                  }
                >
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-1.5 font-semibold text-text-primary">
                      <span>{site.name}</span>
                      {onSelectSite && (
                        <ArrowUpRight className="no-print h-3 w-3 text-text-muted" />
                      )}
                    </div>
                    <div className="mt-1 h-1 w-28 overflow-hidden rounded-full bg-bg-primary">
                      <div
                        className="h-full rounded-full bg-status-live"
                        style={{ width: `${sharePct}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-status-live">
                    {site.activeUsers.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                    {site.todayVisitors.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-brand-primary dark:text-brand-highlight font-semibold">
                    {site.todayPageViews?.toLocaleString() ?? "—"}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-text-muted">
                    {site.sessions?.toLocaleString() ?? "—"}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{engPct}</td>
                  <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-brand-primary dark:text-brand-highlight">
                    {site.keyEvents?.toLocaleString() ?? "0"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
