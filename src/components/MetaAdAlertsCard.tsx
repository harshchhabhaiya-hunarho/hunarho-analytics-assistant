"use client";

import { AlertTriangle, CheckCircle2, Flame, Info, Wallet } from "lucide-react";
import type { MetaAdAlert } from "@/lib/metaAlerts";
import type { MetaBudgetPacing } from "@/lib/metaAds";

interface MetaAdAlertsCardProps {
  alerts: MetaAdAlert[];
  spend: number;
  monthlyBudget?: number;
  budgetPacing?: MetaBudgetPacing;
  currency: string;
}

function fmtCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

export function MetaAdAlertsCard({
  alerts,
  spend,
  monthlyBudget,
  budgetPacing,
  currency,
}: MetaAdAlertsCardProps) {
  const effectiveBudget = budgetPacing?.monthlyBudget ?? monthlyBudget;
  const effectiveSpend = budgetPacing?.mtdSpend ?? spend;
  const budgetPct =
    effectiveBudget && effectiveBudget > 0
      ? Math.min(100, Math.round((effectiveSpend / effectiveBudget) * 100))
      : null;

  const paceBadge = budgetPacing
    ? budgetPacing.status === "exhausted"
      ? { label: "Exhausted", cls: "bg-red-500/15 text-red-500" }
      : budgetPacing.status === "over_pacing"
        ? {
            label: `Over-pacing +${Math.round(budgetPacing.paceDeltaPct)}%`,
            cls: "bg-brand-highlight/20 text-amber-800 dark:text-brand-highlight",
          }
        : budgetPacing.status === "under_pacing"
          ? {
              label: `Under-pacing ${Math.round(budgetPacing.paceDeltaPct)}%`,
              cls: "bg-brand-primary/15 text-brand-primary dark:text-brand-highlight",
            }
          : { label: "On Track", cls: "bg-status-live/15 text-status-live" }
    : null;

  return (
    <section className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight/80 bg-gradient-to-br from-[#ffc53a]/[0.08] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-highlight/20 text-brand-primary dark:text-brand-highlight">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Ad Health, Fatigue &amp; Monthly Pacing</h3>
            <p className="text-[11px] text-text-muted">
              Automatic detection for high frequency fatigue, zero-result burn, learning status &amp; MTD pace
            </p>
          </div>
        </div>

        {effectiveBudget && effectiveBudget > 0 && budgetPct !== null && (
          <div className="flex items-center gap-3 rounded-xl border border-border-subtle bg-bg-primary/70 px-3 py-2 text-xs">
            <Wallet className="h-4 w-4 shrink-0 text-brand-primary dark:text-brand-highlight" />
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  MTD Budget Pace
                </span>
                {paceBadge && (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${paceBadge.cls}`}>
                    {paceBadge.label}
                  </span>
                )}
              </div>
              <p className="mt-0.5 font-semibold tabular-nums">
                {fmtCurrency(effectiveSpend, currency)} / {fmtCurrency(effectiveBudget, currency)} ({budgetPct}%)
              </p>
              <div className="relative mt-1 h-1.5 w-48 overflow-hidden rounded-full bg-border-subtle/70">
                <div
                  className={`h-full rounded-full transition-all ${
                    budgetPct >= 95
                      ? "bg-red-500"
                      : budgetPacing?.status === "over_pacing"
                        ? "bg-brand-highlight"
                        : "bg-status-live"
                  }`}
                  style={{ width: `${budgetPct}%` }}
                />
                {budgetPacing && (
                  <span
                    title={`Expected linear pace: ${budgetPacing.expectedPct}% (Day ${budgetPacing.daysElapsed}/${budgetPacing.daysInMonth})`}
                    className="absolute top-0 bottom-0 w-0.5 bg-text-primary/70"
                    style={{ left: `${Math.min(100, budgetPacing.expectedPct)}%` }}
                  />
                )}
              </div>
              {budgetPacing && (
                <p className="mt-1 text-[10px] text-text-muted tabular-nums">
                  Day {budgetPacing.daysElapsed}/{budgetPacing.daysInMonth} • Proj. EOM:{" "}
                  {fmtCurrency(budgetPacing.projectedMonthEndSpend, currency)}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4">
        {alerts.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-status-live/25 bg-status-live/10 px-3.5 py-2.5 text-xs text-status-live">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              All active campaigns look healthy — no creative fatigue or zero-result budget burn detected.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {alerts.map((alert) => {
              const style =
                alert.severity === "critical"
                  ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                  : alert.severity === "warning"
                    ? "border-brand-highlight/40 bg-brand-highlight/15 text-amber-800 dark:text-brand-highlight"
                    : "border-brand-primary/30 bg-brand-primary/10 text-brand-primary dark:text-brand-highlight";

              return (
                <div
                  key={alert.id}
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${style}`}
                >
                  {alert.severity === "info" ? (
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-text-primary">{alert.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-text-muted">
                      {alert.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
