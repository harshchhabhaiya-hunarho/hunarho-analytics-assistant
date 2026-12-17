"use client";

import { useCallback, useEffect, useState } from "react";
import { Database, Plus, Trash2 } from "lucide-react";

interface MetaHistoryRecord {
  _id?: string;
  accountId: string;
  accountName: string;
  currency: string;
  isDemo?: boolean;
  spend: number;
  impressions: number;
  clicks: number;
  results: number;
  roas: number;
  recordedAt?: string;
}

function fmtCurrency(amount: number, currency = "INR"): string {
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

export function MetaSnapshotHistoryCard({
  selectedAccount,
  activePreset,
}: {
  selectedAccount: string;
  activePreset: string;
}) {
  const [records, setRecords] = useState<MetaHistoryRecord[]>([]);
  const [recording, setRecording] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: "12" });
      if (selectedAccount && selectedAccount !== "all") {
        params.set("account", selectedAccount);
      }
      const res = await fetch(`/api/meta-ads/history?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { records?: MetaHistoryRecord[] };
        setRecords(data.records ?? []);
      }
    } catch {
      // Ignore network errors
    }
  }, [selectedAccount]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadHistory();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadHistory]);

  const recordNow = async () => {
    setRecording(true);
    try {
      const params = new URLSearchParams({
        account: selectedAccount,
        preset: activePreset,
      });
      await fetch(`/api/meta-ads/history?${params.toString()}`, { method: "POST" });
      await loadHistory();
    } finally {
      setRecording(false);
    }
  };

  const deleteRecord = async (id?: string) => {
    if (!id) return;
    await fetch(`/api/meta-ads/history?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadHistory();
  };

  return (
    <section className="glass-panel hover-card rounded-2xl border border-border-subtle p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-brand-primary dark:text-brand-highlight" />
          <div>
            <h3 className="text-sm font-semibold">30-Minute Intraday Snapshot History</h3>
            <p className="text-[11px] text-text-muted">
              Tracks ad spend velocity &amp; conversions in MongoDB (meta_ads_snapshots)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void recordNow()}
          disabled={recording}
          className="no-print hover-pill inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          {recording ? "Saving..." : "Record Snapshot"}
        </button>
      </div>

      {records.length === 0 ? (
        <p className="mt-4 text-xs text-text-muted">
          No intraday Meta Ads snapshots saved yet. Live accounts auto-record every 30 minutes, or click &ldquo;Record Snapshot&rdquo; to save one manually.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-subtle text-[10px] uppercase tracking-wider text-text-muted">
              <tr>
                <th className="pb-2 pr-3">Recorded</th>
                <th className="pb-2 pr-3">Account</th>
                <th className="pb-2 text-right">Spend</th>
                <th className="pb-2 text-right">Impressions</th>
                <th className="pb-2 text-right">Clicks</th>
                <th className="pb-2 text-right">Results</th>
                <th className="pb-2 text-right">ROAS</th>
                <th className="pb-2 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/60">
              {records.map((rec) => (
                <tr key={rec._id ?? `${rec.accountId}-${rec.recordedAt}`}>
                  <td className="py-2 pr-3 text-text-muted">
                    {rec.recordedAt ? new Date(rec.recordedAt).toLocaleString() : "—"}
                  </td>
                  <td className="py-2 pr-3 font-medium">
                    {rec.accountName}
                    {rec.isDemo && (
                      <span className="ml-1.5 rounded bg-brand-highlight/20 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800 dark:text-brand-highlight">
                        Demo
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {fmtCurrency(rec.spend, rec.currency)}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {rec.impressions.toLocaleString()}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {rec.clicks.toLocaleString()}
                  </td>
                  <td className="py-2 text-right font-semibold tabular-nums">{rec.results}</td>
                  <td className="py-2 text-right tabular-nums">{rec.roas.toFixed(2)}x</td>
                  <td className="py-2 text-right">
                    {rec._id && (
                      <button
                        type="button"
                        onClick={() => void deleteRecord(rec._id)}
                        title="Delete snapshot"
                        className="rounded-lg p-1 text-text-muted hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
