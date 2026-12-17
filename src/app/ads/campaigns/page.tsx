"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Pause, Pencil, Play, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import type { MetaAdsSnapshot, MetaCampaignMetric } from "@/lib/metaAds";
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

export default function MetaCampaignsDrilldownPage() {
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
  const [tab, setTab] = useState<"campaigns" | "adsets">("campaigns");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [managementEnabled, setManagementEnabled] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    campaign: MetaCampaignMetric;
    action: "status" | "budget";
    nextStatus?: "ACTIVE" | "PAUSED";
    budgetInput: string;
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ account: selectedAccount, preset: datePreset });
      if (datePreset === "custom" && customStart && customEnd) {
        params.set("startDate", customStart);
        params.set("endDate", customEnd);
      }
      const [res, manageRes] = await Promise.all([
        fetch(`/api/meta-ads?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/meta-ads/manage", { cache: "no-store" }),
      ]);
      if (res.ok) {
        const data = (await res.json()) as MetaAdsSnapshot & {
          accounts?: Array<{ id: string; name: string }>;
        };
        setSnapshot(data);
        if (data.accounts) setAccounts(data.accounts);
      }
      if (manageRes.ok) {
        const m = (await manageRes.json()) as { managementEnabled?: boolean };
        setManagementEnabled(Boolean(m.managementEnabled));
      }
    } finally {
      setLoading(false);
    }
  }, [selectedAccount, datePreset, customStart, customEnd]);

  const confirmCampaignAction = async () => {
    if (!pendingAction) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const res = await fetch("/api/meta-ads/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: pendingAction.campaign.id,
          action: pendingAction.action,
          status: pendingAction.nextStatus,
          dailyBudget:
            pendingAction.action === "budget"
              ? Number(pendingAction.budgetInput)
              : undefined,
        }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || data.error) {
        setActionFeedback({
          type: "err",
          text: data.error || "Action blocked or failed.",
        });
      } else {
        setActionFeedback({
          type: "ok",
          text: `Updated "${pendingAction.campaign.name}" successfully.`,
        });
        setPendingAction(null);
        await loadData();
      }
    } catch {
      setActionFeedback({ type: "err", text: "Network error updating campaign." });
    } finally {
      setActionBusy(false);
    }
  };

  useEffect(() => {
    if (!filtersReady) return;
    const t = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(t);
  }, [filtersReady, loadData]);

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (snapshot?.campaigns ?? []).filter((c) => {
      const matchText =
        !q || c.name.toLowerCase().includes(q) || c.objective.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "ALL" || c.effectiveStatus.toUpperCase() === statusFilter;
      return matchText && matchStatus;
    });
  }, [snapshot, search, statusFilter]);

  const filteredAdSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (snapshot?.adSets ?? []).filter((a) => {
      const matchText =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.campaignName.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "ALL" || a.effectiveStatus.toUpperCase() === statusFilter;
      return matchText && matchStatus;
    });
  }, [snapshot, search, statusFilter]);

  const currency = snapshot?.currency ?? "INR";

  const handleExport = () => {
    if (tab === "campaigns") {
      downloadCsv(
        `meta-campaigns-${datePreset}.csv`,
        ["Campaign", "Status", "Objective", "Spend", "Impressions", "Clicks", "CTR %", "CPC", "Results", "CPL", "ROAS"],
        filteredCampaigns.map((c) => [
          c.name,
          c.effectiveStatus,
          c.objective,
          c.spend,
          c.impressions,
          c.clicks,
          c.ctr,
          c.cpc,
          c.results,
          c.costPerResult,
          c.roas,
        ])
      );
    } else {
      downloadCsv(
        `meta-adsets-${datePreset}.csv`,
        ["Ad Set", "Campaign", "Status", "Optimization", "Spend", "Impressions", "Clicks", "CTR %", "Results", "CPL", "ROAS"],
        filteredAdSets.map((a) => [
          a.name,
          a.campaignName,
          a.effectiveStatus,
          a.optimizationGoal,
          a.spend,
          a.impressions,
          a.clicks,
          a.ctr,
          a.results,
          a.costPerResult,
          a.roas,
        ])
      );
    }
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
            <h1 className="text-sm font-semibold sm:text-base">Campaigns &amp; Ad Sets</h1>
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

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-bg-surface/80 px-3 py-1 text-[11px] font-medium text-text-muted">
            <ShieldCheck
              className={`h-3.5 w-3.5 ${
                managementEnabled ? "text-status-live" : "text-text-muted"
              }`}
            />
            {managementEnabled
              ? "Guarded Controls Enabled (ads_management)"
              : "Read-Only Mode (ads_read) — set META_ENABLE_MANAGEMENT=true to enable controls"}
          </span>

          {actionFeedback && (
            <span
              className={`rounded-xl border px-3 py-1 text-xs font-medium ${
                actionFeedback.type === "ok"
                  ? "border-status-live/30 bg-status-live/10 text-status-live"
                  : "border-red-500/30 bg-red-500/10 text-red-500"
              }`}
            >
              {actionFeedback.text}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-border-subtle bg-bg-surface/80 p-1">
            <button
              type="button"
              onClick={() => setTab("campaigns")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === "campaigns" ? "bg-brand-primary text-white" : "text-text-muted"
              }`}
            >
              Campaigns ({filteredCampaigns.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("adsets")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === "adsets" ? "bg-brand-primary text-white" : "text-text-muted"
              }`}
            >
              Ad Sets ({filteredAdSets.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or objective..."
                className="rounded-xl border border-border-subtle bg-bg-surface/80 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-brand-primary"
              />
            </div>

            <GlassSelect
              value={statusFilter}
              onChange={setStatusFilter}
              ariaLabel="Filter by delivery status"
              options={[
                { value: "ALL", label: "All Statuses" },
                { value: "ACTIVE", label: "Active" },
                { value: "PAUSED", label: "Paused" },
                { value: "LEARNING_LIMITED", label: "Learning Limited" },
              ]}
            />
          </div>
        </div>

        <section className="glass-panel overflow-hidden rounded-2xl border border-border-subtle">
          <div className="overflow-x-auto">
            {tab === "campaigns" ? (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle bg-bg-primary/60 text-[10px] uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-4 py-3">Campaign</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Objective</th>
                    <th className="px-3 py-3 text-right">Spend</th>
                    <th className="px-3 py-3 text-right">Impr.</th>
                    <th className="px-3 py-3 text-right">Freq.</th>
                    <th className="px-3 py-3 text-right">CTR</th>
                    <th className="px-3 py-3 text-right">CPC</th>
                    <th className="px-3 py-3 text-right">Results</th>
                    <th className="px-3 py-3 text-right">CPL</th>
                    <th className="px-3 py-3 text-right">ROAS</th>
                    <th className="px-4 py-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/60">
                  {filteredCampaigns.map((c) => {
                    const isActive = c.effectiveStatus === "ACTIVE";
                    return (
                      <tr key={c.id} className="hover:bg-bg-primary/40">
                        <td className="px-4 py-3 font-medium">{c.name}</td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isActive
                                ? "bg-status-live/15 text-status-live"
                                : "bg-border-subtle text-text-muted"
                            }`}
                          >
                            {c.effectiveStatus}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-text-muted">{c.objective}</td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {fmtCurrency(c.spend, currency)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {c.impressions.toLocaleString()}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{c.frequency.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{c.ctr}%</td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {fmtCurrency(c.cpc, currency)}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums">
                          {c.results}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {c.results > 0 ? fmtCurrency(c.costPerResult, currency) : "—"}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{c.roas.toFixed(2)}x</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!managementEnabled || snapshot?.isDemo}
                              onClick={() =>
                                setPendingAction({
                                  campaign: c,
                                  action: "status",
                                  nextStatus: isActive ? "PAUSED" : "ACTIVE",
                                  budgetInput: String(c.dailyBudget ?? 1000),
                                })
                              }
                              title={
                                !managementEnabled
                                  ? "Enable META_ENABLE_MANAGEMENT=true to pause/resume"
                                  : isActive
                                    ? "Pause campaign"
                                    : "Resume campaign"
                              }
                              className="rounded-lg border border-border-subtle p-1.5 text-text-muted hover:border-brand-primary hover:text-text-primary disabled:opacity-35 cursor-pointer"
                            >
                              {isActive ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={!managementEnabled || snapshot?.isDemo}
                              onClick={() =>
                                setPendingAction({
                                  campaign: c,
                                  action: "budget",
                                  budgetInput: String(c.dailyBudget ?? 1000),
                                })
                              }
                              title={
                                !managementEnabled
                                  ? "Enable META_ENABLE_MANAGEMENT=true to edit daily budget"
                                  : "Edit daily budget"
                              }
                              className="rounded-lg border border-border-subtle p-1.5 text-text-muted hover:border-brand-primary hover:text-text-primary disabled:opacity-35 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle bg-bg-primary/60 text-[10px] uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-4 py-3">Ad Set</th>
                    <th className="px-3 py-3">Campaign</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 text-right">Spend</th>
                    <th className="px-3 py-3 text-right">Freq.</th>
                    <th className="px-3 py-3 text-right">CTR</th>
                    <th className="px-3 py-3 text-right">Results</th>
                    <th className="px-3 py-3 text-right">CPL</th>
                    <th className="px-4 py-3 text-right">ROAS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/60">
                  {filteredAdSets.map((a) => (
                    <tr key={a.id} className="hover:bg-bg-primary/40">
                      <td className="px-4 py-3 font-medium">{a.name}</td>
                      <td className="px-3 py-3 text-text-muted">{a.campaignName}</td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            a.effectiveStatus === "ACTIVE"
                              ? "bg-status-live/15 text-status-live"
                              : a.effectiveStatus === "LEARNING_LIMITED"
                                ? "bg-brand-highlight/20 text-amber-800 dark:text-brand-highlight"
                                : "bg-border-subtle text-text-muted"
                          }`}
                        >
                          {a.effectiveStatus}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {fmtCurrency(a.spend, currency)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{a.frequency.toFixed(2)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{a.ctr}%</td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums">
                        {a.results}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {a.results > 0 ? fmtCurrency(a.costPerResult, currency) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{a.roas.toFixed(2)}x</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {pendingAction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="glass-panel w-full max-w-md rounded-2xl border border-border-subtle bg-bg-surface p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  {pendingAction.action === "status"
                    ? `Confirm ${pendingAction.nextStatus === "PAUSED" ? "Pause" : "Resume"} Campaign`
                    : "Update Daily Budget"}
                </h2>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="rounded-lg p-1 text-text-muted hover:text-text-primary cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-2 text-xs text-text-muted">
                Campaign: <strong className="text-text-primary">{pendingAction.campaign.name}</strong>
              </p>

              {pendingAction.action === "budget" ? (
                <div className="mt-4">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Daily Budget ({currency})
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={pendingAction.budgetInput}
                    onChange={(e) =>
                      setPendingAction((prev) =>
                        prev ? { ...prev, budgetInput: e.target.value } : null
                      )
                    }
                    className="mt-1.5 w-full rounded-xl border border-border-subtle bg-bg-primary px-3 py-2 text-sm outline-none focus:border-brand-primary"
                  />
                </div>
              ) : (
                <p className="mt-3 text-xs text-text-primary">
                  This will immediately set the live Meta campaign status to{" "}
                  <strong>{pendingAction.nextStatus}</strong>.
                </p>
              )}

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="rounded-xl border border-border-subtle px-3.5 py-2 text-xs font-semibold text-text-muted hover:text-text-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void confirmCampaignAction()}
                  className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {actionBusy ? "Updating..." : "Confirm Update"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </AuroraBackground>
  );
}
