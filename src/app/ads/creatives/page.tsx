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
  const [formatFilter, setFormatFilter] = useState<"all" | "video" | "static" | "fatigued">("all");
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
    return (snapshot?.creatives ?? []).filter((cr) => {
      const matchText =
        !q ||
        cr.adName.toLowerCase().includes(q) ||
        (cr.title ?? "").toLowerCase().includes(q) ||
        cr.campaignName.toLowerCase().includes(q);
      const isVideo = cr.video3sPlays > 0 || cr.hookRate > 0;
      const isFatigued = cr.frequency >= 3.0 && cr.ctr < 0.85;
      const matchFormat =
        formatFilter === "all"
          ? true
          : formatFilter === "video"
            ? isVideo
            : formatFilter === "static"
              ? !isVideo
              : isFatigued;
      return matchText && matchFormat;
    });
  }, [snapshot, search, formatFilter]);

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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium text-text-muted">
              Showing {creatives.length} ad creative{creatives.length === 1 ? "" : "s"} sorted by spend
            </p>
            <div className="inline-flex rounded-xl border border-border-subtle bg-bg-surface/80 p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "video", label: "Video / Reels" },
                  { id: "static", label: "Carousel / Static" },
                  { id: "fatigued", label: "Fatigued" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormatFilter(opt.id)}
                  className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                    formatFilter === opt.id
                      ? "bg-brand-primary text-white"
                      : "text-text-muted hover:text-text-primary"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search creatives..."
              className="w-full rounded-xl border border-border-subtle bg-bg-surface/80 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-brand-primary"
            />
          </div>
        </div>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {creatives.map((cr) => {
            const fatigued = cr.frequency >= 3.0 && cr.ctr < 0.85;
            const isVideo = cr.hookRate > 0 || cr.holdRate > 0 || cr.video3sPlays > 0;
            const isTop = !fatigued && cr.ctr >= 2.0;
            const ctrBenchPct = Math.min(100, Math.round((cr.ctr / 3.0) * 100));
            const linkSharePct =
              cr.clicks > 0 ? Math.min(100, Math.round((cr.linkClicks / cr.clicks) * 100)) : 0;

            return (
              <article
                key={cr.id}
                className="glass-panel hover-card flex flex-col overflow-hidden rounded-2xl border border-border-subtle p-5"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    {cr.thumbnailUrl ? (
                      <img
                        src={cr.thumbnailUrl}
                        alt={cr.adName}
                        className="h-11 w-11 shrink-0 rounded-xl border border-border-subtle object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-bg-primary/80 text-brand-primary dark:text-brand-highlight">
                        {isVideo ? (
                          <Film className="h-5 w-5" />
                        ) : (
                          <ImageIcon className="h-5 w-5" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3
                        title={cr.adName}
                        className="truncate text-sm font-semibold leading-snug text-text-primary"
                      >
                        {cr.adName}
                      </h3>
                      <p
                        title={cr.campaignName}
                        className="mt-0.5 truncate text-[11px] text-text-muted"
                      >
                        {cr.campaignName}
                      </p>
                    </div>
                  </div>

                  {fatigued ? (
                    <span className="shrink-0 rounded-full border border-brand-highlight/40 bg-brand-highlight/20 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-brand-highlight">
                      Fatigue
                    </span>
                  ) : isTop ? (
                    <span className="shrink-0 rounded-full border border-status-live/30 bg-status-live/15 px-2 py-0.5 text-[10px] font-semibold text-status-live">
                      Winner
                    </span>
                  ) : null}
                </div>

                {/* Ad Copy Preview (uniform height across row) */}
                <div className="mt-3.5 min-h-[72px] rounded-xl border border-border-subtle/70 bg-bg-primary/50 p-3 text-xs">
                  <p className="truncate font-semibold text-text-primary">
                    {cr.title || "Ad Creative Preview"}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-text-muted">
                    {cr.body || "No primary ad copy text available for this placement."}
                  </p>
                </div>

                {/* KPI Grid */}
                <div className="mt-3.5 grid grid-cols-3 gap-x-3 gap-y-2.5 rounded-xl border border-border-subtle/60 bg-bg-primary/35 p-3 text-xs">
                  <div className="min-w-0">
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Spend
                    </span>
                    <p className="mt-0.5 truncate font-semibold tabular-nums">
                      {fmtCurrency(cr.spend, currency)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Results
                    </span>
                    <p className="mt-0.5 font-semibold tabular-nums">{cr.results}</p>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      CPL
                    </span>
                    <p className="mt-0.5 truncate font-semibold tabular-nums">
                      {cr.results > 0 ? fmtCurrency(cr.costPerResult, currency) : "—"}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      CTR
                    </span>
                    <p className="mt-0.5 font-semibold tabular-nums">{cr.ctr}%</p>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      Freq.
                    </span>
                    <p
                      className={`mt-0.5 font-semibold tabular-nums ${
                        cr.frequency >= 3.0 ? "text-amber-600 dark:text-brand-highlight" : ""
                      }`}
                    >
                      {cr.frequency.toFixed(2)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-medium uppercase tracking-wider text-text-muted">
                      ROAS
                    </span>
                    <p className="mt-0.5 font-semibold tabular-nums">{cr.roas.toFixed(2)}x</p>
                  </div>
                </div>

                {/* Bottom Engagement Bars (consistent height on every card) */}
                <div className="mt-auto pt-3.5">
                  <div className="space-y-2 border-t border-border-subtle/60 pt-3 text-[11px]">
                    {isVideo ? (
                      <>
                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <span className="text-text-muted">Video Hook Rate (3s)</span>
                            <span className="font-semibold tabular-nums">{cr.hookRate}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/70">
                            <div
                              className="h-full rounded-full bg-brand-primary transition-all"
                              style={{ width: `${Math.min(100, cr.hookRate)}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <span className="text-text-muted">Hold Rate (ThruPlay)</span>
                            <span className="font-semibold tabular-nums">{cr.holdRate}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/70">
                            <div
                              className="h-full rounded-full bg-status-live transition-all"
                              style={{ width: `${Math.min(100, cr.holdRate)}%` }}
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <span className="text-text-muted">Link Click Quality</span>
                            <span className="font-semibold tabular-nums">
                              {cr.linkClicks.toLocaleString()} ({linkSharePct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/70">
                            <div
                              className="h-full rounded-full bg-brand-primary transition-all"
                              style={{ width: `${linkSharePct}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <span className="text-text-muted">
                              CTR vs 3% Goal{cr.cta ? ` • ${cr.cta.replace(/_/g, " ")}` : ""}
                            </span>
                            <span className="font-semibold tabular-nums">{cr.ctr}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/70">
                            <div
                              className={`h-full rounded-full transition-all ${
                                fatigued ? "bg-brand-highlight" : "bg-status-live"
                              }`}
                              style={{ width: `${ctrBenchPct}%` }}
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </main>
    </AuroraBackground>
  );
}
