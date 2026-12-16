"use client";

import { Target, Zap } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/ga4";

interface KeyEventsFunnelCardProps {
  snapshot: AnalyticsSnapshot | null;
  rangeLabel: string;
}

/**
 * Summarizes top GA4 tracked events along with a Lead/Contact funnel conversion readout
 * comparing /contact page interest against overall visitors.
 */
export function KeyEventsFunnelCard({ snapshot, rangeLabel }: KeyEventsFunnelCardProps) {
  const events = snapshot?.topEvents ?? [];
  const maxEvent = Math.max(...events.map((e) => e.count), 1);

  const visitors = snapshot?.todayVisitors ?? 0;
  const totalKeyEvents =
    snapshot?.totalKeyEvents ??
    events.reduce((acc, ev) => acc + (ev.keyEvents ?? 0), 0);
  const contactViews = (snapshot?.topPages ?? [])
    .filter((p) => (p.path ?? "").toLowerCase().includes("contact"))
    .reduce((acc, p) => acc + p.activeUsers, 0);
  const contactRate =
    visitors > 0 ? ((contactViews / visitors) * 100).toFixed(1) : "0.0";
  const keyEventRate =
    visitors > 0 ? ((totalKeyEvents / visitors) * 100).toFixed(1) : "0.0";

  return (
    <div className="glass-panel hover-card flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight bg-gradient-to-br from-[#ffc53a]/[0.12] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
      <div>
        <div className="flex items-center justify-between">
          <h3 className="inline-flex items-center gap-2 text-sm font-semibold">
            <Zap className="h-4 w-4 text-brand-highlight" />
            Key Events &amp; Lead Funnel
          </h3>
          <span className="h-2 w-2 rounded-full bg-brand-highlight" />
        </div>

        {/* Contact Intent & GA4 Key Events Funnel Highlights */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl border border-status-live/30 bg-status-live/10 px-3 py-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <Target className="h-4 w-4 shrink-0 text-status-live" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-text-primary">/contact Intent</p>
                <p className="truncate text-[10px] text-text-muted">
                  {contactViews.toLocaleString()} / {visitors.toLocaleString()}
                </p>
              </div>
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-status-live">
              {contactRate}%
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-brand-highlight/40 bg-brand-highlight/12 px-3 py-2 text-xs">
            <div className="min-w-0">
              <p className="truncate font-semibold text-text-primary">GA4 Key Events</p>
              <p className="truncate text-[10px] text-text-muted">
                {totalKeyEvents.toLocaleString()} conversions
              </p>
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-brand-primary dark:text-brand-highlight">
              {keyEventRate}%
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-b border-border-subtle pb-2 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
          <span>Event Name</span>
          <span>Count (Users)</span>
        </div>

        <div className="mt-3 max-h-44 space-y-2.5 overflow-y-auto overflow-x-hidden pr-1">
          {events.length === 0 ? (
            <p className="py-4 text-center text-xs text-text-muted">No events recorded yet.</p>
          ) : (
            events.slice(0, 6).map((ev, idx) => {
              const pct = Math.round((ev.count / maxEvent) * 100);
              const conv = ev.keyEvents ?? 0;
              return (
                <div key={`${ev.eventName}-${idx}`} className="hover-row space-y-1 px-1.5 py-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-mono text-[11px]">{ev.eventName}</span>
                      {conv > 0 && (
                        <span className="shrink-0 rounded-full bg-brand-highlight/20 px-1.5 py-0.5 text-[9px] font-semibold text-brand-primary dark:text-brand-highlight">
                          {conv} key
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-brand-primary dark:text-brand-highlight">
                      {ev.count.toLocaleString()}{" "}
                      <span className="font-normal text-text-muted">({ev.users})</span>
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-bg-primary">
                    <div
                      className="h-full rounded-full bg-brand-highlight transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-[11px] text-text-muted">
        <span>{rangeLabel}</span>
        <span>{events.reduce((a, e) => a + e.count, 0).toLocaleString()} total events</span>
      </div>
    </div>
  );
}
