"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Menu,
  Mic,
  Moon,
  RefreshCw,
  Send,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import type { MetaAdsSnapshot } from "@/lib/metaAds";
import { DATE_PRESETS } from "@/lib/dateRange";
import { useSavedMetaFilters } from "@/hooks/useSavedFilters";
import { useValueFlash } from "@/hooks/useValueFlash";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { NavTabs } from "@/components/NavTabs";
import { DateRangePicker } from "@/components/DateRangePicker";
import { StatInfoButton } from "@/components/StatInfoButton";
import { MetaTrendChart } from "@/components/MetaTrendChart";
import { MetaAdAlertsCard } from "@/components/MetaAdAlertsCard";
import { MetaExecutiveBriefCard } from "@/components/MetaExecutiveBriefCard";
import { CrossChannelAttributionCard } from "@/components/CrossChannelAttributionCard";
import { MetaDateRangesLiveTable } from "@/components/MetaDateRangesLiveTable";
import { MetaSnapshotHistoryCard } from "@/components/MetaSnapshotHistoryCard";
import { SchoolAdmissionsTrackerCard } from "@/components/SchoolAdmissionsTrackerCard";
import { WorldHeatMap } from "@/components/WorldHeatmap";

interface MetaAccountOption {
  id: string;
  name: string;
  accountId: string;
  currency: string;
  configured: boolean;
}

const QUICK_AD_COMMANDS = [
  "How much did we spend on Meta Ads?",
  "Which campaign has the lowest cost per result?",
  "Compare Facebook vs Instagram performance",
  "Which ad creative has the best CTR?",
  "Are there any ad fatigue or budget alerts?",
  "What is our ROAS across campaigns?",
];

function fmtCurrency(amount: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: amount >= 100 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

function calcDeltaPct(current: number, previous?: number): number | null {
  if (previous === undefined) return null;
  if (previous > 0) return Math.round(((current - previous) / previous) * 100);
  return current > 0 ? 100 : 0;
}

export default function MetaAdsDashboardPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accounts, setAccounts] = useState<MetaAccountOption[]>([]);
  const [snapshot, setSnapshot] = useState<MetaAdsSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const [queryText, setQueryText] = useState("");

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

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.contains("dark");
    const next = !isDark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("hunarho-theme", next ? "dark" : "light");
  };

  const fetchSnapshot = useCallback(
    async (accountId = selectedAccount) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ account: accountId, preset: datePreset });
        if (datePreset === "custom" && customStart && customEnd) {
          params.set("startDate", customStart);
          params.set("endDate", customEnd);
        }
        const res = await fetch(`/api/meta-ads?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as MetaAdsSnapshot & {
            accounts?: MetaAccountOption[];
          };
          setSnapshot(data);
          if (data.accounts) setAccounts(data.accounts);
          setLastUpdated(
            new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          );
          setRefreshTick((t) => t + 1);
        }
      } catch (err) {
        console.error("Failed to load Meta Ads snapshot:", err);
      } finally {
        setLoading(false);
      }
    },
    [selectedAccount, datePreset, customStart, customEnd]
  );

  useEffect(() => {
    if (!filtersReady) return;
    const initTimer = window.setTimeout(() => {
      void fetchSnapshot(selectedAccount);
    }, 0);
    const interval = window.setInterval(() => {
      void fetchSnapshot(selectedAccount);
    }, 60_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [filtersReady, selectedAccount, fetchSnapshot]);

  const spendFlash = useValueFlash(snapshot?.spend);
  const impressionsFlash = useValueFlash(snapshot?.impressions);
  const clicksFlash = useValueFlash(snapshot?.clicks);
  const resultsFlash = useValueFlash(snapshot?.results);

  const currency = snapshot?.currency ?? "INR";
  const rangeLabel =
    DATE_PRESETS.find((p) => p.value === datePreset)?.label ?? "Last 7 days";

  const spendDelta = snapshot ? calcDeltaPct(snapshot.spend, snapshot.prevSpend) : null;
  const impressionsDelta = snapshot
    ? calcDeltaPct(snapshot.impressions, snapshot.prevImpressions)
    : null;
  const clicksDelta = snapshot ? calcDeltaPct(snapshot.clicks, snapshot.prevClicks) : null;
  const resultsDelta = snapshot ? calcDeltaPct(snapshot.results, snapshot.prevResults) : null;

  const handleAskMeta = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryText.trim();
    if (!trimmed) return;
    router.push(
      `/chat?source=combined&q=${encodeURIComponent(trimmed)}&account=${encodeURIComponent(
        selectedAccount
      )}&preset=${encodeURIComponent(datePreset)}`
    );
  };

  return (
    <AuroraBackground className="overflow-x-hidden">
      <header className="sticky top-0 z-30 w-full border-b border-border-subtle bg-gradient-to-r from-[#cdd4fb]/35 via-white/85 to-[#ffc53a]/15 backdrop-blur-xl dark:from-transparent dark:via-transparent dark:to-transparent dark:bg-bg-surface/75">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-3 sm:px-6">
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
            <NavTabs active="ads" />
          </div>

          <div className="no-print flex shrink-0 items-center gap-1.5">
            <Link
              href={`/live?source=combined&account=${encodeURIComponent(selectedAccount)}&preset=${encodeURIComponent(datePreset)}`}
              className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-primary/60 px-3 text-xs font-medium text-text-primary hover:border-brand-primary/60 transition"
            >
              <Mic className="h-3.5 w-3.5 text-status-live" />
              <span>Live Voice AI</span>
            </Link>

            <button
              type="button"
              onClick={() => void fetchSnapshot(selectedAccount)}
              title={lastUpdated ? `Refresh Meta Ads (Updated ${lastUpdated})` : "Refresh Meta Ads"}
              className="hidden h-8 w-8 items-center justify-center rounded-lg text-text-muted transition hover:bg-bg-primary/80 hover:text-text-primary cursor-pointer sm:inline-flex"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  loading ? "animate-spin text-brand-primary dark:text-brand-highlight" : ""
                }`}
              />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title="Toggle light/dark mode"
              aria-label="Toggle color theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition hover:bg-bg-primary/80 hover:text-text-primary cursor-pointer"
            >
              <Sun className="hidden h-4 w-4 text-brand-highlight dark:block" />
              <Moon className="h-4 w-4 dark:hidden" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-primary transition hover:bg-bg-primary/80 cursor-pointer md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="no-print border-t border-border-subtle/70 bg-bg-surface/95 px-3 py-2.5 backdrop-blur-xl md:hidden">
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-1 text-xs font-medium">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-text-primary hover:bg-bg-primary/80"
              >
                <span className="inline-flex items-center gap-2.5">
                  <LayoutDashboard className="h-4 w-4 text-text-muted" />
                  Overview (GA4)
                </span>
                <span>→</span>
              </Link>
              <Link
                href="/manager"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-text-primary hover:bg-bg-primary/80"
              >
                <span className="inline-flex items-center gap-2.5">
                  <TrendingUp className="h-4 w-4 text-text-muted" />
                  Insights &amp; Summary
                </span>
                <span>→</span>
              </Link>
              <Link
                href="/analytics"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-text-primary hover:bg-bg-primary/80"
              >
                <span className="inline-flex items-center gap-2.5">
                  <BarChart3 className="h-4 w-4 text-text-muted" />
                  Detailed Analytics
                </span>
                <span>→</span>
              </Link>
              <Link
                href="/ads"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg bg-brand-primary/12 px-3 py-2.5 font-semibold text-brand-primary dark:bg-brand-primary/25 dark:text-white"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Megaphone className="h-4 w-4" />
                  Meta Ads Manager
                </span>
                <span className="text-[10px]">Current</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 mx-auto w-full min-w-0 max-w-6xl space-y-5 px-3 py-5 sm:space-y-6 sm:px-6 sm:py-8">
        {/* Status + Quick Drilldown Links */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <span
              className={`h-2 w-2 rounded-full ${
                snapshot?.isDemo ? "bg-brand-highlight" : "bg-status-live animate-pulse"
              }`}
            />
            <span className="font-semibold text-text-primary">
              {snapshot?.accountName ?? "Meta Ads Manager"}
            </span>
            <span>•</span>
            <span>{snapshot?.isDemo ? "Demo Preview" : "Meta Marketing API Live"}</span>
            {lastUpdated && (
              <>
                <span>•</span>
                <span>Updated {lastUpdated}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/ads/school"
              className="hover-pill inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              School Owner View
            </Link>
            <Link
              href="/ads/campaigns"
              className="hover-pill inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-bg-surface/80 px-3 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-primary transition"
            >
              Campaigns &amp; Ad Sets
              <ArrowUpRight className="h-3.5 w-3.5 text-text-muted" />
            </Link>
            <Link
              href="/ads/creatives"
              className="hover-pill inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-bg-surface/80 px-3 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-primary transition"
            >
              Creative Gallery
              <ArrowUpRight className="h-3.5 w-3.5 text-text-muted" />
            </Link>
          </div>
        </div>

        {/* Demo Configuration Notice */}
        {snapshot?.isDemo && (
          <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-highlight/40 bg-brand-highlight/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 dark:text-brand-highlight" />
              <span>
                Showing <strong>Demo Preview</strong> data. Add{" "}
                <code className="rounded bg-bg-primary/80 px-1.5 py-0.5 font-mono text-[11px]">
                  META_ACCESS_TOKEN
                </code>{" "}
                and{" "}
                <code className="rounded bg-bg-primary/80 px-1.5 py-0.5 font-mono text-[11px]">
                  META_AD_ACCOUNT_ID
                </code>{" "}
                in <code className="font-mono text-[11px]">.env.local</code> for live Meta Ads data.
              </span>
            </div>
          </div>
        )}

        {/* Meta Ads AI Ask Bar */}
        <section className="glass-panel rounded-2xl border border-brand-primary/20 bg-gradient-to-br from-[#cdd4fb]/35 via-white/85 to-[#ffc53a]/15 dark:border-border-subtle dark:from-transparent dark:via-transparent dark:to-transparent p-4 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary text-white shadow-sm">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h1 className="text-base font-semibold sm:text-lg">Meta Ads AI Command Center</h1>
                <p className="text-xs text-text-muted">
                  Ask about spend, CPL, ROAS, Facebook vs Instagram, or ad fatigue
                </p>
              </div>
            </div>

            <Link
              href={`/live?source=combined&account=${encodeURIComponent(selectedAccount)}&preset=${encodeURIComponent(datePreset)}`}
              className="hover-pill inline-flex items-center gap-2 self-start rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-semibold text-white shadow-sm sm:self-auto"
            >
              <Mic className="h-3.5 w-3.5" />
              Start Live Voice
            </Link>
          </div>

          <form onSubmit={handleAskMeta} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder='Ask e.g. "Which Meta campaign has the lowest cost per lead?"'
              className="min-w-0 flex-1 rounded-xl border border-border-subtle bg-bg-primary px-4 py-2.5 text-sm outline-none focus:border-brand-primary transition"
            />
            <button
              type="submit"
              disabled={!queryText.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Ask Ads AI
            </button>
          </form>

          <div className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto pb-1">
            {QUICK_AD_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() =>
                  router.push(
                    `/chat?source=combined&q=${encodeURIComponent(cmd)}&account=${encodeURIComponent(
                      selectedAccount
                    )}&preset=${encodeURIComponent(datePreset)}`
                  )
                }
                className="shrink-0 rounded-full border border-border-subtle bg-bg-primary px-3 py-1 text-[11px] text-text-muted hover:border-brand-primary hover:text-text-primary transition cursor-pointer"
              >
                {cmd}
              </button>
            ))}
          </div>
        </section>

        {/* Ad Account Filter Tabs */}
        {accounts.length > 0 && (
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {accounts.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedAccount("all")}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  selectedAccount === "all"
                    ? "border-brand-primary bg-brand-primary text-white shadow-sm"
                    : "border-border-subtle bg-bg-surface/70 text-text-muted hover:border-brand-primary hover:text-text-primary"
                }`}
              >
                All Ad Accounts ({accounts.length})
              </button>
            )}
            {accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => setSelectedAccount(acc.id)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  selectedAccount === acc.id
                    ? "border-brand-primary bg-brand-primary text-white shadow-sm"
                    : "border-border-subtle bg-bg-surface/70 text-text-muted hover:border-brand-primary hover:text-text-primary"
                }`}
              >
                {acc.name}
              </button>
            ))}
          </div>
        )}

        {/* Date Range Filter */}
        <DateRangePicker
          value={datePreset}
          onChange={setDatePreset}
          customStart={customStart}
          customEnd={customEnd}
          onCustomStartChange={setCustomStart}
          onCustomEndChange={setCustomEnd}
        />

        {/* Bento KPI Grid */}
        <section className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-5">
          <div
            className={`glass-panel hover-card rounded-2xl border border-brand-primary/30 border-t-2 border-t-brand-primary p-4 sm:p-5 ${
              spendFlash ? "ring-2 ring-brand-highlight/60" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Amount Spent
              </span>
              <StatInfoButton
                title="Amount Spent"
                description="Total Meta ad spend across all active and completed campaigns in the selected window."
                formula="SUM(campaign.spend)"
                comparison="Compared against equal preceding period"
              />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {snapshot ? fmtCurrency(snapshot.spend, currency) : "—"}
            </p>
            {spendDelta !== null && (
              <p
                className={`mt-1.5 text-[11px] font-semibold tabular-nums ${
                  spendDelta >= 0 ? "text-brand-primary dark:text-brand-highlight" : "text-status-live"
                }`}
              >
                {spendDelta >= 0 ? "▲" : "▼"} {Math.abs(spendDelta)}% vs prior
              </p>
            )}
          </div>

          <div
            className={`glass-panel hover-card rounded-2xl border border-border-subtle p-4 sm:p-5 ${
              impressionsFlash ? "ring-2 ring-brand-highlight/60" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Impressions
              </span>
              <StatInfoButton
                title="Impressions & Frequency"
                description="Total ad views served. Frequency shows average impressions per unique user reached."
                formula="Frequency = Impressions ÷ Reach"
              />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {snapshot ? snapshot.impressions.toLocaleString() : "—"}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-text-muted">
              <span>Freq {snapshot ? snapshot.frequency.toFixed(2) : "—"}</span>
              {impressionsDelta !== null && (
                <span className="font-semibold text-status-live tabular-nums">
                  {impressionsDelta >= 0 ? "▲" : "▼"} {Math.abs(impressionsDelta)}%
                </span>
              )}
            </div>
          </div>

          <div
            className={`glass-panel hover-card rounded-2xl border border-border-subtle p-4 sm:p-5 ${
              clicksFlash ? "ring-2 ring-brand-highlight/60" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Clicks &amp; CTR
              </span>
              <StatInfoButton
                title="Clicks & CTR"
                description="Total clicks and Click-Through Rate, plus CPC (cost per click)."
                formula="CTR = Clicks ÷ Impressions × 100 | CPC = Spend ÷ Clicks"
              />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {snapshot ? snapshot.clicks.toLocaleString() : "—"}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-text-muted">
              <span>
                {snapshot ? `${snapshot.ctr}% CTR • ${fmtCurrency(snapshot.cpc, currency)} CPC` : "—"}
              </span>
              {clicksDelta !== null && (
                <span
                  className={`font-semibold tabular-nums ${
                    clicksDelta >= 0 ? "text-status-live" : "text-red-500"
                  }`}
                >
                  {clicksDelta >= 0 ? "▲" : "▼"} {Math.abs(clicksDelta)}%
                </span>
              )}
            </div>
          </div>

          <div
            className={`glass-panel hover-card rounded-2xl border border-status-live/30 p-4 sm:p-5 ${
              resultsFlash ? "ring-2 ring-status-live/60" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Results &amp; CPL
              </span>
              <StatInfoButton
                title="Results & Cost per Result"
                description="Primary conversions (Leads + Purchases, or Landing Page Views if no conversion pixel) and average cost per result."
                formula="Cost per Result = Spend ÷ Results"
              />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {snapshot ? snapshot.results.toLocaleString() : "—"}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-text-muted">
              <span>{snapshot ? `${fmtCurrency(snapshot.costPerResult, currency)} / result` : "—"}</span>
              {resultsDelta !== null && (
                <span
                  className={`font-semibold tabular-nums ${
                    resultsDelta >= 0 ? "text-status-live" : "text-red-500"
                  }`}
                >
                  {resultsDelta >= 0 ? "▲" : "▼"} {Math.abs(resultsDelta)}%
                </span>
              )}
            </div>
          </div>

          <div className="glass-panel hover-card col-span-2 rounded-2xl border border-border-subtle p-4 sm:p-5 lg:col-span-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                ROAS &amp; Value
              </span>
              <StatInfoButton
                title="Return on Ad Spend"
                description="Purchase conversion value divided by ad spend."
                formula="ROAS = Purchase Value ÷ Amount Spent"
              />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {snapshot ? `${snapshot.roas.toFixed(2)}x` : "—"}
            </p>
            <p className="mt-1.5 text-[11px] text-text-muted">
              {snapshot
                ? `Value: ${fmtCurrency(snapshot.purchaseValue, currency)} • CPM ${fmtCurrency(snapshot.cpm, currency)}`
                : "—"}
            </p>
          </div>
        </section>

        {/* Executive Brief + Alerts */}
        <MetaExecutiveBriefCard
          snapshot={snapshot}
          selectedAccount={selectedAccount}
          datePreset={datePreset}
          rangeLabel={rangeLabel}
          customStart={customStart}
          customEnd={customEnd}
        />

        {snapshot && (
          <MetaAdAlertsCard
            alerts={snapshot.alerts}
            spend={snapshot.spend}
            monthlyBudget={snapshot.monthlyBudget}
            budgetPacing={snapshot.budgetPacing}
            currency={currency}
          />
        )}

        {/* Trend Chart */}
        <MetaTrendChart
          data={snapshot?.dailyTrend ?? []}
          totalSpend={snapshot?.spend ?? 0}
          totalClicks={snapshot?.clicks ?? 0}
          totalResults={snapshot?.results ?? 0}
          currency={currency}
          rangeLabel={rangeLabel}
        />

        {/* Cross-Channel GA4 <-> Meta Attribution */}
        <CrossChannelAttributionCard
          selectedAccount={selectedAccount}
          datePreset={datePreset}
          customStart={customStart}
          customEnd={customEnd}
        />

        {/* School Admissions Funnel & Fee ROI Tracker */}
        <SchoolAdmissionsTrackerCard
          snapshot={snapshot}
          selectedAccount={selectedAccount}
          datePreset={datePreset}
          rangeLabel={rangeLabel}
        />

        {/* Platform & Placement Breakdown */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="glass-panel hover-card rounded-2xl border border-border-subtle p-5">
            <h3 className="text-sm font-semibold">Platform Split</h3>
            <p className="text-[11px] text-text-muted">
              Facebook vs Instagram vs Audience Network
            </p>
            <div className="mt-4 space-y-3">
              {(snapshot?.platforms ?? []).map((p) => {
                const share =
                  snapshot && snapshot.spend > 0
                    ? Math.round((p.spend / snapshot.spend) * 100)
                    : 0;
                return (
                  <div key={p.platform} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{p.platform}</span>
                      <span className="tabular-nums text-text-muted">
                        {fmtCurrency(p.spend, currency)} ({share}%) • {p.results} results • {p.ctr}% CTR
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-border-subtle/70">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-primary to-[#7c7af2]"
                        style={{ width: `${Math.max(share, 3)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-panel hover-card rounded-2xl border border-border-subtle p-5">
            <h3 className="text-sm font-semibold">Top Placements</h3>
            <p className="text-[11px] text-text-muted">Reels, Stories &amp; Feed efficiency</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle text-[10px] uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="pb-2">Placement</th>
                    <th className="pb-2 text-right">Spend</th>
                    <th className="pb-2 text-right">CTR</th>
                    <th className="pb-2 text-right">Results</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/60">
                  {(snapshot?.placements ?? []).slice(0, 6).map((pl) => (
                    <tr key={pl.placement}>
                      <td className="py-2 font-medium">{pl.placement}</td>
                      <td className="py-2 text-right tabular-nums">
                        {fmtCurrency(pl.spend, currency)}
                      </td>
                      <td className="py-2 text-right tabular-nums">{pl.ctr}%</td>
                      <td className="py-2 text-right font-semibold tabular-nums">
                        {pl.results}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Top Campaigns Preview */}
        <section className="glass-panel hover-card rounded-2xl border border-border-subtle p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Top Campaigns</h3>
              <p className="text-[11px] text-text-muted">Ranked by ad spend</p>
            </div>
            <Link
              href="/ads/campaigns"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary dark:text-brand-highlight hover:underline"
            >
              View all campaigns
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-subtle text-[10px] uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="pb-2 pr-3">Campaign</th>
                  <th className="pb-2 pr-3">Status</th>
                  <th className="pb-2 text-right">Spend</th>
                  <th className="pb-2 text-right">CTR</th>
                  <th className="pb-2 text-right">Results</th>
                  <th className="pb-2 text-right">CPL</th>
                  <th className="pb-2 text-right">ROAS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/60">
                {(snapshot?.campaigns ?? []).slice(0, 5).map((c) => (
                  <tr key={c.id} className="hover:bg-bg-primary/40">
                    <td className="py-2.5 pr-3 font-medium">{c.name}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          c.effectiveStatus === "ACTIVE"
                            ? "bg-status-live/15 text-status-live"
                            : "bg-border-subtle text-text-muted"
                        }`}
                      >
                        {c.effectiveStatus}
                      </span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      {fmtCurrency(c.spend, currency)}
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{c.ctr}%</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">{c.results}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      {c.results > 0 ? fmtCurrency(c.costPerResult, currency) : "—"}
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{c.roas.toFixed(2)}x</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Geo Map + Demographics */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="glass-panel hover-card rounded-2xl border border-border-subtle p-5">
            <h3 className="text-sm font-semibold">Geographic Ad Spend</h3>
            <p className="mb-3 text-[11px] text-text-muted">
              Spend concentration by country
            </p>
            <WorldHeatMap
              countries={(snapshot?.topCountries ?? []).map((c) => ({
                country: c.country,
                activeUsers: Math.round(c.spend),
              }))}
            />
          </div>

          <div className="glass-panel hover-card rounded-2xl border border-border-subtle p-5">
            <h3 className="text-sm font-semibold">Audience Demographics</h3>
            <p className="text-[11px] text-text-muted">Top age &amp; gender segments</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle text-[10px] uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="pb-2">Age</th>
                    <th className="pb-2">Gender</th>
                    <th className="pb-2 text-right">Spend</th>
                    <th className="pb-2 text-right">Clicks</th>
                    <th className="pb-2 text-right">Results</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/60">
                  {(snapshot?.demographics ?? []).slice(0, 8).map((d, idx) => (
                    <tr key={`${d.age}-${d.gender}-${idx}`}>
                      <td className="py-2 font-medium">{d.age}</td>
                      <td className="py-2 capitalize text-text-muted">{d.gender}</td>
                      <td className="py-2 text-right tabular-nums">
                        {fmtCurrency(d.spend, currency)}
                      </td>
                      <td className="py-2 text-right tabular-nums">
                        {d.clicks.toLocaleString()}
                      </td>
                      <td className="py-2 text-right font-semibold tabular-nums">
                        {d.results}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Meta Ads Date Ranges Live Table & 30-Min Snapshot History */}
        <MetaDateRangesLiveTable
          selectedAccount={selectedAccount}
          activePreset={datePreset}
          customStart={customStart}
          customEnd={customEnd}
          refreshTick={refreshTick}
          onSelectPreset={setDatePreset}
        />

        <MetaSnapshotHistoryCard
          selectedAccount={selectedAccount}
          activePreset={datePreset}
        />
      </main>
    </AuroraBackground>
  );
}
