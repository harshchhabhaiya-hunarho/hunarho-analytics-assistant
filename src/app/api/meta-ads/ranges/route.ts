import { NextRequest, NextResponse } from "next/server";
import { fetchMetaAdsSnapshot } from "@/lib/metaAds";
import { getAvailableMetaAccounts } from "@/lib/metaAccounts";
import { listMetaDateRangeRows, upsertMetaDateRangeRows } from "@/lib/mongodb";
import {
  DATE_PRESETS,
  type DatePreset,
  formatResolvedDateRange,
  resolveIsoDateRange,
} from "@/lib/dateRange";

export interface MetaDateRangeRow {
  preset: DatePreset;
  label: string;
  rangeLabel: string;
  since: string;
  until: string;
  currency: string;
  spend: number;
  prevSpend: number;
  spendChangePct: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  results: number;
  prevResults: number;
  costPerResult: number;
  roas: number;
}

const SUMMARY_PRESETS: DatePreset[] = [
  "today",
  "yesterday",
  "this_week",
  "last_7_days",
  "last_28_days",
  "this_month",
  "last_month",
];

export async function GET(req: NextRequest) {
  const accountId = req.nextUrl.searchParams.get("account") ?? undefined;
  const customStart = req.nextUrl.searchParams.get("startDate");
  const customEnd = req.nextUrl.searchParams.get("endDate");
  const accounts = getAvailableMetaAccounts();
  const accountKey =
    accountId === "all" ? "all" : (accounts.find((a) => a.id === accountId)?.id ?? accounts[0]?.id ?? "hunarho-meta");

  try {
    const presets = customStart && customEnd ? [...SUMMARY_PRESETS, "custom" as DatePreset] : SUMMARY_PRESETS;
    const snapshots = await Promise.all(
      presets.map(async (preset) => {
        const range = resolveIsoDateRange(preset, customStart, customEnd);
        const snap = await fetchMetaAdsSnapshot(accountKey, range);
        return { preset, range, snap };
      })
    );

    const rows: MetaDateRangeRow[] = snapshots.map(({ preset, range, snap }) => {
      const label = DATE_PRESETS.find((p) => p.value === preset)?.label ?? preset;
      const prevSpend = snap.prevSpend ?? 0;
      const spendChangePct =
        prevSpend > 0
          ? Math.round(((snap.spend - prevSpend) / prevSpend) * 100)
          : snap.spend > 0
            ? 100
            : 0;

      return {
        preset,
        label,
        rangeLabel: formatResolvedDateRange({ startDate: range.since, endDate: range.until }),
        since: range.since,
        until: range.until,
        currency: snap.currency,
        spend: snap.spend,
        prevSpend,
        spendChangePct,
        impressions: snap.impressions,
        clicks: snap.clicks,
        ctr: snap.ctr,
        cpc: snap.cpc,
        results: snap.results,
        prevResults: snap.prevResults ?? 0,
        costPerResult: snap.costPerResult,
        roas: snap.roas,
      };
    });

    const isDemo = snapshots.every((s) => s.snap.isDemo);
    const savedToDb = !isDemo ? await upsertMetaDateRangeRows(accountKey, rows) : false;

    return NextResponse.json(
      { rows, isDemo, savedToDb, updatedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/meta-ads/ranges error:", error);
    const cached = await listMetaDateRangeRows(accountKey);
    if (cached.length > 0) {
      return NextResponse.json(
        {
          rows: cached,
          fromCache: true,
          savedToDb: true,
          updatedAt: cached[0]?.updatedAt ?? new Date().toISOString(),
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(
      { error: "Failed to fetch Meta Ads date range comparison" },
      { status: 500 }
    );
  }
}
