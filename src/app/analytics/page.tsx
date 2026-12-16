"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Database, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/ga4";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { GlassSelect } from "@/components/GlassSelect";
import { NavTabs } from "@/components/NavTabs";
import { SiteComparisonCard } from "@/components/SiteComparisonCard";
import { useValueFlash } from "@/hooks/useValueFlash";

interface HealthSummary {
  ok: boolean;
  checks?: {
    ga4?: { connected?: boolean };
    mongodb?: { configured?: boolean; connected?: boolean; latencyMs?: number };
    ai?: { groq?: boolean; gemini?: boolean };
  };
}

interface HistoryRecord extends AnalyticsSnapshot {
  _id?: string;
  recordedAt?: string;
}

export default function DetailedAnalyticsPage() {
  const [selectedSite, setSelectedSite] = useState("all");
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [recording, setRecording] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyRowsPerPage, setHistoryRowsPerPage] = useState(10);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      const histQuery =
        selectedSite && selectedSite !== "all"
          ? `/api/analytics/history?limit=200&site=${encodeURIComponent(selectedSite)}`
          : "/api/analytics/history?limit=200";
      const [snapRes, histRes, healthRes] = await Promise.all([
        fetch(`/api/analytics?site=${encodeURIComponent(selectedSite)}`),
        fetch(histQuery, { cache: "no-store" }),
        fetch("/api/health", { cache: "no-store" }),
      ]);
      if (snapRes.ok) {
        setSnapshot((await snapRes.json()) as AnalyticsSnapshot);
      }
      if (histRes.ok) {
        const data = (await histRes.json()) as { records?: HistoryRecord[] };
        setHistory(data.records ?? []);
      }
      if (healthRes.ok || healthRes.status === 503) {
        setHealth((await healthRes.json().catch(() => null)) as HealthSummary | null);
      }
    } catch (err) {
      console.error("Failed to load detailed analytics:", err);
    } finally {
      setRefreshing(false);
    }
  }, [selectedSite]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const recordNow = async () => {
    setRecording(true);
    try {
      await fetch("/api/analytics/history", { method: "POST" });
      await loadData();
    } finally {
      setRecording(false);
    }
  };

  const deleteRecord = async (id?: string) => {
    if (!id) return;
    await fetch(`/api/analytics/history?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadData();
  };

  const clearDemoRecords = async () => {
    await fetch("/api/analytics/history?demo=true", { method: "DELETE" });
    setHistoryPage(1);
    await loadData();
  };

  const totalHistoryPages = Math.max(1, Math.ceil(history.length / historyRowsPerPage));
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const pagedHistory = history.slice(
    (safeHistoryPage - 1) * historyRowsPerPage,
    safeHistoryPage * historyRowsPerPage
  );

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
              onChange={(site) => {
                setSelectedSite(site);
                setHistoryPage(1);
              }}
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
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 font-semibold text-text-primary">
              <span
                className={`h-2 w-2 rounded-full ${
                  snapshot?.isDemo ? "bg-brand-highlight" : "bg-status-live animate-pulse"
                }`}
              />
              {snapshot?.siteName ?? "All Websites"} • {snapshot?.isDemo ? "Demo Data" : "GA4 Live"}
            </span>
            {health?.checks && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-bg-surface/80 px-2.5 py-0.5 text-[10px] font-medium">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health.ok ? "bg-status-live" : "bg-brand-highlight"
                  }`}
                />
                GA4 {health.checks.ga4?.connected ? "OK" : "Down"} • Mongo{" "}
                {health.checks.mongodb?.connected
                  ? `${health.checks.mongodb.latencyMs ?? 0}ms`
                  : health.checks.mongodb?.configured
                    ? "Error"
                    : "Off"}
              </span>
            )}
          </div>
          <span>
            Updated:{" "}
            {snapshot?.updatedAt ? new Date(snapshot.updatedAt).toLocaleTimeString() : "—"}
          </span>
        </div>

        {/* KPI Summary */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className={`glass-panel hover-card rounded-2xl border border-status-live/35 bg-gradient-to-br from-[#297757]/[0.08] via-transparent to-transparent dark:border-status-live/30 dark:from-transparent p-4 sm:p-5 ${activeUsersFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                Active Users
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-status-live/15 px-2 py-0.5 text-[10px] font-semibold text-status-live">
                <span className="h-1.5 w-1.5 rounded-full bg-status-live animate-pulse" />
                Live
              </span>
            </div>
            <p className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${activeUsersFlash.textFlashClass}`}>
              {snapshot?.activeUsers?.toLocaleString() ?? "—"}
            </p>
          </div>

          <div className={`glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/80 bg-gradient-to-br from-[#cdd4fb]/[0.24] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-4 sm:p-5 ${visitorsFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                Today&apos;s Visitors
              </span>
              <span className="text-[10px] text-text-muted">Unique</span>
            </div>
            <p className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${visitorsFlash.textFlashClass}`}>
              {snapshot?.todayVisitors?.toLocaleString() ?? "—"}
            </p>
          </div>

          <div className={`glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-[#36348E]/70 bg-gradient-to-br from-[#cdd4fb]/[0.22] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-4 sm:p-5 ${pageViewsFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                Pageviews
              </span>
              <span className="text-[10px] text-text-muted">Views</span>
            </div>
            <p className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${pageViewsFlash.textFlashClass}`}>
              {snapshot?.todayPageViews?.toLocaleString() ?? "—"}
            </p>
          </div>

          <div className={`glass-panel hover-card rounded-2xl border border-brand-primary/30 border-t-2 border-t-brand-highlight bg-gradient-to-br from-[#ffc53a]/[0.16] via-transparent to-transparent dark:border-t-brand-primary/30 dark:from-transparent p-4 sm:p-5 ${ratioFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                Pages / Visitor
              </span>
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

        {/* Websites Overview & Side-by-Side Comparison (when All Websites selected) */}
        {selectedSite === "all" && snapshot?.siteBreakdown && (
          <SiteComparisonCard
            sites={snapshot.siteBreakdown}
            rangeLabel="Today"
            onSelectSite={setSelectedSite}
          />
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
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-brand-primary dark:text-brand-highlight" />
              <h2 className="text-base font-semibold">30-Minute Snapshot History</h2>
            </div>
            <div className="flex items-center gap-2">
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
                  <th className="py-2.5 pr-4">Recorded At</th>
                  <th className="py-2.5 pr-4">Site</th>
                  <th className="py-2.5 pr-4">Active Users</th>
                  <th className="py-2.5 pr-4">Today Visitors</th>
                  <th className="py-2.5 pr-4">Pageviews</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-text-muted">
                      No snapshots recorded yet. Click &ldquo;Record Snapshot Now&rdquo; to save one.
                    </td>
                  </tr>
                ) : (
                  pagedHistory.map((row, idx) => (
                    <tr key={row._id ?? idx} className="hover:bg-bg-primary/50">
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

          {history.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-3 text-xs text-text-muted">
              <div className="flex items-center gap-1.5">
                <span>Rows:</span>
                <GlassSelect
                  value={String(historyRowsPerPage)}
                  onChange={(v) => {
                    setHistoryRowsPerPage(Number(v));
                    setHistoryPage(1);
                  }}
                  ariaLabel="Snapshot history rows per page"
                  options={[
                    { value: "10", label: "10" },
                    { value: "25", label: "25" },
                    { value: "50", label: "50" },
                  ]}
                />
              </div>

              <div className="flex items-center gap-3">
                <span className="tabular-nums">
                  {`${(safeHistoryPage - 1) * historyRowsPerPage + 1}–${Math.min(
                    safeHistoryPage * historyRowsPerPage,
                    history.length
                  )} of ${history.length}`}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safeHistoryPage <= 1}
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="rounded-lg border border-border-subtle p-1 hover:border-brand-primary disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-1.5 text-[11px] font-medium tabular-nums text-text-primary">
                    {safeHistoryPage} / {totalHistoryPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeHistoryPage >= totalHistoryPages}
                    onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                    aria-label="Next page"
                    className="rounded-lg border border-border-subtle p-1 hover:border-brand-primary disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </AuroraBackground>
  );
}
