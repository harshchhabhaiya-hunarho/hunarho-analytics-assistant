"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarRange, Download, RefreshCw } from "lucide-react";
import type { DatePreset } from "@/lib/dateRange";
import { downloadCsv } from "@/lib/exportCsv";
import { useValueFlash } from "@/hooks/useValueFlash";
import { StatInfoButton } from "@/components/StatInfoButton";
import type { MetaDateRangeRow } from "@/app/api/meta-ads/ranges/route";

interface MetaDateRangesLiveTableProps {
  selectedAccount: string;
  activePreset: DatePreset;
  customStart: string;
  customEnd: string;
  refreshTick: number;
  onSelectPreset: (preset: DatePreset) => void;
}

function fmtCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: amount >= 100 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

function FlashCell({
  value,
  format,
}: {
  value: number;
  format?: (n: number) => string;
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
      className={`inline-block rounded-md px-1.5 py-0.5 font-semibold tabular-nums transition-colors duration-300 ${bgFlash} ${textFlashClass || "text-text-primary"}`}
    >
      {format ? format(value) : value.toLocaleString()}
    </span>
  );
}

export function MetaDateRangesLiveTable({
  selectedAccount,
  activePreset,
  customStart,
  customEnd,
  refreshTick,
  onSelectPreset,
}: MetaDateRangesLiveTableProps) {
  const [rows, setRows] = useState<MetaDateRangeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState("");

  const loadRanges = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams({ account: selectedAccount });
        if (customStart && customEnd) {
          params.set("startDate", customStart);
          params.set("endDate", customEnd);
        }
        const res = await fetch(`/api/meta-ads/ranges?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as { rows?: MetaDateRangeRow[] };
          setRows(data.rows ?? []);
          setLastSynced(
            new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          );
        }
      } catch (err) {
        console.error("Failed to fetch Meta Ads date ranges:", err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedAccount, customStart, customEnd]
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadRanges(rows.length > 0);
    }, 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadRanges, refreshTick]);

  const handleExport = () => {
    downloadCsv(
      `meta-ads-ranges-${selectedAccount}.csv`,
      [
        "Date Filter",
        "Date Range",
        "Currency",
        "Spend",
        "Prev Spend",
        "Spend Change (%)",
        "Impressions",
        "Clicks",
        "CTR (%)",
        "CPC",
        "Results",
        "CPL",
        "ROAS",
      ],
      rows.map((r) => [
        r.label,
        r.rangeLabel,
        r.currency,
        r.spend,
        r.prevSpend,
        `${r.spendChangePct}%`,
        r.impressions,
        r.clicks,
        r.ctr,
        r.cpc,
        r.results,
        r.costPerResult,
        r.roas,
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
              <h3 className="text-sm font-semibold">Meta Ads Date Ranges Overview</h3>
              <StatInfoButton
                title="Meta Ads Date Ranges"
                description="MongoDB-synced comparison across all standard ad windows; click any row to activate that date filter."
                formula="vs Prior = ((Spend − Prev Spend) ÷ Prev Spend) × 100 | CPL = Spend ÷ Results"
              />
            </div>
            <p className="text-[11px] text-text-muted">
              Click any row to apply filter • Synced to MongoDB meta_ads_date_ranges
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
            className="hover-pill inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/80 px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:border-brand-primary hover:text-text-primary cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                loading ? "animate-spin text-brand-primary dark:text-brand-highlight" : ""
              }`}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={rows.length === 0}
            className="hover-pill inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/80 px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:border-brand-primary hover:text-text-primary disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-border-subtle text-[10px] uppercase tracking-wider text-text-muted">
            <tr>
              <th className="pb-2.5 pr-3">Window</th>
              <th className="pb-2.5 pr-3">Dates</th>
              <th className="pb-2.5 text-right">Spend</th>
              <th className="pb-2.5 text-right">vs Prior</th>
              <th className="pb-2.5 text-right">Impressions</th>
              <th className="pb-2.5 text-right">Clicks</th>
              <th className="pb-2.5 text-right">CTR</th>
              <th className="pb-2.5 text-right">Results</th>
              <th className="pb-2.5 text-right">CPL</th>
              <th className="pb-2.5 text-right">ROAS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle/60">
            {rows.map((r) => {
              const isSelected = r.preset === activePreset;
              return (
                <tr
                  key={r.preset}
                  onClick={() => onSelectPreset(r.preset)}
                  className={`cursor-pointer transition ${
                    isSelected
                      ? "bg-brand-primary/10 font-medium dark:bg-brand-primary/20"
                      : "hover:bg-bg-primary/50"
                  }`}
                >
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      {isSelected && (
                        <span className="h-1.5 w-1.5 rounded-full bg-brand-primary dark:bg-brand-highlight" />
                      )}
                      {r.label}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-text-muted">{r.rangeLabel}</td>
                  <td className="py-2.5 text-right">
                    <FlashCell value={r.spend} format={(v) => fmtCurrency(v, r.currency)} />
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    <span
                      className={`font-semibold ${
                        r.spendChangePct >= 0
                          ? "text-brand-primary dark:text-brand-highlight"
                          : "text-status-live"
                      }`}
                    >
                      {r.spendChangePct >= 0 ? "▲" : "▼"} {Math.abs(r.spendChangePct)}%
                    </span>
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    {r.impressions.toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right tabular-nums">{r.clicks.toLocaleString()}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.ctr}%</td>
                  <td className="py-2.5 text-right">
                    <FlashCell value={r.results} />
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    {r.results > 0 ? fmtCurrency(r.costPerResult, r.currency) : "—"}
                  </td>
                  <td className="py-2.5 text-right tabular-nums">{r.roas.toFixed(2)}x</td>
                </tr>
              );
            })}
            {rows.length === 0 && !loading && (
              <tr>
                <td colSpan={10} className="py-6 text-center text-text-muted">
                  No Meta Ads date range records available yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
