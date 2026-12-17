"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Download,
  GraduationCap,
  Plus,
  School,
  Trash2,
  Users,
} from "lucide-react";
import type { MetaAdsSnapshot } from "@/lib/metaAds";
import { downloadCsv } from "@/lib/exportCsv";
import { StatInfoButton } from "@/components/StatInfoButton";

export interface SchoolAdmissionEntry {
  _id?: string;
  accountId: string;
  preset: string;
  programName: string;
  admissionGoal: number;
  campusVisits: number;
  enrolledStudents: number;
  avgAnnualFee: number;
  notes?: string;
  updatedAt?: string;
}

interface SchoolAdmissionsTrackerCardProps {
  snapshot: MetaAdsSnapshot | null;
  selectedAccount: string;
  datePreset: string;
  rangeLabel: string;
}

const DEFAULT_PROGRAMS = [
  "All School Programs",
  "Pre-Primary / Nursery",
  "Primary (Grades 1–5)",
  "Middle & High (Grades 6–12)",
  "Career / Coaching Batch",
];

const LOCAL_STORAGE_KEY = "hunarho-school-admissions";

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

export function SchoolAdmissionsTrackerCard({
  snapshot,
  selectedAccount,
  datePreset,
  rangeLabel,
}: SchoolAdmissionsTrackerCardProps) {
  const [records, setRecords] = useState<SchoolAdmissionEntry[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [programName, setProgramName] = useState("All School Programs");
  const [admissionGoal, setAdmissionGoal] = useState("25");
  const [campusVisits, setCampusVisits] = useState("18");
  const [enrolledStudents, setEnrolledStudents] = useState("7");
  const [avgAnnualFee, setAvgAnnualFee] = useState("45000");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  const storageScope = `${selectedAccount}::${datePreset}`;

  const loadRecords = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        account: selectedAccount,
        preset: datePreset,
      });
      const res = await fetch(`/api/meta-ads/school-tracker?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { records?: SchoolAdmissionEntry[] };
        if (data.records && data.records.length > 0) {
          setRecords(data.records);
          return;
        }
      }
    } catch {
      // Fallback to localStorage below
    }

    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, SchoolAdmissionEntry[]>;
        if (Array.isArray(parsed[storageScope])) {
          setRecords(parsed[storageScope]);
          return;
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
    setRecords([]);
  }, [selectedAccount, datePreset, storageScope]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadRecords();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadRecords]);

  const totals = useMemo(() => {
    if (records.length === 0) {
      // Sensible illustrative starter metrics when demo preview is active
      const inquiries = snapshot?.results ?? 0;
      const demoVisits = snapshot?.isDemo ? Math.max(1, Math.round(inquiries * 0.34)) : 0;
      const demoEnrolled = snapshot?.isDemo ? Math.max(1, Math.round(demoVisits * 0.38)) : 0;
      const demoFee = 45000;
      return {
        goal: snapshot?.isDemo ? Math.max(demoEnrolled + 5, 25) : 0,
        visits: demoVisits,
        enrolled: demoEnrolled,
        feeValue: demoEnrolled * demoFee,
        isEstimatedDemo: Boolean(snapshot?.isDemo),
      };
    }

    return records.reduce(
      (acc, r) => ({
        goal: acc.goal + r.admissionGoal,
        visits: acc.visits + r.campusVisits,
        enrolled: acc.enrolled + r.enrolledStudents,
        feeValue: acc.feeValue + r.enrolledStudents * r.avgAnnualFee,
        isEstimatedDemo: false,
      }),
      { goal: 0, visits: 0, enrolled: 0, feeValue: 0, isEstimatedDemo: false }
    );
  }, [records, snapshot]);

  const currency = snapshot?.currency ?? "INR";
  const spend = snapshot?.spend ?? 0;
  const reach = snapshot?.reach ?? 0;
  const linkClicks = snapshot?.linkClicks ?? 0;
  const inquiries = snapshot?.results ?? 0;

  const costPerInquiry = inquiries > 0 ? spend / inquiries : 0;
  const costPerVisit = totals.visits > 0 ? spend / totals.visits : 0;
  const costPerAdmission = totals.enrolled > 0 ? spend / totals.enrolled : 0;
  const admissionRoi = spend > 0 && totals.feeValue > 0 ? totals.feeValue / spend : 0;
  const goalPct =
    totals.goal > 0 ? Math.min(100, Math.round((totals.enrolled / totals.goal) * 100)) : 0;

  const inquiryToVisitPct =
    inquiries > 0 && totals.visits > 0
      ? Number(((totals.visits / inquiries) * 100).toFixed(1))
      : 0;
  const visitToAdmissionPct =
    totals.visits > 0 && totals.enrolled > 0
      ? Number(((totals.enrolled / totals.visits) * 100).toFixed(1))
      : 0;

  const saveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice("");
    const entry: SchoolAdmissionEntry = {
      accountId: selectedAccount,
      preset: datePreset,
      programName: programName.trim() || "All School Programs",
      admissionGoal: Math.max(0, Math.round(Number(admissionGoal) || 0)),
      campusVisits: Math.max(0, Math.round(Number(campusVisits) || 0)),
      enrolledStudents: Math.max(0, Math.round(Number(enrolledStudents) || 0)),
      avgAnnualFee: Math.max(0, Number(avgAnnualFee) || 0),
      notes: notes.trim() || undefined,
    };

    try {
      const res = await fetch("/api/meta-ads/school-tracker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      });
      const data = (await res.json()) as { record?: SchoolAdmissionEntry; localOnly?: boolean };
      if (data.record) {
        await loadRecords();
        setSavedNotice("Saved to MongoDB");
      } else {
        // Persist cleanly in localStorage if MongoDB URI is absent
        const nextList = [
          ...records.filter((r) => r.programName !== entry.programName),
          { ...entry, updatedAt: new Date().toISOString() },
        ];
        setRecords(nextList);
        try {
          const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
          const map = raw ? (JSON.parse(raw) as Record<string, SchoolAdmissionEntry[]>) : {};
          map[storageScope] = nextList;
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(map));
        } catch {
          // Ignore storage error
        }
        setSavedNotice("Saved locally");
      }
      setShowForm(false);
    } finally {
      setSaving(false);
      window.setTimeout(() => setSavedNotice(""), 2500);
    }
  };

  const handleDelete = async (rec: SchoolAdmissionEntry) => {
    if (rec._id) {
      await fetch(`/api/meta-ads/school-tracker?id=${encodeURIComponent(rec._id)}`, {
        method: "DELETE",
      });
      await loadRecords();
    } else {
      const nextList = records.filter((r) => r.programName !== rec.programName);
      setRecords(nextList);
      try {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        const map = raw ? (JSON.parse(raw) as Record<string, SchoolAdmissionEntry[]>) : {};
        map[storageScope] = nextList;
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(map));
      } catch {
        // Ignore
      }
    }
  };

  const handleExport = () => {
    downloadCsv(
      `school-admissions-ads-${datePreset}.csv`,
      [
        "Program / Grade",
        "Ad Spend",
        "Student Inquiries",
        "Campus Visits",
        "Confirmed Admissions",
        "Admission Goal",
        "Cost per Inquiry",
        "Cost per Visit",
        "Cost per Admission",
        "Avg Annual Fee",
        "Total Fee Revenue",
        "Notes",
      ],
      (records.length > 0
        ? records
        : [
            {
              accountId: selectedAccount,
              preset: datePreset,
              programName: "Overall School Summary",
              admissionGoal: totals.goal,
              campusVisits: totals.visits,
              enrolledStudents: totals.enrolled,
              avgAnnualFee: 45000,
            },
          ]
      ).map((r) => [
        r.programName,
        spend,
        inquiries,
        r.campusVisits,
        r.enrolledStudents,
        r.admissionGoal,
        costPerInquiry.toFixed(2),
        r.campusVisits > 0 ? (spend / r.campusVisits).toFixed(2) : "0",
        r.enrolledStudents > 0 ? (spend / r.enrolledStudents).toFixed(2) : "0",
        r.avgAnnualFee,
        r.enrolledStudents * r.avgAnnualFee,
        r.notes ?? "",
      ])
    );
  };

  return (
    <section className="glass-panel hover-card rounded-2xl border border-brand-primary/25 border-t-2 border-t-brand-primary bg-gradient-to-br from-[#cdd4fb]/[0.22] via-transparent to-[#ffc53a]/[0.08] dark:border-t-brand-primary/30 dark:from-transparent dark:to-transparent p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-primary text-white shadow-sm">
            <GraduationCap className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold sm:text-base">
                School Admissions Funnel &amp; Fee ROI Tracker
              </h3>
              <StatInfoButton
                title="School Admissions Funnel"
                description="Combines live Meta Ads Inquiries with your school's logged Campus Visits, Confirmed Admissions, and Annual Tuition Fees."
                formula="Cost/Admission = Ad Spend ÷ Enrolled | Fee ROI = (Enrolled × Avg Fee) ÷ Ad Spend"
              />
            </div>
            <p className="text-[11px] text-text-muted">
              {rangeLabel} •{" "}
              {totals.isEstimatedDemo
                ? "Sample estimates shown — click Log Visits & Admissions to enter real school numbers"
                : `${records.length} program log${records.length === 1 ? "" : "s"} tracked`}
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-status-live/15 px-2.5 py-1 text-[11px] font-semibold text-status-live">
              <Check className="h-3 w-3" />
              {savedNotice}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="hover-pill inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {showForm ? "Close Form" : "Log Visits & Admissions"}
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="hover-pill inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/80 px-2.5 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-primary cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Inline School Entry Form */}
      {showForm && (
        <form
          onSubmit={saveEntry}
          className="no-print mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-border-subtle bg-bg-primary/70 p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              School Program / Grade
            </label>
            <select
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-xs outline-none focus:border-brand-primary"
            >
              {DEFAULT_PROGRAMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              Campus Visits / Demos
            </label>
            <input
              type="number"
              min="0"
              value={campusVisits}
              onChange={(e) => setCampusVisits(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-xs outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              Confirmed Admissions
            </label>
            <input
              type="number"
              min="0"
              value={enrolledStudents}
              onChange={(e) => setEnrolledStudents(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-xs outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              Avg Annual Fee ({currency})
            </label>
            <input
              type="number"
              min="0"
              value={avgAnnualFee}
              onChange={(e) => setAvgAnnualFee(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-xs outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              Admission Target (Seats)
            </label>
            <input
              type="number"
              min="0"
              value={admissionGoal}
              onChange={(e) => setAdmissionGoal(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-xs outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              Counselor / Principal Note
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Saturday open-house walk-ins"
              className="mt-1 w-full rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-xs outline-none focus:border-brand-primary"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-status-live px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Admissions Data"}
            </button>
          </div>
        </form>
      )}

      {/* 5-Stage School Funnel */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-border-subtle bg-bg-primary/65 p-3">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            1. Parents Reached
          </span>
          <p className="mt-1 text-xl font-semibold tabular-nums">{reach.toLocaleString()}</p>
          <span className="text-[10px] text-text-muted">Local audience</span>
        </div>

        <div className="rounded-xl border border-border-subtle bg-bg-primary/65 p-3">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            2. Parent Clicks
          </span>
          <p className="mt-1 text-xl font-semibold tabular-nums">{linkClicks.toLocaleString()}</p>
          <span className="text-[10px] text-text-muted">
            {snapshot ? `${snapshot.linkCtr}% click rate` : "—"}
          </span>
        </div>

        <div className="rounded-xl border border-border-subtle bg-bg-primary/65 p-3">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            3. Student Inquiries
          </span>
          <p className="mt-1 text-xl font-semibold tabular-nums">{inquiries.toLocaleString()}</p>
          <span className="text-[10px] font-medium text-brand-primary dark:text-brand-highlight">
            {inquiries > 0 ? `${fmtCurrency(costPerInquiry, currency)} / inquiry` : "—"}
          </span>
        </div>

        <div className="rounded-xl border border-border-subtle bg-bg-primary/65 p-3">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            4. Campus Visits
          </span>
          <p className="mt-1 text-xl font-semibold tabular-nums">
            {totals.visits.toLocaleString()}
          </p>
          <span className="text-[10px] text-text-muted">
            {inquiryToVisitPct > 0 ? `${inquiryToVisitPct}% of inquiries` : "Log visits"}
          </span>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-xl border border-status-live/35 bg-status-live/10 p-3">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-status-live">
            5. Admissions
          </span>
          <p className="mt-1 text-xl font-semibold tabular-nums text-status-live">
            {totals.enrolled.toLocaleString()}
          </p>
          <span className="text-[10px] text-text-muted">
            {visitToAdmissionPct > 0 ? `${visitToAdmissionPct}% visit-to-join` : "Confirmed"}
          </span>
        </div>
      </div>

      {/* School Unit Economics + Goal Bar */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-border-subtle bg-bg-primary/50 px-3.5 py-2.5 text-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Cost / Campus Visit
          </span>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">
            {totals.visits > 0 ? fmtCurrency(costPerVisit, currency) : "—"}
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-bg-primary/50 px-3.5 py-2.5 text-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Cost / Admission (CPA)
          </span>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">
            {totals.enrolled > 0 ? fmtCurrency(costPerAdmission, currency) : "—"}
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-bg-primary/50 px-3.5 py-2.5 text-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Fee Value &amp; ROI
          </span>
          <p className="mt-0.5 text-lg font-semibold tabular-nums text-status-live">
            {totals.feeValue > 0
              ? `${fmtCurrency(totals.feeValue, currency)} (${admissionRoi.toFixed(1)}x)`
              : "—"}
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-bg-primary/50 px-3.5 py-2.5 text-xs">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            <span>Seat Target Progress</span>
            <span className="tabular-nums text-text-primary">
              {totals.enrolled} / {totals.goal || "—"} ({goalPct}%)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border-subtle/70">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-primary to-status-live transition-all"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Plain-English Owner Takeaway */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-border-subtle/80 bg-bg-primary/60 px-3.5 py-2.5 text-xs leading-relaxed">
        <School className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary dark:text-brand-highlight" />
        <p>
          <strong>School Owner Summary:</strong> You spent{" "}
          <strong>{fmtCurrency(spend, currency)}</strong> on ads during{" "}
          <strong>{rangeLabel}</strong>, reaching{" "}
          <strong>{reach.toLocaleString()}</strong> parents and generating{" "}
          <strong>{inquiries.toLocaleString()}</strong> student inquiries (
          {inquiries > 0 ? `${fmtCurrency(costPerInquiry, currency)} per inquiry` : "no inquiries yet"}
          ). With <strong>{totals.visits}</strong> campus visits and{" "}
          <strong>{totals.enrolled}</strong> confirmed admissions, your projected tuition fee return is{" "}
          <strong>{fmtCurrency(totals.feeValue, currency)}</strong>
          {admissionRoi > 0 ? ` (${admissionRoi.toFixed(1)}x ad ROI)` : ""}.
        </p>
      </div>

      {/* Saved Program Breakdown Table */}
      {records.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded-xl border border-border-subtle/70">
          <table className="w-full text-left text-xs">
            <thead className="bg-bg-primary/70 text-[10px] uppercase tracking-wider text-text-muted">
              <tr>
                <th className="px-3 py-2">Program / Grade</th>
                <th className="px-3 py-2 text-right">Visits</th>
                <th className="px-3 py-2 text-right">Admitted</th>
                <th className="px-3 py-2 text-right">Goal</th>
                <th className="px-3 py-2 text-right">Avg Fee</th>
                <th className="px-3 py-2 text-right">Total Fee</th>
                <th className="px-3 py-2">Notes</th>
                <th className="px-3 py-2 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/60">
              {records.map((rec) => (
                <tr key={rec._id ?? rec.programName} className="hover:bg-bg-primary/40">
                  <td className="px-3 py-2 font-semibold inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-brand-primary dark:text-brand-highlight" />
                    {rec.programName}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{rec.campusVisits}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-status-live">
                    {rec.enrolledStudents}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{rec.admissionGoal}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {fmtCurrency(rec.avgAnnualFee, currency)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {fmtCurrency(rec.enrolledStudents * rec.avgAnnualFee, currency)}
                  </td>
                  <td className="px-3 py-2 text-text-muted">{rec.notes ?? "—"}</td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => void handleDelete(rec)}
                      title="Delete program record"
                      className="no-print rounded-lg p-1 text-text-muted hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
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
