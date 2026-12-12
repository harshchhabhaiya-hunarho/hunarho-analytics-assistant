"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Database, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/ga4";

interface HistoryRecord extends AnalyticsSnapshot {
  _id?: string;
  recordedAt?: string;
}

export default function DetailedAnalyticsPage() {
  const [selectedSite, setSelectedSite] = useState("all");
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [recording, setRecording] = useState(false);

  const loadData = useCallback(async () => {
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

  return (
    <div className="relative min-h-screen bg-bg-primary text-text-primary">
      <div className="animate-gemini-glow pointer-events-none fixed inset-x-0 bottom-0 h-80 bg-gradient-to-t from-brand-primary/18 via-[#1d4ed8]/10 to-transparent blur-3xl dark:from-brand-primary/30" />

      <header className="glass-panel sticky top-0 z-20 border-b border-border-subtle">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-surface px-3 py-1.5 text-xs font-semibold hover:border-brand-primary transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Command Centre
            </Link>
            <h1 className="text-base font-semibold sm:text-lg">Detailed Analytics</h1>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedSite}
              onChange={(e) => setSelectedSite(e.target.value)}
              className="rounded-xl border border-border-subtle bg-bg-primary px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-brand-primary cursor-pointer"
            >
              <option value="all">All Websites</option>
              <option value="hunarho">Hunarho</option>
              <option value="avgclab">AVGC Lab</option>
              <option value="site3">Website 3</option>
              <option value="site4">Website 4</option>
              <option value="site5">Website 5</option>
              <option value="site6">Website 6</option>
              <option value="site7">Website 7</option>
            </select>

            <button
              onClick={loadData}
              className="rounded-xl border border-border-subtle bg-bg-surface p-2 text-text-muted hover:text-text-primary transition cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {/* Live Summary */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="glass-panel rounded-2xl border border-border-subtle p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Active Users
            </span>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {snapshot?.activeUsers?.toLocaleString() ?? "—"}
            </p>
          </div>
          <div className="glass-panel rounded-2xl border border-border-subtle p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Today&apos;s Visitors
            </span>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {snapshot?.todayVisitors?.toLocaleString() ?? "—"}
            </p>
          </div>
          <div className="glass-panel rounded-2xl border border-border-subtle p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Today&apos;s Pageviews
            </span>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {snapshot?.todayPageViews?.toLocaleString() ?? "—"}
            </p>
          </div>
          <div className="glass-panel rounded-2xl border border-border-subtle p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Stored Snapshots
            </span>
            <p className="mt-2 text-3xl font-semibold tabular-nums">{history.length}</p>
          </div>
        </section>

        {/* Detailed Breakdowns: Pages, Countries, Sources, Devices */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="glass-panel rounded-2xl border border-border-subtle p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Top Active Pages</h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Live
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {(snapshot?.topPages ?? []).map((p) => {
                const max = Math.max(...(snapshot?.topPages.map((x) => x.activeUsers) ?? [1]), 1);
                const pct = Math.round((p.activeUsers / max) * 100);
                return (
                  <div key={p.page} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2 text-text-muted">{p.page}</span>
                      <span className="font-semibold tabular-nums">{p.activeUsers}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-primary">
                      <div className="h-full rounded-full bg-brand-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-panel rounded-2xl border border-border-subtle p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Top Countries</h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-status-live">
                Geo
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {(snapshot?.topCountries ?? []).map((c) => {
                const max = Math.max(...(snapshot?.topCountries.map((x) => x.activeUsers) ?? [1]), 1);
                const pct = Math.round((c.activeUsers / max) * 100);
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

          <div className="glass-panel rounded-2xl border border-border-subtle p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Traffic Sources</h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Today
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {(snapshot?.topSources ?? []).map((s) => {
                const max = Math.max(...(snapshot?.topSources.map((x) => x.sessions) ?? [1]), 1);
                const pct = Math.round((s.sessions / max) * 100);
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

          <div className="glass-panel rounded-2xl border border-border-subtle p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Devices</h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Share
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {(snapshot?.devices ?? []).map((d) => {
                const total = Math.max(
                  (snapshot?.devices ?? []).reduce((acc, cur) => acc + cur.activeUsers, 0),
                  1
                );
                const pct = Math.round((d.activeUsers / total) * 100);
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
        <section className="glass-panel rounded-2xl border border-border-subtle p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-brand-primary dark:text-brand-highlight" />
              <h2 className="text-base font-semibold">30-Minute Snapshot History</h2>
            </div>
            <button
              onClick={recordNow}
              disabled={recording}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {recording ? "Recording..." : "Record Snapshot Now"}
            </button>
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
    </div>
  );
}
