"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Database,
  Globe,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/ga4";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { GlassSelect } from "@/components/GlassSelect";
import { NavTabs } from "@/components/NavTabs";
import { StatInfoButton } from "@/components/StatInfoButton";
import { useValueFlash } from "@/hooks/useValueFlash";

interface HistoryRecord extends AnalyticsSnapshot {
  _id?: string;
  recordedAt?: string;
}

export default function DetailedAnalyticsPage() {
  const [selectedSite, setSelectedSite] = useState("all");
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadSnapshot = useCallback(async () => {
    setRefreshing(true);
    try {
      const snapRes = await fetch(`/api/analytics?site=${encodeURIComponent(selectedSite)}`, {
        cache: "no-store",
      });
      if (snapRes.ok) {
        setSnapshot((await snapRes.json()) as AnalyticsSnapshot);
      }
    } catch (err) {
      console.error("Failed to load detailed analytics:", err);
    } finally {
      setRefreshing(false);
    }
  }, [selectedSite]);

  const loadHistory = useCallback(
    async (page = historyPage, limit = rowsPerPage) => {
      setHistoryLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
        });
        if (selectedSite !== "all") {
          params.set("site", selectedSite);
        }
        const histRes = await fetch(`/api/analytics/history?${params.toString()}`, {
          cache: "no-store",
        });
        if (histRes.ok) {
          const data = (await histRes.json()) as {
            records?: HistoryRecord[];
            total?: number;
            page?: number;
          };
          setHistory(data.records ?? []);
          setHistoryTotal(data.total ?? (data.records?.length ?? 0));
        }
      } catch (err) {
        console.error("Failed to load snapshot history:", err);
      } finally {
        setHistoryLoading(false);
      }
    },
    [selectedSite, historyPage, rowsPerPage]
  );

  const loadData = useCallback(async () => {
    await Promise.all([loadSnapshot(), loadHistory(historyPage, rowsPerPage)]);
  }, [loadSnapshot, loadHistory, historyPage, rowsPerPage]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  useEffect(() => {
    void loadHistory(historyPage, rowsPerPage);
  }, [loadHistory, historyPage, rowsPerPage]);

  const totalHistoryPages = Math.max(1, Math.ceil(historyTotal / rowsPerPage));

  const handleSiteChange = (site: string) => {
    setSelectedSite(site);
    setHistoryPage(1);
  };

  const recordNow = async () => {
    setRecording(true);
    try {
      await fetch(`/api/analytics/history?site=${encodeURIComponent(selectedSite)}`, {
        method: "POST",
      });
      setHistoryPage(1);
      await loadHistory(1, rowsPerPage);
    } finally {
      setRecording(false);
    }
  };

  const deleteRecord = async (id?: string) => {
    if (!id) return;
    await fetch(`/api/analytics/history?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const nextPage = history.length === 1 && historyPage > 1 ? historyPage - 1 : historyPage;
    if (nextPage !== historyPage) {
      setHistoryPage(nextPage);
    } else {
      await loadHistory(nextPage, rowsPerPage);
    }
  };

  const clearDemoRecords = async () => {
    await fetch("/api/analytics/history?demo=true", { method: "DELETE" });
    setHistoryPage(1);
    await loadHistory(1, rowsPerPage);
  };

  const ratioVal =
    snapshot && snapshot.todayVisitors > 0
      ? Number((snapshot.todayPageViews / snapshot.todayVisitors).toFixed(1))
      : snapshot
        ? 0
        : undefined;

  const activeUsersFlash = useValueFlash(snapshot?.activeUsers);
  const visitorsFlash = useValueFlash(snapshot?.todayVisitors);
  const pageViewsFlash = useValueFlash(snapshot?.todayPageViews);
  const ratioFlash = useValueFlash(ratioVal);

  const maxPages = Math.max(...(snapshot?.topPages.map((x) => x.activeUsers) ?? [1]), 1);
  const maxCountries = Math.max(...(snapshot?.topCountries.map((x) => x.activeUsers) ?? [1]), 1);
  const maxSources = Math.max(...(snapshot?.topSources.map((x) => x.sessions) ?? [1]), 1);
  const totalDevices = Math.max(
    (snapshot?.devices ?? []).reduce((acc, cur) => acc + cur.activeUsers, 0),
    1
  );

  return (
    <AuroraBackground className="overflow-x-hidden">
      {/* Clean Top Navigation Header */}
      <header className="sticky top-0 z-30 w-full border-b border-border-subtle bg-gradient-to-r from-[#cdd4fb]/35 via-white/85 to-[#ffc53a]/15 backdrop-blur-xl dark:from-transparent dark:via-transparent dark:to-transparent dark:bg-bg-surface/75">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <Link href="/" className="flex min-w-0 items-center gap-2.5">
              <img
                src="/hunarho_small_logo.png"
                alt="Hunarho Logo"
                className="h-7 w-7 shrink-0 rounded-lg object-contain"
              />
              <span className="truncate text-sm font-semibold tracking-tight text-text-primary sm:text-[15px]">
                Hunarho Analytics
              </span>
            </Link>

            <NavTabs active="detailed" />
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href="/"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-subtle px-2.5 text-xs font-medium text-text-muted hover:text-text-primary md:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
            <GlassSelect
              value={selectedSite}
              onChange={handleSiteChange}
              ariaLabel="Select website"
              options={[
                { value: "all", label: "All Websites" },
                { value: "avgc-hunarho", label: "AVGC Hunarho" },
                { value: "hunarho", label: "Hunarho" },
              ]}
            />

            <button
              onClick={loadData}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition hover:bg-bg-primary/80 hover:text-text-primary cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin text-brand-primary dark:text-brand-highlight" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl space-y-6 px-3 py-6 sm:px-6 sm:py-8">
        {/* Status & Freshness Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
          <span className="inline-flex items-center gap-2 font-semibold text-text-primary">
            <span
              className={`h-2 w-2 rounded-full ${
                snapshot?.isDemo ? "bg-brand-highlight" : "bg-status-live animate-pulse"
              }`}
            />
            {snapshot?.siteName ?? "All Websites"} • {snapshot?.isDemo ? "Demo Data" : "GA4 Live"}
          </span>
          <span>
            Updated:{" "}
            {snapshot?.updatedAt ? new Date(snapshot.updatedAt).toLocaleTimeString() : "—"}
          </span>
        </div>

        {/* KPI Summary */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className={`glass-panel hover-card relative rounded-2xl border border-status-live/35 bg-gradient-to-br from-[#297757]/[0.08] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-status-live/30 dark:from-transparent p-4 sm:p-5 ${activeUsersFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                  Active Users
                </span>
                <StatInfoButton
                  title="Active Users (Live)"
                  description="Users currently active in GA4's real-time 30-minute window."
                  formula="GA4 runRealtimeReport(activeUsers)"
                />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-status-live/15 px-2 py-0.5 text-[10px] font-semibold text-status-live">
                <span className="h-1.5 w-1.5 rounded-full bg-status-live animate-pulse" />
                Live
              </span>
            </div>
            <p className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${activeUsersFlash.textFlashClass}`}>
              {snapshot?.activeUsers?.toLocaleString() ?? "—"}
            </p>
          </div>

          <div className={`glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/80 bg-gradient-to-br from-[#cdd4fb]/[0.24] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-4 sm:p-5 ${visitorsFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                  Today&apos;s Visitors
                </span>
                <StatInfoButton
                  title="Today's Visitors"
                  description="Unique active users recorded on the selected property."
                  formula="GA4 activeUsers"
                  align="right-to-left"
                />
              </div>
              <span className="text-[10px] text-text-muted">Unique</span>
            </div>
            <p className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${visitorsFlash.textFlashClass}`}>
              {snapshot?.todayVisitors?.toLocaleString() ?? "—"}
            </p>
          </div>

          <div className={`glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-[#36348E]/70 bg-gradient-to-br from-[#cdd4fb]/[0.22] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-4 sm:p-5 ${pageViewsFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                  Pageviews
                </span>
                <StatInfoButton
                  title="Pageviews"
                  description="Total pages and screens viewed across all sessions."
                  formula="GA4 screenPageViews"
                />
              </div>
              <span className="text-[10px] text-text-muted">Views</span>
            </div>
            <p className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${pageViewsFlash.textFlashClass}`}>
              {snapshot?.todayPageViews?.toLocaleString() ?? "—"}
            </p>
          </div>

          <div className={`glass-panel hover-card relative rounded-2xl border border-brand-primary/30 border-t-2 border-t-brand-highlight bg-gradient-to-br from-[#ffc53a]/[0.16] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-brand-primary/30 dark:from-transparent p-4 sm:p-5 ${ratioFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                  Pages / Visitor
                </span>
                <StatInfoButton
                  title="Pages per Visitor"
                  description="Average pageviews per unique visitor (browsing depth)."
                  formula="screenPageViews ÷ activeUsers"
                  align="right"
                />
              </div>
              <span className="text-[10px] font-semibold text-brand-primary dark:text-brand-highlight">
                Engagement
              </span>
            </div>
            <p className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${ratioFlash.textFlashClass}`}>
              {snapshot && snapshot.todayVisitors > 0
                ? (snapshot.todayPageViews / snapshot.todayVisitors).toFixed(1)
                : "—"}
            </p>
          </div>
        </section>

        {/* Websites Overview (when All Websites selected) */}
        {selectedSite === "all" && snapshot?.siteBreakdown && (
          <section className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-status-live/75 bg-gradient-to-br from-[#297757]/[0.06] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                <Globe className="h-4 w-4 text-status-live" />
                Websites Overview
              </h2>
              <span className="text-xs text-text-muted">Click a site to filter</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {snapshot.siteBreakdown.map((site) => (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => handleSiteChange(site.id)}
                  className="rounded-xl border border-border-subtle bg-bg-primary/70 p-3.5 text-left hover:border-brand-primary transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{site.name}</span>
                    <span className="shrink-0 text-xs font-semibold text-status-live">
                      {site.activeUsers} live
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-text-muted">
                    {site.todayVisitors.toLocaleString()} today
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Detailed Breakdowns */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.18] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Top Active Pages</h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Live
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {(snapshot?.topPages ?? []).map((p, idx) => {
                const pct = Math.round((p.activeUsers / maxPages) * 100);
                return (
                  <div key={`${p.page}-${p.path ?? ""}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-text-primary">{p.page}</p>
                        {p.path && (
                          <p className="truncate font-mono text-[10px] text-text-muted">
                            {p.path === "/" ? "/ (Landing page)" : p.path}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums">{p.activeUsers}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-primary">
                      <div className="h-full rounded-full bg-brand-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-status-live/75 bg-gradient-to-br from-[#297757]/[0.06] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Top Countries</h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-status-live">
                Geo
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {(snapshot?.topCountries ?? []).slice(0, 8).map((c) => {
                const pct = Math.round((c.activeUsers / maxCountries) * 100);
                return (
                  <div key={c.country} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2 text-text-muted">{c.country}</span>
                      <span className="font-semibold tabular-nums text-status-live">{c.activeUsers}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-primary">
                      <div className="h-full rounded-full bg-status-live" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.18] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Traffic Sources</h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Today
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {(snapshot?.topSources ?? []).map((s) => {
                const pct = Math.round((s.sessions / maxSources) * 100);
                return (
                  <div key={s.source} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2 text-text-muted">{s.source}</span>
                      <span className="font-semibold tabular-nums">{s.sessions}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-primary">
                      <div className="h-full rounded-full bg-brand-primary/80" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight/85 bg-gradient-to-br from-[#ffc53a]/[0.12] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Devices</h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Share
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {(snapshot?.devices ?? []).map((d) => {
                const pct = Math.round((d.activeUsers / totalDevices) * 100);
                return (
                  <div key={d.device} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="capitalize text-text-muted">{d.device}</span>
                      <span className="font-semibold tabular-nums">{d.activeUsers} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-primary">
                      <div className="h-full rounded-full bg-brand-highlight" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 30-Minute MongoDB Snapshot History */}
        <section className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/80 bg-gradient-to-br from-[#cdd4fb]/[0.16] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Database className="h-4 w-4 text-brand-primary dark:text-brand-highlight" />
              <h2 className="text-base font-semibold">30-Minute Snapshot History</h2>
              <span className="rounded-full bg-brand-primary/12 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-brand-primary dark:text-brand-highlight">
                {historyTotal.toLocaleString()} {historyTotal === 1 ? "record" : "records"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-text-muted">
                <span>Rows:</span>
                <GlassSelect
                  value={String(rowsPerPage)}
                  onChange={(v) => {
                    setRowsPerPage(Number(v));
                    setHistoryPage(1);
                  }}
                  ariaLabel="Snapshots per page"
                  options={[
                    { value: "10", label: "10" },
                    { value: "25", label: "25" },
                    { value: "50", label: "50" },
                  ]}
                />
              </div>
              <button
                onClick={clearDemoRecords}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/80 px-3 py-2 text-xs font-semibold text-text-muted hover:border-red-500 hover:text-red-500 transition cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Demo
              </button>
              <button
                onClick={recordNow}
                disabled={recording}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {recording ? "Recording..." : "Record Snapshot Now"}
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-xs uppercase tracking-wider text-text-muted">
                  <th className="py-2.5 pr-3">#</th>
                  <th className="py-2.5 pr-4">Recorded At</th>
                  <th className="py-2.5 pr-4">Site</th>
                  <th className="py-2.5 pr-4">Active Users</th>
                  <th className="py-2.5 pr-4">Today Visitors</th>
                  <th className="py-2.5 pr-4">Pageviews</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {historyLoading && history.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-text-muted">
                      Loading snapshot history...
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-text-muted">
                      No snapshots recorded yet. Click &ldquo;Record Snapshot Now&rdquo; to save one.
                    </td>
                  </tr>
                ) : (
                  history.map((row, idx) => (
                    <tr key={row._id ?? idx} className="hover:bg-bg-primary/50">
                      <td className="py-2.5 pr-3 text-xs tabular-nums text-text-muted">
                        {(historyPage - 1) * rowsPerPage + idx + 1}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-text-muted">
                        {row.recordedAt ? new Date(row.recordedAt).toLocaleString() : "—"}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold">{row.siteName ?? "Hunarho"}</td>
                      <td className="py-2.5 pr-4 tabular-nums">{row.activeUsers}</td>
                      <td className="py-2.5 pr-4 tabular-nums">{row.todayVisitors}</td>
                      <td className="py-2.5 pr-4 tabular-nums">{row.todayPageViews}</td>
                      <td className="py-2.5 text-right">
                        {row._id && (
                          <button
                            onClick={() => deleteRecord(row._id)}
                            className="rounded-lg p-1.5 text-text-muted hover:bg-red-500/10 hover:text-red-500 transition cursor-pointer"
                            title="Delete snapshot"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {historyTotal > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-3 text-xs text-text-muted">
              <span>
                Showing{" "}
                <strong className="text-text-primary tabular-nums">
                  {(historyPage - 1) * rowsPerPage + 1}–
                  {Math.min(historyPage * rowsPerPage, historyTotal)}
                </strong>{" "}
                of <strong className="text-text-primary tabular-nums">{historyTotal}</strong> snapshots
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={historyPage <= 1 || historyLoading}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  className="hover-pill inline-flex items-center gap-1 rounded-lg border border-border-subtle px-2.5 py-1 font-medium text-text-primary hover:border-brand-primary disabled:opacity-40 cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Prev</span>
                </button>

                {Array.from({ length: totalHistoryPages }, (_, i) => i + 1)
                  .filter((p) => {
                    if (totalHistoryPages <= 5) return true;
                    if (p === 1 || p === totalHistoryPages) return true;
                    return Math.abs(p - historyPage) <= 1;
                  })
                  .reduce<Array<number | "ellipsis">>((acc, p, idx, arr) => {
                    if (idx > 0 && p - arr[idx - 1] > 1) acc.push("ellipsis");
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((item, idx) =>
                    item === "ellipsis" ? (
                      <span key={`e-${idx}`} className="px-1 text-text-muted">
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        disabled={historyLoading}
                        onClick={() => setHistoryPage(item)}
                        className={`min-w-[28px] rounded-lg border px-2 py-1 text-xs font-semibold tabular-nums transition cursor-pointer ${
                          item === historyPage
                            ? "border-brand-primary bg-brand-primary text-white shadow-sm"
                            : "border-border-subtle bg-bg-primary/60 text-text-muted hover:border-brand-primary hover:text-text-primary"
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}

                <button
                  type="button"
                  disabled={historyPage >= totalHistoryPages || historyLoading}
                  onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                  className="hover-pill inline-flex items-center gap-1 rounded-lg border border-border-subtle px-2.5 py-1 font-medium text-text-primary hover:border-brand-primary disabled:opacity-40 cursor-pointer"
                  aria-label="Next page"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </AuroraBackground>
  );
}
