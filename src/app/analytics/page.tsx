"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Database, Globe, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/ga4";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { GlassSelect } from "@/components/GlassSelect";
import { NavTabs } from "@/components/NavTabs";
import { useValueFlash } from "@/hooks/useValueFlash";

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

  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [snapRes, histRes] = await Promise.all([
        fetch(`/api/analytics?site=${encodeURIComponent(selectedSite)}`),
        fetch("/api/analytics/history?limit=48"),
      ]);
      if (snapRes.ok) {
        setSnapshot((await snapRes.json()) as AnalyticsSnapshot);
      }
      if (histRes.ok) {
        const data = (await histRes.json()) as { records?: HistoryRecord[] };
        setHistory(data.records ?? []);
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
    await loadData();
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
      <header className="sticky top-0 z-30 w-full border-b border-border-subtle bg-gradient-to-r from-[#cdd4fb]/35 via-white/85 to-[#ffc53a]/15 backdrop-blur-xl dark:from-[#36348E]/28 dark:via-[#191c2b]/88 dark:to-[#ffc53a]/[0.08]">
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
              onChange={setSelectedSite}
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
          <div className={`glass-panel hover-card rounded-2xl border border-status-live/35 bg-gradient-to-br from-[#297757]/[0.08] via-transparent to-transparent dark:border-status-live/40 dark:from-[#297757]/[0.13] p-4 sm:p-5 ${activeUsersFlash.cardFlashClass}`}>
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

          <div className={`glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/80 bg-gradient-to-br from-[#cdd4fb]/[0.24] via-transparent to-transparent dark:border-t-brand-primary/85 dark:from-[#36348E]/[0.18] p-4 sm:p-5 ${visitorsFlash.cardFlashClass}`}>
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

          <div className={`glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-[#36348E]/70 bg-gradient-to-br from-[#cdd4fb]/[0.22] via-transparent to-transparent dark:border-t-brand-primary/85 dark:from-[#36348E]/[0.18] p-4 sm:p-5 ${pageViewsFlash.cardFlashClass}`}>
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

          <div className={`glass-panel hover-card rounded-2xl border border-brand-primary/30 border-t-2 border-t-brand-highlight bg-gradient-to-br from-[#ffc53a]/[0.16] via-transparent to-transparent dark:border-t-brand-highlight/75 dark:from-[#ffc53a]/[0.08] p-4 sm:p-5 ${ratioFlash.cardFlashClass}`}>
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

        {/* Websites Overview (when All Websites selected) */}
        {selectedSite === "all" && snapshot?.siteBreakdown && (
          <section className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-status-live/75 bg-gradient-to-br from-[#297757]/[0.06] via-transparent to-transparent dark:border-t-status-live/80 dark:from-[#297757]/[0.10] p-5">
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
                  onClick={() => setSelectedSite(site.id)}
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
          <div className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.18] via-transparent to-transparent dark:border-t-brand-primary/85 dark:from-[#36348E]/[0.16] p-5">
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

          <div className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-status-live/75 bg-gradient-to-br from-[#297757]/[0.06] via-transparent to-transparent dark:border-t-status-live/80 dark:from-[#297757]/[0.10] p-5">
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

          <div className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.18] via-transparent to-transparent dark:border-t-brand-primary/85 dark:from-[#36348E]/[0.16] p-5">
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

          <div className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight/85 bg-gradient-to-br from-[#ffc53a]/[0.12] via-transparent to-transparent dark:border-t-brand-highlight/75 dark:from-[#ffc53a]/[0.07] p-5">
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
        <section className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/80 bg-gradient-to-br from-[#cdd4fb]/[0.16] via-transparent to-transparent dark:border-t-brand-primary/85 dark:from-[#36348E]/[0.16] p-5 sm:p-6">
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
                  history.map((row, idx) => (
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
        </section>
      </main>
    </AuroraBackground>
  );
}
