"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, TrendingUp, X, Zap } from "lucide-react";
import { detectAnomalies } from "@/lib/alerts";
import type { AnalyticsSnapshot } from "@/lib/ga4";

export function AnomalyAlertBanner({ snapshot }: { snapshot: AnalyticsSnapshot | null }) {
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const alerts = useMemo(
    () => detectAnomalies(snapshot).filter((a) => !dismissedIds.includes(a.id)),
    [snapshot, dismissedIds]
  );

  if (alerts.length === 0) return null;

  return (
    <div className="no-print space-y-2">
      {alerts.map((alert) => {
        const isPositive = alert.severity === "positive";
        const isCritical = alert.severity === "critical";
        const containerClass = isPositive
          ? "border-status-live/35 bg-status-live/10 text-status-live"
          : isCritical
            ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400"
            : "border-brand-highlight/60 bg-brand-highlight/15 text-text-primary";

        return (
          <div
            key={alert.id}
            className={`glass-panel animate-fade-up flex items-start justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs ${containerClass}`}
          >
            <div className="flex items-start gap-2.5">
              {isPositive ? (
                <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-status-live" />
              ) : isCritical ? (
                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand-highlight" />
              )}
              <div>
                <p className="font-semibold text-text-primary">{alert.title}</p>
                <p className="text-[11px] text-text-muted">{alert.detail}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDismissedIds((prev) => [...prev, alert.id])}
              aria-label="Dismiss alert"
              className="rounded-lg p-1 text-text-muted hover:bg-bg-primary/60 hover:text-text-primary cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
