"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Laptop, RefreshCw, Search } from "lucide-react";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { DateRangePicker } from "@/components/DateRangePicker";
import { useSavedFilters } from "@/hooks/useSavedFilters";
import { downloadCsv } from "@/lib/exportCsv";
import { EngagementBadge, ShareCell } from "@/components/ReportTableHelpers";
import { GlassSelect } from "@/components/GlassSelect";
import type { TechDetailRow } from "@/app/api/analytics/tech/route";

type TechTab = "browsers" | "operatingSystems" | "devices";

export default function TechReportPage() {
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
  const [tab, setTab] = useState<TechTab>("browsers");
  const [data, setData] = useState<{
    browsers: TechDetailRow[];
    operatingSystems: TechDetailRow[];
    devices: TechDetailRow[];
  }>({ browsers: [], operatingSystems: [], devices: [] });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const loadTech = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ site: selectedSite, preset: datePreset });
      if (datePreset === "custom" && customStart && customEnd) {
        params.set("startDate", customStart);
        params.set("endDate", customEnd);
      }
      const res = await fetch(`/api/analytics/tech?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as {
          browsers: TechDetailRow[];
          operatingSystems: TechDetailRow[];
          devices: TechDetailRow[];
          sites: Array<{ id: string; name: string }>;
        };
        setData({
          browsers: json.browsers ?? [],
          operatingSystems: json.operatingSystems ?? [],
          devices: json.devices ?? [],
        });
        setSites(json.sites ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedSite, datePreset, customStart, customEnd]);

  useEffect(() => {
    if (!filtersReady) return;
    void loadTech();
  }, [filtersReady, loadTech]);

  const activeRows = data[tab];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeRows;
    return activeRows.filter((r) => r.name.toLowerCase().includes(q));
  }, [activeRows, search]);

  const totals = useMemo(() => {
    const activeUsers = activeRows.reduce((a, r) => a + r.activeUsers, 0);
    const newUsers = activeRows.reduce((a, r) => a + r.newUsers, 0);
    const engagedSessions = activeRows.reduce((a, r) => a + r.engagedSessions, 0);
    const eventCount = activeRows.reduce((a, r) => a + r.eventCount, 0);
    const avgEngRate =
      activeUsers > 0
        ? (activeRows.reduce((a, r) => a + r.engagementRate * r.activeUsers, 0) / activeUsers) * 100
        : 0;
    const avgSec =
      activeUsers > 0
        ? Math.round(
            activeRows.reduce((a, r) => a + r.avgEngagementSeconds * r.activeUsers, 0) /
              activeUsers
          )
        : 0;
    return { activeUsers, newUsers, engagedSessions, avgEngRate, avgSec, eventCount };
  }, [activeRows]);

  const handleExport = () => {
    const label =
      tab === "browsers" ? "Browser" : tab === "operatingSystems" ? "Operating System" : "Device";
    downloadCsv(
      `tech-${tab}-${selectedSite}-${datePreset}.csv`,
      [
        label,
        "Active Users",
        "New Users",
        "Engaged Sessions",
        "Engagement Rate (%)",
        "Avg Engagement Time (s)",
        "Event Count",
      ],
      filtered.map((r) => [
        r.name,
        r.activeUsers,
        r.newUsers,
        r.engagedSessions,
        (r.engagementRate * 100).toFixed(2),
        r.avgEngagementSeconds,
        r.eventCount,
      ])
    );
  };

  return (
    <AuroraBackground className="overflow-x-hidden">
      <header className="sticky top-3 z-20 px-3 sm:px-6">
        <div className="glass-panel mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-gradient-to-r from-[#cdd4fb]/35 via-white/85 to-[#ffc53a]/15 dark:from-[#36348E]/28 dark:via-[#191c2b]/88 dark:to-[#ffc53a]/[0.08] px-4 py-2.5 shadow-lg">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-border-subtle bg-bg-surface/80 px-2.5 py-1.5 text-xs font-semibold hover:border-brand-primary transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
              <span className="sm:hidden">Back</span>
            </Link>
            <h1 className="inline-flex items-center gap-2 truncate text-sm font-semibold sm:text-base">
              <Laptop className="h-4 w-4 text-brand-primary dark:text-brand-highlight" />
              Tech details: Browser, OS &amp; Device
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
              onClick={loadTech}
              className="rounded-xl border border-border-subtle bg-bg-surface/80 p-2 text-text-muted hover:text-text-primary transition cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl space-y-5 px-3 py-6 sm:px-6 sm:py-8">
        {/* Top 3 Quick Bar Cards */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(
            [
              { key: "browsers", title: "Top Browsers", color: "bg-brand-primary" },
              { key: "operatingSystems", title: "Operating Systems", color: "bg-status-live" },
              { key: "devices", title: "Device Categories", color: "bg-brand-highlight" },
            ] as const
          ).map((card) => {
            const list = data[card.key].slice(0, 5);
            const max = Math.max(...list.map((x) => x.activeUsers), 1);
            return (
              <div
                key={card.key}
                className={`glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 ${
                  card.key === "browsers"
                    ? "border-t-brand-primary/80 bg-gradient-to-br from-[#cdd4fb]/[0.20] via-transparent to-transparent dark:border-t-brand-primary/85 dark:from-[#36348E]/[0.18]"
                    : card.key === "operatingSystems"
                      ? "border-t-status-live/80 bg-gradient-to-br from-[#297757]/[0.07] via-transparent to-transparent dark:border-t-status-live/80 dark:from-[#297757]/[0.11]"
                      : "border-t-brand-highlight bg-gradient-to-br from-[#ffc53a]/[0.14] via-transparent to-transparent dark:border-t-brand-highlight/75 dark:from-[#ffc53a]/[0.07]"
                } dark:to-transparent p-5`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">{card.title}</h2>
                  <button
                    type="button"
                    onClick={() => setTab(card.key)}
                    className={`text-[11px] font-semibold cursor-pointer ${
                      tab === card.key
                        ? "text-brand-primary dark:text-brand-highlight underline"
                        : "text-text-muted hover:text-text-primary"
                    }`}
                  >
                    {tab === card.key ? "Selected" : "Inspect"}
                  </button>
                </div>
                <div className="mt-4 space-y-3">
                  {list.map((item, idx) => {
                    const pct = Math.round((item.activeUsers / max) * 100);
                    return (
                      <div key={`${item.name}-${idx}`} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="truncate pr-2 capitalize">{item.name}</span>
                          <span className="font-semibold tabular-nums">{item.activeUsers}</span>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-bg-primary">
                          <div
                            className={`h-full rounded-full ${card.color}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        {/* Tabbed Detail Table */}
        <section className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.16] via-transparent to-transparent dark:border-t-brand-primary/85 dark:from-[#36348E]/[0.16] dark:to-transparent p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(
                [
                  { id: "browsers", label: "Browsers" },
                  { id: "operatingSystems", label: "Operating Systems" },
                  { id: "devices", label: "Devices" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    tab === t.id
                      ? "bg-brand-primary text-white"
                      : "border border-border-subtle bg-bg-primary/70 text-text-muted hover:text-text-primary"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="rounded-xl border border-border-subtle bg-bg-primary/80 py-1.5 pl-8 pr-3 text-base outline-none focus:border-brand-primary sm:text-xs"
                />
              </div>

              <button
                type="button"
                onClick={handleExport}
                disabled={filtered.length === 0}
                className="hover-pill inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/80 px-3 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-primary disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-border-subtle">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-bg-primary/60">
                <tr className="border-b border-border-subtle text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  <th className="py-3 pl-4 pr-2 w-10">#</th>
                  <th className="py-3 pr-4">
                    {tab === "browsers"
                      ? "Browser"
                      : tab === "operatingSystems"
                      ? "Operating System"
                      : "Device Category"}
                  </th>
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
                  <td className="py-3 pr-4">Total ({activeRows.length})</td>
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

                {filtered.map((row, idx) => (
                  <tr
                    key={`${row.name}-${idx}`}
                    className="transition-colors duration-150 hover:bg-brand-primary/[0.06] dark:hover:bg-white/[0.04]"
                  >
                    <td className="py-3 pl-4 pr-2 text-[11px] text-text-muted tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3 pr-4 font-semibold capitalize text-text-primary">
                      {row.name}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <ShareCell
                        value={row.activeUsers}
                        total={totals.activeUsers}
                        accentClass="bg-brand-primary"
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
                    <td className="py-3 pl-3 pr-4 text-right tabular-nums">{row.eventCount}</td>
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
