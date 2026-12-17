"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Film, Image as ImageIcon, RefreshCw, Search } from "lucide-react";
import type { MetaAdsSnapshot } from "@/lib/metaAds";
import { useSavedMetaFilters } from "@/hooks/useSavedFilters";
import { downloadCsv } from "@/lib/exportCsv";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { DateRangePicker } from "@/components/DateRangePicker";
import { GlassSelect } from "@/components/GlassSelect";

function fmtCurrency(amount: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export default function MetaCreativesPage() {
  const {
    selectedAccount,
    setSelectedAccount,
    datePreset,
    setDatePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    filtersReady,
  } = useSavedMetaFilters("all", "last_7_days");

  const [snapshot, setSnapshot] = useState<MetaAdsSnapshot | null>(null);
  const [accounts, setAccounts] = useState<Array<{ id: string; name: string }>>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ account: selectedAccount, preset: datePreset });
      if (datePreset === "custom" && customStart && customEnd) {
        params.set("startDate", customStart);
        params.set("endDate", customEnd);
      }
      const res = await fetch(`/api/meta-ads?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as MetaAdsSnapshot & {
          accounts?: Array<{ id: string; name: string }>;
        };
        setSnapshot(data);
        if (data.accounts) setAccounts(data.accounts);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedAccount, datePreset, customStart, customEnd]);

  useEffect(() => {
    if (!filtersReady) return;
    const t = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(t);
  }, [filtersReady, loadData]);

  const creatives = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (snapshot?.creatives ?? []).filter(
      (cr) =>
        !q ||
        cr.adName.toLowerCase().includes(q) ||
        (cr.title ?? "").toLowerCase().includes(q) ||
        cr.campaignName.toLowerCase().includes(q)
    );
  }, [snapshot, search]);

  const currency = snapshot?.currency ?? "INR";

  const handleExport = () => {
    downloadCsv(
      `meta-creatives-${datePreset}.csv`,
      ["Ad Name", "Campaign", "Spend", "Impressions", "Freq", "CTR %", "Results", "CPL", "ROAS", "Hook Rate %", "Hold Rate %"],
      creatives.map((cr) => [
        cr.adName,
        cr.campaignName,
        cr.spend,
        cr.impressions,
        cr.frequency,
        cr.ctr,
        cr.results,
        cr.costPerResult,
        cr.roas,
        cr.hookRate,
        cr.holdRate,
      ])
    );
  };

  return (
    <AuroraBackground className="overflow-x-hidden">
      <header className="sticky top-0 z-30 w-full border-b border-border-subtle bg-bg-surface/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/ads"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/70 px-3 py-1.5 text-xs font-semibold hover:border-brand-primary transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Meta Ads
            </Link>
            <h1 className="text-sm font-semibold sm:text-base">Creative Leaderboard</h1>
          </div>

          <div className="flex items-center gap-2">
            {accounts.length > 0 && (
              <GlassSelect
                value={selectedAccount}
                onChange={setSelectedAccount}
                ariaLabel="Select Meta Ad Account"
                options={[
                  ...(accounts.length > 1 ? [{ value: "all", label: "All Ad Accounts" }] : []),
                  ...accounts.map((a) => ({ value: a.id, label: a.name })),
                ]}
              />
            )}
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/70 px-3 py-1.5 text-xs font-semibold hover:border-brand-primary cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-xl border border-border-subtle bg-bg-primary/70 p-2 text-text-muted hover:text-text-primary cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl space-y-5 px-3 py-6 sm:px-6">
        <DateRangePicker
          value={datePreset}
          onChange={setDatePreset}
          customStart={customStart}
          customEnd={customEnd}
          onCustomStartChange={setCustomStart}
          onCustomEndChange={setCustomEnd}
        />

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-text-muted">
            Showing {creatives.length} ad creative{creatives.length === 1 ? "" : "s"} sorted by spend
          </p>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search creatives..."
              className="rounded-xl border border-border-subtle bg-bg-surface/80 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-brand-primary"
            />
          </div>
        </div>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {creatives.map((cr) => {
            const fatigued = cr.frequency >= 3.0 && cr.ctr < 0.85;
            return (
              <div
                key={cr.id}
                className="glass-panel hover-card flex flex-col justify-between rounded-2xl border border-border-subtle p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {cr.thumbnailUrl ? (
                        <img
                          src={cr.thumbnailUrl}
                          alt={cr.adName}
                          className="h-12 w-12 rounded-xl object-cover border border-border-subtle"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border-subtle bg-bg-primary/80 text-brand-primary dark:text-brand-highlight">
                          {cr.video3sPlays > 0 ? (
                            <Film className="h-5 w-5" />
                          ) : (
                            <ImageIcon className="h-5 w-5" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold">{cr.adName}</h3>
                        <p className="truncate text-[11px] text-text-muted">{cr.campaignName}</p>
                      </div>
                    </div>

                    {fatigued && (
                      <span className="shrink-0 rounded-full bg-brand-highlight/20 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-brand-highlight">
                        Fatigue
                      </span>
                    )}
                  </div>

                  {(cr.title || cr.body) && (
                    <div className="mt-3 rounded-xl border border-border-subtle/70 bg-bg-primary/50 p-2.5 text-xs">
                      {cr.title && <p className="font-semibold">{cr.title}</p>}
                      {cr.body && (
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-text-muted">{cr.body}</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] uppercase text-text-muted">Spend</span>
                      <p className="font-semibold tabular-nums">{fmtCurrency(cr.spend, currency)}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-text-muted">Results</span>
                      <p className="font-semibold tabular-nums">{cr.results}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-text-muted">CPL</span>
                      <p className="font-semibold tabular-nums">
                        {cr.results > 0 ? fmtCurrency(cr.costPerResult, currency) : "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-text-muted">CTR</span>
                      <p className="font-semibold tabular-nums">{cr.ctr}%</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-text-muted">Freq.</span>
                      <p className="font-semibold tabular-nums">{cr.frequency.toFixed(2)}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-text-muted">ROAS</span>
                      <p className="font-semibold tabular-nums">{cr.roas.toFixed(2)}x</p>
                    </div>
                  </div>

                  {(cr.hookRate > 0 || cr.holdRate > 0) && (
                    <div className="space-y-1.5 border-t border-border-subtle/60 pt-2.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="text-text-muted">Video Hook Rate (3s)</span>
                        <span className="font-semibold tabular-nums">{cr.hookRate}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/70">
                        <div
                          className="h-full rounded-full bg-brand-primary"
                          style={{ width: `${Math.min(100, cr.hookRate)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-text-muted">Hold Rate (ThruPlay)</span>
                        <span className="font-semibold tabular-nums">{cr.holdRate}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/70">
                        <div
                          className="h-full rounded-full bg-status-live"
                          style={{ width: `${Math.min(100, cr.holdRate)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </AuroraBackground>
  );
}
