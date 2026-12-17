"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, RefreshCw } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/ga4";
import type { MetaAdsSnapshot } from "@/lib/metaAds";
import { DATE_PRESETS } from "@/lib/dateRange";
import { useSavedFilters } from "@/hooks/useSavedFilters";
import { useValueFlash } from "@/hooks/useValueFlash";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { DateRangePicker } from "@/components/DateRangePicker";
import { GlassSelect } from "@/components/GlassSelect";
import { ExecutiveBriefCard } from "@/components/ExecutiveBriefCard";
import { MetaExecutiveBriefCard } from "@/components/MetaExecutiveBriefCard";
import { CrossChannelAttributionCard } from "@/components/CrossChannelAttributionCard";
import { MetaDateRangesLiveTable } from "@/components/MetaDateRangesLiveTable";
import { SchoolAdmissionsTrackerCard } from "@/components/SchoolAdmissionsTrackerCard";
import { AudienceQualityCard } from "@/components/AudienceQualityCard";
import { KeyEventsFunnelCard } from "@/components/KeyEventsFunnelCard";
import { PeakHoursHeatmap } from "@/components/PeakHoursHeatmap";
import { DateRangesLiveTable } from "@/components/DateRangesLiveTable";
import { NavTabs } from "@/components/NavTabs";
import { StatInfoButton } from "@/components/StatInfoButton";

interface SiteOption {
  id: string;
  name: string;
}

function calcPctChange(current: number, previous?: number): number | undefined {
  if (previous === undefined) return undefined;
  if (previous > 0) return Math.round(((current - previous) / previous) * 100);
  return current > 0 ? 100 : 0;
}

export default function ManagerExecutivePage() {
  const {
    selectedSite,
    setSelectedSite,
    datePreset,
    setDatePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    filtersReady,
  } = useSavedFilters();

  const [sites, setSites] = useState<SiteOption[]>([]);
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [metaSnapshot, setMetaSnapshot] = useState<MetaAdsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const loadSnapshot = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams({ site: selectedSite, preset: datePreset });
        if (datePreset === "custom" && customStart && customEnd) {
          params.set("startDate", customStart);
          params.set("endDate", customEnd);
        }
        const [res, metaRes] = await Promise.all([
          fetch(`/api/analytics?${params.toString()}`, { cache: "no-store" }),
          fetch(`/api/meta-ads?account=all&${params.toString()}`, { cache: "no-store" }),
        ]);
        if (metaRes.ok) {
          setMetaSnapshot((await metaRes.json()) as MetaAdsSnapshot);
        }
        if (res.ok) {
          const data = (await res.json()) as AnalyticsSnapshot & { sites?: SiteOption[] };
          if (data.sites) setSites(data.sites);
          setSnapshot(data);
          const now = new Date();
          setLastUpdated(
            `${now.toLocaleDateString()} at ${now.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}`
          );
          setRefreshTick((t) => t + 1);
        }
      } catch (err) {
        console.error("Failed to load manager report:", err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedSite, datePreset, customStart, customEnd]
  );

  useEffect(() => {
    if (!filtersReady) return;
    void loadSnapshot();
    const timer = window.setInterval(() => {
      void loadSnapshot(true);
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [filtersReady, loadSnapshot]);

  const rangeLabel =
    DATE_PRESETS.find((p) => p.value === datePreset)?.label ?? "Last 7 days";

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

  const visitorsPct = snapshot
    ? calcPctChange(snapshot.todayVisitors, snapshot.prevVisitors)
    : undefined;
  const viewsPct = snapshot
    ? calcPctChange(snapshot.todayPageViews, snapshot.prevPageViews)
    : undefined;

  const handlePrintPdf = useCallback(() => {
    const prevTitle = document.title;
    const siteSlug = (snapshot?.siteName ?? "All Websites").replace(/[^a-zA-Z0-9]+/g, "_");
    const rangeSlug = rangeLabel.replace(/[^a-zA-Z0-9]+/g, "_");
    document.title = `Hunarho_Insights_${siteSlug}_${rangeSlug}`;
    const restore = () => {
      document.title = prevTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  }, [snapshot?.siteName, rangeLabel]);

  return (
    <AuroraBackground className="overflow-x-hidden print:overflow-visible">
      {/* Header */}
      <header className="no-print sticky top-0 z-30 w-full border-b border-border-subtle bg-gradient-to-r from-[#cdd4fb]/35 via-white/85 to-[#ffc53a]/15 backdrop-blur-xl dark:from-transparent dark:via-transparent dark:to-transparent dark:bg-bg-surface/75">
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

            <NavTabs active="manager" />
          </div>

          <div className="no-print flex shrink-0 items-center gap-1.5">
            {sites.length > 0 && (
              <GlassSelect
                value={selectedSite}
                onChange={setSelectedSite}
                ariaLabel="Select website"
                options={[
                  { value: "all", label: "All Websites" },
                  ...sites.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            )}

            <div className="hidden sm:block">
              <DateRangePicker
                value={datePreset}
                onChange={setDatePreset}
                customStart={customStart}
                customEnd={customEnd}
                onCustomStartChange={setCustomStart}
                onCustomEndChange={setCustomEnd}
              />
            </div>

            <button
              type="button"
              onClick={() => void loadSnapshot()}
              title={lastUpdated ? `Refresh report (Updated ${lastUpdated})` : "Refresh report"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition hover:bg-bg-primary/80 hover:text-text-primary cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-brand-primary dark:text-brand-highlight" : ""}`} />
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              title="Save / Print Executive PDF Report"
              className="hover-pill inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-primary px-3 text-xs font-semibold text-white hover:opacity-95 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Print PDF</span>
            </button>
          </div>
        </div>

        {/* Compact Mobile Nav + Date Picker Row */}
        <div className="no-print flex items-center justify-between gap-2 border-t border-border-subtle/50 px-3 py-1.5 md:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-text-muted hover:text-text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Overview
          </Link>
          <DateRangePicker
            value={datePreset}
            onChange={setDatePreset}
            customStart={customStart}
            customEnd={customEnd}
            onCustomStartChange={setCustomStart}
            onCustomEndChange={setCustomEnd}
          />
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl space-y-5 px-3 py-6 sm:px-6 sm:py-8 print:max-w-none print:space-y-4 print:px-0 print:py-0">
        {/* Print-Only PDF Executive Masthead */}
        <div className="hidden items-center justify-between border-b-2 border-[#36348E] pb-3 print:flex">
          <div className="flex items-center gap-3">
            <img
              src="/hunarho_small_logo.png"
              alt="Hunarho Logo"
              className="h-9 w-9 rounded-lg object-contain"
            />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#1f2333]">
                Hunarho Analytics — Insights Report
              </h1>
              <p className="text-xs text-[#55596b]">
                Property: <strong className="text-[#36348E]">{snapshot?.siteName ?? "All Websites"}</strong>
                {" • "}
                Range:{" "}
                <strong>
                  {datePreset === "custom" && customStart && customEnd
                    ? `${customStart} to ${customEnd}`
                    : rangeLabel}
                </strong>
              </p>
            </div>
          </div>
          <div className="text-right text-[11px] text-[#55596b]">
            <p className="font-semibold text-[#297757]">
              {snapshot?.isDemo ? "Demo Snapshot" : "GA4 Live Data"}
            </p>
            {lastUpdated && <p>Generated {lastUpdated}</p>}
          </div>
        </div>

        {/* Executive KPI Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 print:grid-cols-4 print:gap-3">
          <div
            className={`glass-panel hover-card relative rounded-2xl border border-status-live/35 bg-gradient-to-br from-[#297757]/[0.08] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-status-live/30 dark:from-transparent p-4 sm:p-5 ${activeUsersFlash.cardFlashClass}`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                  Active Users
                </span>
                <StatInfoButton
                  title="Active Users (Live 30m)"
                  description="Users active on the selected property in GA4's real-time 30-minute window."
                  formula="GA4 runRealtimeReport(activeUsers)"
                />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-status-live/15 px-2 py-0.5 text-[10px] font-semibold text-status-live">
                <span className="h-1.5 w-1.5 rounded-full bg-status-live animate-pulse" />
                Live 30m
              </span>
            </div>
            <p
              className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${activeUsersFlash.textFlashClass}`}
            >
              {snapshot?.activeUsers !== undefined ? snapshot.activeUsers.toLocaleString() : "—"}
            </p>
          </div>

          <div
            className={`glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/80 bg-gradient-to-br from-[#cdd4fb]/[0.24] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-4 sm:p-5 ${visitorsFlash.cardFlashClass}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                  Visitors ({rangeLabel})
                </span>
                <StatInfoButton
                  title="Visitors"
                  description="Unique active users recorded across the selected date range."
                  formula="GA4 activeUsers (selected range)"
                  comparison="((Current Visitors − Prev Period) ÷ Prev Period) × 100"
                  align="right-to-left"
                />
              </div>
              {visitorsPct !== undefined && (
                <span
                  className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                    visitorsPct >= 0 ? "text-status-live" : "text-red-500"
                  }`}
                >
                  {visitorsPct >= 0 ? "▲" : "▼"} {Math.abs(visitorsPct)}%
                </span>
              )}
            </div>
            <p
              className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${visitorsFlash.textFlashClass}`}
            >
              {snapshot?.todayVisitors !== undefined
                ? snapshot.todayVisitors.toLocaleString()
                : "—"}
            </p>
          </div>

          <div
            className={`glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-[#36348E]/70 bg-gradient-to-br from-[#cdd4fb]/[0.22] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-4 sm:p-5 ${pageViewsFlash.cardFlashClass}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                  Pageviews ({rangeLabel})
                </span>
                <StatInfoButton
                  title="Pageviews"
                  description="Total pages and screens viewed during the selected date range."
                  formula="GA4 screenPageViews (selected range)"
                  comparison="((Current Pageviews − Prev Period) ÷ Prev Period) × 100"
                />
              </div>
              {viewsPct !== undefined && (
                <span
                  className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                    viewsPct >= 0 ? "text-status-live" : "text-red-500"
                  }`}
                >
                  {viewsPct >= 0 ? "▲" : "▼"} {Math.abs(viewsPct)}%
                </span>
              )}
            </div>
            <p
              className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${pageViewsFlash.textFlashClass}`}
            >
              {snapshot?.todayPageViews !== undefined
                ? snapshot.todayPageViews.toLocaleString()
                : "—"}
            </p>
          </div>

          <div
            className={`glass-panel hover-card relative rounded-2xl border border-brand-primary/30 border-t-2 border-t-brand-highlight bg-gradient-to-br from-[#ffc53a]/[0.16] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-brand-primary/30 dark:from-transparent p-4 sm:p-5 ${ratioFlash.cardFlashClass}`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted sm:text-[11px]">
                  Pages / Visitor
                </span>
                <StatInfoButton
                  title="Pages per Visitor"
                  description="Average pages viewed per unique visitor during the selected period."
                  formula="screenPageViews ÷ activeUsers"
                  align="right"
                />
              </div>
              <span className="text-[10px] font-semibold text-brand-primary dark:text-brand-highlight">
                Depth
              </span>
            </div>
            <p
              className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-3xl ${ratioFlash.textFlashClass}`}
            >
              {ratioVal !== undefined && snapshot && snapshot.todayVisitors > 0
                ? ratioVal.toFixed(1)
                : "—"}
            </p>
          </div>
        </section>

        {/* Executive Manager Brief */}
        <ExecutiveBriefCard
          snapshot={snapshot}
          selectedSite={selectedSite}
          datePreset={datePreset}
          rangeLabel={rangeLabel}
          customStart={customStart}
          customEnd={customEnd}
        />

        {/* Audience Quality & Key Events Funnel */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 print:grid-cols-2 print:gap-3">
          <AudienceQualityCard snapshot={snapshot} rangeLabel={rangeLabel} />
          <KeyEventsFunnelCard snapshot={snapshot} rangeLabel={rangeLabel} />
        </section>

        {/* Peak Traffic Hours Heatmap */}
        <PeakHoursHeatmap cells={snapshot?.hourlyActivity ?? []} rangeLabel={rangeLabel} />

        {/* All Date Filters & Ranges Live Comparison Table (MongoDB synced) */}
        <DateRangesLiveTable
          selectedSite={selectedSite}
          activePreset={datePreset}
          customStart={customStart}
          customEnd={customEnd}
          refreshTick={refreshTick}
          onSelectPreset={setDatePreset}
        />

        {/* Meta Ads Executive Brief & Cross-Channel Attribution */}
        <MetaExecutiveBriefCard
          snapshot={metaSnapshot}
          selectedAccount="all"
          datePreset={datePreset}
          rangeLabel={rangeLabel}
          customStart={customStart}
          customEnd={customEnd}
        />

        <CrossChannelAttributionCard
          selectedAccount="all"
          selectedSite={selectedSite}
          datePreset={datePreset}
          customStart={customStart}
          customEnd={customEnd}
        />

        <MetaDateRangesLiveTable
          selectedAccount="all"
          activePreset={datePreset}
          customStart={customStart}
          customEnd={customEnd}
          refreshTick={refreshTick}
          onSelectPreset={setDatePreset}
        />

        <SchoolAdmissionsTrackerCard
          snapshot={metaSnapshot}
          selectedAccount="all"
          datePreset={datePreset}
          rangeLabel={rangeLabel}
        />
      </main>
    </AuroraBackground>
  );
}
