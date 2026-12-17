"use client";

import { Target, Zap } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/ga4";
import { StatInfoButton } from "@/components/StatInfoButton";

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
  const contactViews = (snapshot?.topPages ?? [])
    .filter((p) => (p.path ?? "").toLowerCase().includes("contact"))
    .reduce((acc, p) => acc + p.activeUsers, 0);
  const contactRate =
    visitors > 0 ? ((contactViews / visitors) * 100).toFixed(1) : "0.0";

  return (
    <div className="glass-panel hover-card relative flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight bg-gradient-to-br from-[#ffc53a]/[0.12] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-5">
      <div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <h3 className="inline-flex items-center gap-2 text-sm font-semibold">
              <Zap className="h-4 w-4 text-brand-highlight" />
              Key Events &amp; Lead Funnel
            </h3>
            <StatInfoButton
              title="Key Events & Lead Funnel"
              description="Tracks top GA4 events alongside /contact page intent conversion relative to total visitors."
              formula="/contact Intent Rate = (/contact views ÷ activeUsers) × 100"
              comparison="Bars scale by (eventCount ÷ max(eventCount)) × 100"
              align="left-to-right"
            />
          </div>
          <span className="h-2 w-2 rounded-full bg-brand-highlight" />
        </div>

        {/* Contact Intent Funnel Highlight */}
        <div className="mt-4 flex items-center justify-between rounded-xl border border-status-live/30 bg-status-live/10 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-status-live" />
            <div>
              <p className="font-semibold text-text-primary">/contact Intent Rate</p>
              <p className="text-[11px] text-text-muted">
                {contactViews.toLocaleString()} contact views / {visitors.toLocaleString()} visitors
              </p>
            </div>
          </div>
          <span className="text-base font-semibold tabular-nums text-status-live">
            {contactRate}%
          </span>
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
              return (
                <div key={`${ev.eventName}-${idx}`} className="hover-row space-y-1 px-1.5 py-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate pr-2 font-mono text-[11px]">{ev.eventName}</span>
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
