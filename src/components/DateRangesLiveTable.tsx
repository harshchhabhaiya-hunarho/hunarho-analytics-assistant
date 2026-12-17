"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarRange, Download, RefreshCw } from "lucide-react";
import type { DatePreset } from "@/lib/dateRange";
import { downloadCsv } from "@/lib/exportCsv";
import { useValueFlash } from "@/hooks/useValueFlash";
import { EngagementBadge } from "@/components/ReportTableHelpers";
import { StatInfoButton } from "@/components/StatInfoButton";
import type { DateRangeRow } from "@/app/api/analytics/ranges/route";

interface DateRangesLiveTableProps {
  selectedSite: string;
  activePreset: DatePreset;
  customStart: string;
  customEnd: string;
  refreshTick: number;
  onSelectPreset: (preset: DatePreset) => void;
}

function FlashNumber({
  value,
  format,
  baseClass = "text-text-primary",
}: {
  value: number;
  format?: (n: number) => string;
  baseClass?: string;
}) {
  const { direction, textFlashClass } = useValueFlash(value);
  const bgFlash =
    direction === "up"
      ? "bg-status-live/15"
      : direction === "down"
        ? "bg-red-500/15"
        : "";

  return (
    <span
      className={`inline-block rounded-md px-1.5 py-0.5 font-semibold tabular-nums transition-colors duration-300 ${bgFlash} ${textFlashClass || baseClass}`}
    >
      {format ? format(value) : value.toLocaleString()}
    </span>
  );
}

/**
 * Live comparison table displaying all GA4 date presets and custom date range
 * side-by-side, refreshing on every filter change and real-time poll cycle.
 */
export function DateRangesLiveTable({
  selectedSite,
  activePreset,
  customStart,
  customEnd,
  refreshTick,
  onSelectPreset,
}: DateRangesLiveTableProps) {
  const [rows, setRows] = useState<DateRangeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState<string>("");

  const loadRanges = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams({ site: selectedSite });
        if (customStart && customEnd) {
          params.set("startDate", customStart);
          params.set("endDate", customEnd);
        }
        const res = await fetch(`/api/analytics/ranges?${params.toString()}`);
        if (res.ok) {
          const data = (await res.json()) as { rows?: DateRangeRow[] };
          setRows(data.rows ?? []);
          setLastSynced(new Date().toLocaleTimeString());
        }
      } catch (err) {
        console.error("Failed to fetch date ranges table:", err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedSite, customStart, customEnd]
  );

  useEffect(() => {
    void loadRanges(rows.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadRanges, refreshTick]);

  const handleExport = () => {
    downloadCsv(
      `date-ranges-${selectedSite}.csv`,
      [
        "Date Filter",
        "Date Range",
        "Visitors",
        "Prev Visitors",
        "Change (%)",
        "Pageviews",
        "Pages / Visitor",
        "Sessions",
        "Engagement Rate (%)",
      ],
      rows.map((r) => [
        r.label,
        r.rangeLabel,
        r.visitors,
        r.prevVisitors,
        `${r.visitorsChangePct}%`,
        r.pageViews,
        r.pagesPerVisitor,
        r.sessions,
        (r.engagementRate * 100).toFixed(2),
      ])
    );
  };

  return (
    <section className="glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/80 bg-gradient-to-br from-[#cdd4fb]/[0.18] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CalendarRange className="h-4 w-4 text-brand-primary dark:text-brand-highlight" />
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold">All Date Filters &amp; Ranges Overview</h3>
              <StatInfoButton
                title="All Date Filters & Ranges"
                description="Live MongoDB-synced comparison across every preset period; click any row to apply that filter."
                formula="vs Prev = ((Visitors − Prev) ÷ Prev) × 100 | Pages/Visitor = Pageviews ÷ Visitors"
                comparison="Eng Rate = (engagedSessions ÷ sessions) × 100"
              />
            </div>
            <p className="text-[11px] text-text-muted">
              Click any row to apply filter • Updates automatically in real time
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-status-live/15 px-2.5 py-1 text-[10px] font-semibold text-status-live">
            <span className="h-1.5 w-1.5 rounded-full bg-status-live animate-pulse" />
            Live{lastSynced ? ` • ${lastSynced}` : ""}
          </span>

          <button
            type="button"
            onClick={() => void loadRanges(false)}
            title="Refresh all date ranges"
            className="hover-pill inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/80 px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:border-brand-primary hover:text-text-primary cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-brand-primary dark:text-brand-highlight" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={rows.length === 0}
            className="hover-pill inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/80 px-3 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-primary disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[760px] text-left text-xs print:min-w-0 print:text-[10px]">
          <thead>
            <tr className="border-b border-border-subtle text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              <th className="py-2.5 pl-3 pr-3">Date Filter</th>
              <th className="py-2.5 px-3">Date Range</th>
              <th className="py-2.5 px-3 text-right">Visitors</th>
              <th className="py-2.5 px-3 text-right">vs Prev Period</th>
              <th className="py-2.5 px-3 text-right">Pageviews</th>
              <th className="py-2.5 px-3 text-right">Pages / Visitor</th>
              <th className="py-2.5 px-3 text-right">Sessions</th>
              <th className="py-2.5 pl-3 pr-3 text-right">Engagement Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle/50">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-text-muted">
                  {loading ? "Loading live metrics across all date filters..." : "No GA4 data available."}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isActive = row.preset === activePreset;
                const isUp = row.visitorsChangePct >= 0;
                return (
                  <tr
                    key={row.preset}
                    onClick={() => onSelectPreset(row.preset)}
                    className={`cursor-pointer transition-colors duration-150 ${
                      isActive
                        ? "bg-brand-primary/10 hover:bg-brand-primary/15 dark:bg-brand-primary/15"
                        : "hover:bg-brand-primary/[0.06] dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    <td className="py-2.5 pl-3 pr-3 font-medium">
                      <div className="flex items-center gap-2">
                        <span className="text-text-primary">{row.label}</span>
                        {isActive && (
                          <span className="rounded-full bg-brand-primary px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
                            Active
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-text-muted">
                      {row.rangeLabel}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <FlashNumber value={row.visitors} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                          isUp
                            ? "bg-status-live/15 text-status-live"
                            : "bg-red-500/15 text-red-500"
                        }`}
                      >
                        {isUp ? "▲" : "▼"} {Math.abs(row.visitorsChangePct)}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <FlashNumber
                        value={row.pageViews}
                        baseClass="text-brand-primary dark:text-brand-highlight"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <FlashNumber
                        value={row.pagesPerVisitor}
                        format={(n) => n.toFixed(1)}
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <FlashNumber value={row.sessions} baseClass="text-text-muted" />
                    </td>
                    <td className="py-2.5 pl-3 pr-3 text-right">
                      <EngagementBadge rate={row.engagementRate} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
