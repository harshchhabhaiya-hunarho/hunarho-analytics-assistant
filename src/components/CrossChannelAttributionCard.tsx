"use client";

import { useEffect, useState } from "react";
import { ArrowRight, GitCompare } from "lucide-react";
import type { CrossChannelAttributionResponse } from "@/app/api/meta-ads/attribution/route";
import { StatInfoButton } from "@/components/StatInfoButton";

interface CrossChannelAttributionCardProps {
  selectedAccount: string;
  selectedSite?: string;
  datePreset: string;
  customStart?: string;
  customEnd?: string;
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

export function CrossChannelAttributionCard({
  selectedAccount,
  selectedSite = "all",
  datePreset,
  customStart,
  customEnd,
}: CrossChannelAttributionCardProps) {
  const [data, setData] = useState<CrossChannelAttributionResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          account: selectedAccount,
          site: selectedSite,
          preset: datePreset,
        });
        if (datePreset === "custom" && customStart && customEnd) {
          params.set("startDate", customStart);
          params.set("endDate", customEnd);
        }
        const res = await fetch(`/api/meta-ads/attribution?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok && active) {
          setData((await res.json()) as CrossChannelAttributionResponse);
        }
      } catch {
        // Ignore transient network errors
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [selectedAccount, selectedSite, datePreset, customStart, customEnd]);

  const currency = data?.meta.currency ?? "INR";

  return (
    <section className="glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-status-live/80 bg-gradient-to-br from-[#297757]/[0.08] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-status-live/15 text-status-live">
            <GitCompare className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold">Meta Ads ↔ GA4 True Funnel Attribution</h3>
              <StatInfoButton
                title="Meta Ads to GA4 Attribution"
                description="Compares Meta-reported Link Clicks against real GA4 sessions tagged with Facebook/Instagram/Meta UTMs to uncover click drop-off and true Cost per Engaged Session."
                formula="Click→Session % = GA4 Meta Sessions ÷ Meta Link Clicks × 100"
              />
            </div>
            <p className="text-[11px] text-text-muted">
              {data?.meta.accountName ?? "Meta Ads"} → {data?.ga4.siteName ?? "GA4 Website"}
            </p>
          </div>
        </div>
      </div>

      {loading && !data ? (
        <div className="mt-4 h-24 animate-pulse rounded-xl bg-border-subtle/50" />
      ) : data ? (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border-subtle bg-bg-primary/60 p-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Meta Link Clicks
              </span>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {data.meta.linkClicks.toLocaleString()}
              </p>
              <span className="text-[10px] text-text-muted">
                Spend: {fmtCurrency(data.meta.spend, currency)}
              </span>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-primary/60 p-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                GA4 Meta Sessions
              </span>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {data.ga4.sessions.toLocaleString()}
              </p>
              <span className="text-[10px] text-text-muted">
                {data.ga4.configured
                  ? `${data.funnel.clickToSessionRatePct}% click-to-session`
                  : "GA4 not connected"}
              </span>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-primary/60 p-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Engaged Sessions
              </span>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {data.ga4.engagedSessions.toLocaleString()}
              </p>
              <span className="text-[10px] text-status-live font-medium">
                {(data.ga4.engagementRate * 100).toFixed(1)}% engagement rate
              </span>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-primary/60 p-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Cost / Engaged Session
              </span>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {data.ga4.engagedSessions > 0
                  ? fmtCurrency(data.funnel.costPerEngagedSession, currency)
                  : "—"}
              </p>
              <span className="text-[10px] text-text-muted">
                {data.funnel.dropOffPct > 0
                  ? `${data.funnel.dropOffPct}% click drop-off`
                  : "True landing efficiency"}
              </span>
            </div>
          </div>

          {data.ga4.sources.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border-subtle/70">
              <table className="w-full text-left text-xs">
                <thead className="bg-bg-primary/70 text-[10px] uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-3 py-2">GA4 Source / Medium</th>
                    <th className="px-3 py-2 text-right">Sessions</th>
                    <th className="px-3 py-2 text-right">Engaged</th>
                    <th className="px-3 py-2 text-right">Eng. Rate</th>
                    <th className="px-3 py-2 text-right">Events</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/60">
                  {data.ga4.sources.slice(0, 5).map((src) => (
                    <tr key={src.sourceMedium} className="hover:bg-bg-primary/40">
                      <td className="px-3 py-2 font-medium inline-flex items-center gap-1.5">
                        <ArrowRight className="h-3 w-3 text-status-live" />
                        {src.sourceMedium}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {src.sessions.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {src.engagedSessions.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {(src.engagementRate * 100).toFixed(1)}%
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {src.eventCount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
