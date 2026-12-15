"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, RefreshCw, Search } from "lucide-react";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { DateRangePicker } from "@/components/DateRangePicker";
import { WorldHeatMap } from "@/components/WorldHeatmap";
import { DATE_PRESETS, niceChartMax } from "@/lib/dateRange";
import { useSavedFilters } from "@/hooks/useSavedFilters";
import { downloadCsv } from "@/lib/exportCsv";
import { EngagementBadge, ShareCell } from "@/components/ReportTableHelpers";
import { GlassSelect } from "@/components/GlassSelect";
import type { CountryDailySeries, CountryDetailRow } from "@/app/api/analytics/countries/route";

const LINE_COLORS = ["#38a176", "#5b59c7", "#ffc53a", "#ec4899", "#38bdf8"];

function fmtDate(yyyymmdd: string): string {
  if (yyyymmdd.length !== 8) return yyyymmdd;
  const y = Number(yyyymmdd.slice(0, 4));
  const m = Number(yyyymmdd.slice(4, 6)) - 1;
  const d = Number(yyyymmdd.slice(6, 8));
  return new Date(y, m, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default function CountriesReportPage() {
  const {
    selectedSite,
    setSelectedSite,
    datePreset,
    setDatePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    filtersReady,
  } = useSavedFilters();
  const [sites, setSites] = useState<Array<{ id: string; name: string }>>([]);
  const [rows, setRows] = useState<CountryDetailRow[]>([]);
  const [series, setSeries] = useState<CountryDailySeries>({
    dates: [],
    total: [],
    topCountries: [],
  });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const loadCountries = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ site: selectedSite, preset: datePreset });
      if (datePreset === "custom" && customStart && customEnd) {
        params.set("startDate", customStart);
        params.set("endDate", customEnd);
      }
      const res = await fetch(`/api/analytics/countries?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          rows: CountryDetailRow[];
          series: CountryDailySeries;
          sites: Array<{ id: string; name: string }>;
        };
        setRows(data.rows ?? []);
        setSeries(data.series ?? { dates: [], total: [], topCountries: [] });
        setSites(data.sites ?? []);
        setPage(1);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedSite, datePreset, customStart, customEnd]);

  useEffect(() => {
    if (!filtersReady) return;
    void loadCountries();
  }, [filtersReady, loadCountries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.country.toLowerCase().includes(q));
  }, [rows, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const pagedRows = useMemo(
    () => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage),
    [filtered, page, rowsPerPage]
  );

  const totals = useMemo(() => {
    const activeUsers = rows.reduce((a, r) => a + r.activeUsers, 0);
    const newUsers = rows.reduce((a, r) => a + r.newUsers, 0);
    const engagedSessions = rows.reduce((a, r) => a + r.engagedSessions, 0);
    const eventCount = rows.reduce((a, r) => a + r.eventCount, 0);
    const avgEngRate =
      activeUsers > 0
        ? (rows.reduce((a, r) => a + r.engagementRate * r.activeUsers, 0) / activeUsers) * 100
        : 0;
    const avgSec =
      activeUsers > 0
        ? Math.round(
            rows.reduce((a, r) => a + r.avgEngagementSeconds * r.activeUsers, 0) / activeUsers
          )
        : 0;
    return { activeUsers, newUsers, engagedSessions, eventCount, avgEngRate, avgSec };
  }, [rows]);

  const width = 820;
  const height = 220;
  const padL = 12;
  const padR = 38;
  const padT = 14;
  const padB = 28;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const maxY = niceChartMax(Math.max(...series.total, 0));

  const buildPath = (vals: number[]) =>
    vals
      .map((v, i) => {
        const x = vals.length === 1 ? padL + chartW / 2 : padL + (i / (vals.length - 1)) * chartW;
        const y = padT + chartH - (v / maxY) * chartH;
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");

  const xAt = (i: number) =>
    series.dates.length <= 1
      ? padL + chartW / 2
      : padL + (i / (series.dates.length - 1)) * chartW;

  return (
    <AuroraBackground className="overflow-x-hidden">
      <header className="sticky top-3 z-20 px-3 sm:px-6">
        <div className="glass-panel mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-gradient-to-r from-[#cdd4fb]/35 via-white/85 to-[#297757]/12 dark:from-[#36348E]/28 dark:via-[#191c2b]/88 dark:to-[#297757]/[0.12] px-4 py-2.5 shadow-lg">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-border-subtle bg-bg-surface/80 px-2.5 py-1.5 text-xs font-semibold hover:border-brand-primary transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
              <span className="sm:hidden">Back</span>
            </Link>
            <h1 className="truncate text-sm font-semibold sm:text-base">
              Demographic details: Country
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sites.length > 0 && (
              <GlassSelect
                value={selectedSite}
                onChange={setSelectedSite}
                ariaLabel="Select website"
                options={[
                  { value: "all", label: "All Websites" },
                  ...sites.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            )}

            <DateRangePicker
              value={datePreset}
              onChange={setDatePreset}
              customStart={customStart}
              customEnd={customEnd}
              onCustomStartChange={setCustomStart}
              onCustomEndChange={setCustomEnd}
            />

            <button
              type="button"
              onClick={loadCountries}
              className="rounded-xl border border-border-subtle bg-bg-surface/80 p-2 text-text-muted hover:text-text-primary transition cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl space-y-5 px-3 py-6 sm:px-6 sm:py-8">
        {/* Top Row: Multi-line Trend Chart + World Heat Map */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.18] via-transparent to-transparent dark:border-t-brand-primary/85 dark:from-[#36348E]/[0.18] dark:to-transparent p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Active users by Country over time</h2>
              <span className="text-xs text-text-muted">
                {DATE_PRESETS.find((p) => p.value === datePreset)?.label}
              </span>
            </div>

            <div className="relative mt-4 w-full select-none">
              {series.dates.length === 0 ? (
                <div className="flex h-44 items-center justify-center text-xs text-text-muted">
                  {loading
                    ? "Loading country trends..."
                    : "No daily country trend data for this range."}
                </div>
              ) : (
                <svg
                  viewBox={`0 0 ${width} ${height}`}
                  className="h-56 w-full overflow-visible"
                  onMouseLeave={() => setHoverIdx(null)}
                >
                  {[0, 0.5, 1].map((r) => {
                    const y = padT + chartH - r * chartH;
                    return (
                      <g key={r}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={width - padR}
                          y2={y}
                          stroke="currentColor"
                          className="text-border-subtle"
                        />
                        <text
                          x={width - padR + 8}
                          y={y + 4}
                          className="fill-text-muted text-[10px] tabular-nums"
                        >
                          {Math.round(r * maxY)}
                        </text>
                      </g>
                    );
                  })}

                  <path
                    d={buildPath(series.total)}
                    fill="none"
                    stroke="#93c5fd"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                  />

                  {series.topCountries.map((c, idx) => (
                    <path
                      key={c.country}
                      d={buildPath(c.values)}
                      fill="none"
                      stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  ))}

                  {hoverIdx !== null && (
                    <line
                      x1={xAt(hoverIdx)}
                      y1={padT}
                      x2={xAt(hoverIdx)}
                      y2={padT + chartH}
                      stroke="currentColor"
                      className="text-text-muted/40"
                      strokeDasharray="3 3"
                    />
                  )}

                  {series.dates.map((d, idx) => (
                    <rect
                      key={d}
                      x={xAt(idx) - chartW / Math.max(series.dates.length * 2, 2)}
                      y={padT}
                      width={chartW / Math.max(series.dates.length, 1)}
                      height={chartH}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoverIdx(idx)}
                    />
                  ))}

                  <text x={padL} y={height - 4} className="fill-text-muted text-[10px]">
                    {fmtDate(series.dates[0])}
                  </text>
                  {series.dates.length > 2 && (
                    <text
                      x={padL + chartW / 2}
                      y={height - 4}
                      textAnchor="middle"
                      className="fill-text-muted text-[10px]"
                    >
                      {fmtDate(series.dates[Math.floor(series.dates.length / 2)])}
                    </text>
                  )}
                  <text
                    x={width - padR}
                    y={height - 4}
                    textAnchor="end"
                    className="fill-text-muted text-[10px]"
                  >
                    {fmtDate(series.dates[series.dates.length - 1])}
                  </text>
                </svg>
              )}

              {hoverIdx !== null && series.dates[hoverIdx] && (
                <div className="pointer-events-none absolute right-12 top-2 min-w-44 rounded-xl border border-border-subtle bg-bg-surface/95 p-3 text-xs shadow-xl backdrop-blur-xl">
                  <p className="font-semibold text-text-muted">{fmtDate(series.dates[hoverIdx])}</p>
                  <div className="mt-1.5 space-y-1">
                    <div className="flex items-center justify-between gap-4 font-semibold">
                      <span>Total</span>
                      <span className="tabular-nums">{series.total[hoverIdx] ?? 0}</span>
                    </div>
                    {series.topCountries.map((c, idx) => (
                      <div key={c.country} className="flex items-center justify-between gap-4">
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: LINE_COLORS[idx % LINE_COLORS.length] }}
                          />
                          {c.country}
                        </span>
                        <span className="font-semibold tabular-nums">{c.values[hoverIdx] ?? 0}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border-subtle pt-3 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#93c5fd]" />
                Total
              </span>
              {series.topCountries.map((c, idx) => (
                <span key={c.country} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: LINE_COLORS[idx % LINE_COLORS.length] }}
                  />
                  {c.country}
                </span>
              ))}
            </div>
          </div>

          <div className="glass-panel hover-card flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-status-live/75 bg-gradient-to-br from-[#297757]/[0.06] via-transparent to-transparent dark:border-t-status-live/80 dark:from-[#297757]/[0.10] dark:to-transparent p-5">
            <h2 className="text-sm font-semibold">World Heat Map</h2>
            <div className="my-auto py-3">
              <WorldHeatMap
                countries={rows.map((r) => ({ country: r.country, activeUsers: r.activeUsers }))}
              />
            </div>
            <p className="text-[11px] text-text-muted">{rows.length} countries active</p>
          </div>
        </section>

        {/* Detailed Country Data Table */}
        <section className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.16] via-transparent to-transparent dark:border-t-brand-primary/85 dark:from-[#36348E]/[0.16] dark:to-transparent p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search country..."
                className="w-full rounded-xl border border-border-subtle bg-bg-primary/80 py-1.5 pl-8 pr-3 text-base outline-none focus:border-brand-primary sm:text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `countries-${selectedSite}-${datePreset}.csv`,
                    [
                      "Country",
                      "Active Users",
                      "New Users",
                      "Engaged Sessions",
                      "Engagement Rate (%)",
                      "Avg Engagement Time (s)",
                      "Event Count",
                    ],
                    filtered.map((r) => [
                      r.country,
                      r.activeUsers,
                      r.newUsers,
                      r.engagedSessions,
                      (r.engagementRate * 100).toFixed(2),
                      r.avgEngagementSeconds,
                      r.eventCount,
                    ])
                  )
                }
                disabled={filtered.length === 0}
                className="hover-pill inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/80 px-3 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-primary disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              <div className="flex items-center gap-1.5">
                <span>Rows:</span>
                <GlassSelect
                  value={String(rowsPerPage)}
                  onChange={(v) => {
                    setRowsPerPage(Number(v));
                    setPage(1);
                  }}
                  ariaLabel="Rows per page"
                  options={[
                    { value: "10", label: "10" },
                    { value: "25", label: "25" },
                    { value: "50", label: "50" },
                  ]}
                />
              </div>

              <span>
                {filtered.length === 0
                  ? "0 of 0"
                  : `${(page - 1) * rowsPerPage + 1}–${Math.min(
                      page * rowsPerPage,
                      filtered.length
                    )} of ${filtered.length}`}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-border-subtle p-1 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-border-subtle p-1 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-border-subtle">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="bg-bg-primary/60">
                <tr className="border-b border-border-subtle text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  <th className="py-3 pl-4 pr-2 w-10">#</th>
                  <th className="py-3 pr-4">Country</th>
                  <th className="py-3 px-3 text-right">Active users</th>
                  <th className="py-3 px-3 text-right">New users</th>
                  <th className="py-3 px-3 text-right">Engaged sessions</th>
                  <th className="py-3 px-3 text-right">Engagement rate</th>
                  <th className="py-3 px-3 text-right">Avg. engagement</th>
                  <th className="py-3 pl-3 pr-4 text-right">Event count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                <tr className="bg-brand-primary/10 font-semibold">
                  <td className="py-3 pl-4 pr-2 text-text-muted">—</td>
                  <td className="py-3 pr-4">Total ({rows.length} countries)</td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {totals.activeUsers.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {totals.newUsers.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {totals.engagedSessions.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {totals.avgEngRate.toFixed(2)}%
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">{totals.avgSec}s</td>
                  <td className="py-3 pl-3 pr-4 text-right tabular-nums">
                    {totals.eventCount.toLocaleString()}
                  </td>
                </tr>

                {pagedRows.map((row, idx) => (
                  <tr
                    key={`${row.country}-${idx}`}
                    className="transition-colors duration-150 hover:bg-brand-primary/[0.06] dark:hover:bg-white/[0.04]"
                  >
                    <td className="py-3 pl-4 pr-2 text-[11px] text-text-muted tabular-nums">
                      {(page - 1) * rowsPerPage + idx + 1}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-text-primary">{row.country}</td>
                    <td className="py-3 px-3 text-right">
                      <ShareCell
                        value={row.activeUsers}
                        total={totals.activeUsers}
                        accentClass="bg-status-live"
                      />
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">{row.newUsers}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{row.engagedSessions}</td>
                    <td className="py-3 px-3 text-right">
                      <EngagementBadge rate={row.engagementRate} />
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-text-muted">
                      {row.avgEngagementSeconds}s
                    </td>
                    <td className="py-3 pl-3 pr-4 text-right">
                      <ShareCell
                        value={row.eventCount}
                        total={totals.eventCount}
                        accentClass="bg-brand-primary"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </AuroraBackground>
  );
}
