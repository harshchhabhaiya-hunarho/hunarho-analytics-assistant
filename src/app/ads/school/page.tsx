"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  GraduationCap,
  MapPin,
  Mic,
  Printer,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import type { MetaAdsSnapshot } from "@/lib/metaAds";
import { DATE_PRESETS } from "@/lib/dateRange";
import { useSavedMetaFilters } from "@/hooks/useSavedFilters";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { DateRangePicker } from "@/components/DateRangePicker";
import { GlassSelect } from "@/components/GlassSelect";
import { SchoolAdmissionsTrackerCard } from "@/components/SchoolAdmissionsTrackerCard";
import { MetaAdAlertsCard } from "@/components/MetaAdAlertsCard";
import { MetaTrendChart } from "@/components/MetaTrendChart";

const SCHOOL_AI_QUESTIONS = [
  "How much did we spend on admissions ads?",
  "Which campaign gives the cheapest student inquiries?",
  "Compare Facebook vs Instagram parent inquiries",
  "Are parents seeing our ads too often?",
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

export default function SchoolOwnerAdsPage() {
  const router = useRouter();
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
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");
  const [question, setQuestion] = useState("");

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
        setLastUpdated(
          new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        );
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

  const currency = snapshot?.currency ?? "INR";
  const rangeLabel =
    DATE_PRESETS.find((p) => p.value === datePreset)?.label ?? "Last 7 days";

  const handlePrintPdf = () => {
    const prevTitle = document.title;
    document.title = `School_Admissions_Ads_Report_${rangeLabel.replace(/[^a-zA-Z0-9]+/g, "_")}`;
    window.print();
    document.title = prevTitle;
  };

  const askSchoolQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;
    router.push(
      `/chat?source=combined&q=${encodeURIComponent(trimmed)}&account=${encodeURIComponent(
        selectedAccount
      )}&preset=${encodeURIComponent(datePreset)}`
    );
  };

  return (
    <AuroraBackground className="overflow-x-hidden">
      <header className="no-print sticky top-0 z-30 w-full border-b border-border-subtle bg-bg-surface/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/ads"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/70 px-3 py-1.5 text-xs font-semibold hover:border-brand-primary transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Ads Manager
            </Link>
            <div className="flex min-w-0 items-center gap-2">
              <GraduationCap className="h-4.5 w-4.5 shrink-0 text-brand-primary dark:text-brand-highlight" />
              <h1 className="truncate text-sm font-semibold sm:text-base">
                School Owner Admissions &amp; Ads Tracker
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {accounts.length > 0 && (
              <GlassSelect
                value={selectedAccount}
                onChange={setSelectedAccount}
                ariaLabel="Select Ad Account"
                options={[
                  ...(accounts.length > 1 ? [{ value: "all", label: "All School Accounts" }] : []),
                  ...accounts.map((a) => ({ value: a.id, label: a.name })),
                ]}
              />
            )}

            <button
              type="button"
              onClick={handlePrintPdf}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/70 px-3 py-1.5 text-xs font-semibold hover:border-brand-primary cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print PDF
            </button>

            <Link
              href={`/live?source=combined&account=${encodeURIComponent(selectedAccount)}&preset=${encodeURIComponent(datePreset)}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
            >
              <Mic className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Voice</span>
            </Link>

            <button
              type="button"
              onClick={() => void loadData()}
              title={lastUpdated ? `Updated ${lastUpdated}` : "Refresh"}
              className="rounded-xl border border-border-subtle bg-bg-primary/70 p-2 text-text-muted hover:text-text-primary cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl space-y-5 px-3 py-6 sm:px-6">
        <div className="hidden print:block border-b border-border-subtle pb-3">
          <h1 className="text-xl font-bold">School Admissions &amp; Meta Ads Report</h1>
          <p className="text-xs text-text-muted">
            {snapshot?.accountName ?? "School Ads"} • {rangeLabel}
          </p>
        </div>

        <div className="no-print">
          <DateRangePicker
            value={datePreset}
            onChange={setDatePreset}
            customStart={customStart}
            customEnd={customEnd}
            onCustomStartChange={setCustomStart}
            onCustomEndChange={setCustomEnd}
          />
        </div>

        {/* Plain-English School KPI Row */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="glass-panel rounded-2xl border border-brand-primary/30 p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Ad Budget Spent
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums sm:text-3xl">
              {snapshot ? fmtCurrency(snapshot.spend, currency) : "—"}
            </p>
            <p className="mt-1 text-[11px] text-text-muted">{rangeLabel}</p>
          </div>

          <div className="glass-panel rounded-2xl border border-border-subtle p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Parents Reached
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums sm:text-3xl">
              {snapshot ? snapshot.reach.toLocaleString() : "—"}
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              {snapshot ? `${snapshot.impressions.toLocaleString()} total views` : "—"}
            </p>
          </div>

          <div className="glass-panel rounded-2xl border border-border-subtle p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Parent Clicks
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums sm:text-3xl">
              {snapshot ? snapshot.linkClicks.toLocaleString() : "—"}
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              {snapshot ? `${snapshot.linkCtr}% click rate` : "—"}
            </p>
          </div>

          <div className="glass-panel rounded-2xl border border-status-live/35 p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-status-live">
              Student Inquiries
            </span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums sm:text-3xl">
              {snapshot ? snapshot.results.toLocaleString() : "—"}
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              {snapshot && snapshot.results > 0
                ? `${fmtCurrency(snapshot.costPerResult, currency)} per inquiry`
                : "—"}
            </p>
          </div>
        </section>

        {/* 5-Stage School Admissions Funnel & Offline Visits/Admissions Logger */}
        <SchoolAdmissionsTrackerCard
          snapshot={snapshot}
          selectedAccount={selectedAccount}
          datePreset={datePreset}
          rangeLabel={rangeLabel}
        />

        {/* Ask School Ads Assistant */}
        <section className="no-print glass-panel rounded-2xl border border-border-subtle p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-brand-primary dark:text-brand-highlight" />
            Ask About Your School Ads
          </div>
          <form onSubmit={askSchoolQuestion} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder='e.g. "How much did each student inquiry cost this week?"'
              className="min-w-0 flex-1 rounded-xl border border-border-subtle bg-bg-primary px-3.5 py-2 text-sm outline-none focus:border-brand-primary"
            />
            <button
              type="submit"
              disabled={!question.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Ask
            </button>
          </form>
          <div className="no-scrollbar mt-2.5 flex items-center gap-2 overflow-x-auto pb-1">
            {SCHOOL_AI_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() =>
                  router.push(
                    `/chat?source=combined&q=${encodeURIComponent(q)}&account=${encodeURIComponent(
                      selectedAccount
                    )}&preset=${encodeURIComponent(datePreset)}`
                  )
                }
                className="shrink-0 rounded-full border border-border-subtle bg-bg-primary px-3 py-1 text-[11px] text-text-muted hover:border-brand-primary hover:text-text-primary cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </section>

        {/* Alerts & Budget Pace */}
        {snapshot && (
          <MetaAdAlertsCard
            alerts={snapshot.alerts}
            spend={snapshot.spend}
            monthlyBudget={snapshot.monthlyBudget}
            budgetPacing={snapshot.budgetPacing}
            currency={currency}
          />
        )}

        {/* Daily Spend vs Student Inquiries Trend */}
        <MetaTrendChart
          data={snapshot?.dailyTrend ?? []}
          totalSpend={snapshot?.spend ?? 0}
          totalClicks={snapshot?.clicks ?? 0}
          totalResults={snapshot?.results ?? 0}
          currency={currency}
          rangeLabel={rangeLabel}
        />

        {/* School Campaigns + Local Catchment Split */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="glass-panel rounded-2xl border border-border-subtle p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold">Admissions Campaigns Breakdown</h3>
            <p className="text-[11px] text-text-muted">
              Which school campaigns bring parent inquiries cheapest
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle text-[10px] uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="pb-2 pr-3">Campaign</th>
                    <th className="pb-2 text-right">Budget Spent</th>
                    <th className="pb-2 text-right">Parents Reached</th>
                    <th className="pb-2 text-right">Inquiries</th>
                    <th className="pb-2 text-right">Cost / Inquiry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/60">
                  {(snapshot?.campaigns ?? []).map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-medium">{c.name}</td>
                      <td className="py-2.5 text-right tabular-nums">
                        {fmtCurrency(c.spend, currency)}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {c.reach.toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">
                        {c.results}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {c.results > 0 ? fmtCurrency(c.costPerResult, currency) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-panel rounded-2xl border border-border-subtle p-5">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-status-live" />
              <h3 className="text-sm font-semibold">Catchment Regions &amp; Apps</h3>
            </div>
            <p className="mt-0.5 text-[11px] text-text-muted">
              Where parents see your school ads
            </p>
            <div className="mt-4 space-y-2.5 text-xs">
              {(snapshot?.platforms ?? []).map((p) => (
                <div
                  key={p.platform}
                  className="flex items-center justify-between rounded-xl border border-border-subtle/70 bg-bg-primary/50 px-3 py-2"
                >
                  <span className="font-semibold">{p.platform}</span>
                  <span className="tabular-nums text-text-muted">
                    {p.results} inquiries • {fmtCurrency(p.spend, currency)}
                  </span>
                </div>
              ))}
              {(snapshot?.topCountries ?? []).slice(0, 3).map((c) => (
                <div
                  key={c.country}
                  className="flex items-center justify-between px-1 text-[11px] text-text-muted"
                >
                  <span>{c.country}</span>
                  <span className="tabular-nums">
                    {c.results} inquiries ({fmtCurrency(c.spend, currency)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </AuroraBackground>
  );
}
