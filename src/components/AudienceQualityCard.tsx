"use client";

import { Clock, RefreshCw, UserCheck, UserPlus } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/ga4";
import { formatSessionDuration } from "@/lib/executiveSummary";
import { StatInfoButton } from "@/components/StatInfoButton";

interface AudienceQualityCardProps {
  snapshot: AnalyticsSnapshot | null;
  rangeLabel: string;
}

/**
 * Displays executive audience quality metrics: New vs Returning visitor split,
 * Engagement Rate, Bounce Rate, and Average Session Duration.
 */
export function AudienceQualityCard({ snapshot, rangeLabel }: AudienceQualityCardProps) {
  const newUsers = snapshot?.newUsers ?? 0;
  const returningUsers = snapshot?.returningUsers ?? 0;
  const splitTotal = Math.max(newUsers + returningUsers, 1);
  const newPct = snapshot && newUsers + returningUsers > 0 ? Math.round((newUsers / splitTotal) * 100) : 0;
  const retPct = snapshot && newUsers + returningUsers > 0 ? Math.max(0, 100 - newPct) : 0;

  const engPct = snapshot?.engagementRate !== undefined ? (snapshot.engagementRate * 100).toFixed(1) : "0.0";
  const bouncePct = snapshot?.bounceRate !== undefined ? (snapshot.bounceRate * 100).toFixed(1) : "0.0";
  const avgTime = formatSessionDuration(snapshot?.avgSessionSeconds ?? 0);

  return (
    <div className="glass-panel hover-card relative flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.18] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-5">
      <div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-semibold">Audience Quality &amp; Retention</h3>
            <StatInfoButton
              title="Audience Quality & Retention"
              description="Measures visitor loyalty (New vs Returning) and session quality (Engagement, Bounce Rate, and Avg Duration)."
              formula="Returning = max(0, activeUsers − newUsers) | Eng = engagedSessions ÷ sessions"
              comparison="Bounce Rate = 100% − Engagement Rate"
            />
          </div>
          <span className="h-2 w-2 rounded-full bg-brand-primary dark:bg-brand-highlight" />
        </div>

        {/* New vs Returning Split Bar */}
        <div className="mt-4 space-y-2 rounded-xl border border-border-subtle/70 bg-bg-primary/60 p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            <span>New vs Returning Visitors</span>
            <span className="tabular-nums text-text-primary">
              {(newUsers + returningUsers).toLocaleString()} total
            </span>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-border-subtle/60">
            <div
              className="h-full bg-brand-primary transition-all duration-300"
              style={{ width: `${newPct}%` }}
              title={`New: ${newPct}%`}
            />
            <div
              className="h-full bg-status-live transition-all duration-300"
              style={{ width: `${retPct}%` }}
              title={`Returning: ${retPct}%`}
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-text-primary">
              <UserPlus className="h-3.5 w-3.5 text-brand-primary dark:text-brand-highlight" />
              New: <strong className="tabular-nums">{newUsers.toLocaleString()}</strong> ({newPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 text-text-primary">
              <UserCheck className="h-3.5 w-3.5 text-status-live" />
              Returning: <strong className="tabular-nums">{returningUsers.toLocaleString()}</strong> ({retPct}%)
            </span>
          </div>
        </div>

        {/* 3 Core Quality Metrics */}
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          <div className="hover-row relative rounded-xl border border-border-subtle/70 bg-bg-primary/60 p-3 hover:z-30 focus-within:z-30">
            <div className="flex items-center justify-between gap-1">
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Engagement
              </span>
              <StatInfoButton
                title="Engagement Rate"
                description="Share of sessions lasting >10s, triggering a conversion, or having 2+ pageviews."
                formula="(engagedSessions ÷ sessions) × 100"
              />
            </div>
            <p className="mt-1 text-lg font-semibold tabular-nums text-status-live">{engPct}%</p>
          </div>

          <div className="hover-row relative rounded-xl border border-border-subtle/70 bg-bg-primary/60 p-3 hover:z-30 focus-within:z-30">
            <div className="flex items-center justify-between gap-1">
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Bounce Rate
              </span>
              <StatInfoButton
                title="Bounce Rate"
                description="Share of non-engaged single-page sessions."
                formula="100% − Engagement Rate"
                align="right-to-left"
              />
            </div>
            <p className="mt-1 text-lg font-semibold tabular-nums text-brand-highlight">{bouncePct}%</p>
          </div>

          <div className="hover-row relative rounded-xl border border-border-subtle/70 bg-bg-primary/60 p-3 hover:z-30 focus-within:z-30">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 truncate text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                <Clock className="h-3 w-3 shrink-0" />
                Avg Time
              </span>
              <StatInfoButton
                title="Avg Session Time"
                description="Mean session length across all visits in the selected date range."
                formula="GA4 averageSessionDuration (weighted by sessions)"
                align="right"
              />
            </div>
            <p className="mt-1 text-lg font-semibold tabular-nums">{avgTime}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-[11px] text-text-muted">
        <span>{rangeLabel}</span>
        <span className="inline-flex items-center gap-1 text-text-muted">
          <RefreshCw className="h-3 w-3" />
          {(snapshot?.engagedSessions ?? 0).toLocaleString()} engaged sessions
        </span>
      </div>
    </div>
  );
}
