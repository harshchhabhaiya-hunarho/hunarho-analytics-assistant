import { NextRequest, NextResponse } from "next/server";
import { getOAuthClient } from "@/lib/ga4";
import { listDateRangeRows, upsertDateRangeRows } from "@/lib/mongodb";
import { getConfiguredSites, getSiteById } from "@/lib/sites";
import {
  DATE_PRESETS,
  type DatePreset,
  formatResolvedDateRange,
  getPreviousDateRange,
  resolveDateRange,
} from "@/lib/dateRange";

export interface DateRangeRow {
  preset: DatePreset;
  label: string;
  rangeLabel: string;
  startDate: string;
  endDate: string;
  activeUsers: number;
  visitors: number;
  prevVisitors: number;
  visitorsChangePct: number;
  pageViews: number;
  prevPageViews: number;
  pagesPerVisitor: number;
  sessions: number;
  engagedSessions: number;
  engagementRate: number;
}

interface RawBucket {
  visitors: number;
  pageViews: number;
  sessions: number;
  engagedSessions: number;
}

function emptyBucket(): RawBucket {
  return { visitors: 0, pageViews: 0, sessions: 0, engagedSessions: 0 };
}

export async function GET(req: NextRequest) {
  const siteId = req.nextUrl.searchParams.get("site") ?? undefined;
  const customStart = req.nextUrl.searchParams.get("startDate");
  const customEnd = req.nextUrl.searchParams.get("endDate");

  const sites = getConfiguredSites();
  const targetSites =
    siteId === "all"
      ? sites
      : (() => {
          const s = getSiteById(siteId);
          return s ? [s] : [];
        })();
  const siteKey = siteId === "all" ? "all" : (targetSites[0]?.id ?? siteId ?? "avgc-hunarho");

  try {
    const client = getOAuthClient();

    const presetsToQuery = DATE_PRESETS.filter(
      (p) => p.value !== "custom" || Boolean(customStart && customEnd)
    );

    if (!client || targetSites.length === 0) {
      return NextResponse.json({
        rows: [],
        updatedAt: new Date().toISOString(),
      });
    }

    // Build [current, previous] GA4 date range pairs for every preset (plus custom if active)
    const rangeSpecs = presetsToQuery.flatMap((p) => {
      const curr = resolveDateRange(p.value, customStart, customEnd);
      const prev = getPreviousDateRange(curr);
      return [
        { key: `${p.value}__curr`, dateRange: curr },
        { key: `${p.value}__prev`, dateRange: prev },
      ];
    });

    // GA4 supports up to 4 dateRanges per runReport request
    const batches: Array<typeof rangeSpecs> = [];
    for (let i = 0; i < rangeSpecs.length; i += 4) {
      batches.push(rangeSpecs.slice(i, i + 4));
    }

    let totalRealtimeActive = 0;
    const aggregated = new Map<string, RawBucket>();
    for (const spec of rangeSpecs) {
      aggregated.set(spec.key, emptyBucket());
    }

    await Promise.all(
      targetSites.map(async (site) => {
        const property = `properties/${site.propertyId}`;
        const [rtRes, ...batchResults] = await Promise.all([
          client.runRealtimeReport({
            property,
            metrics: [{ name: "activeUsers" }],
          }),
          ...batches.map((batch) =>
            client.runReport({
              property,
              dateRanges: batch.map((b) => b.dateRange),
              metrics: [
                { name: "activeUsers" },
                { name: "screenPageViews" },
                { name: "sessions" },
                { name: "engagedSessions" },
              ],
            })
          ),
        ]);

        totalRealtimeActive += Number(
          rtRes[0]?.rows?.[0]?.metricValues?.[0]?.value ?? 0
        );

        batchResults.forEach((res, batchIdx) => {
          const batch = batches[batchIdx];
          for (const row of res[0]?.rows ?? []) {
            const dimVal = row.dimensionValues?.[0]?.value;
            const matchIdx = dimVal ? Number(dimVal.replace("date_range_", "")) : 0;
            const target = batch[matchIdx] ?? batch[0];
            if (!target) continue;

            const bucket = aggregated.get(target.key)!;
            bucket.visitors += Number(row.metricValues?.[0]?.value ?? 0);
            bucket.pageViews += Number(row.metricValues?.[1]?.value ?? 0);
            bucket.sessions += Number(row.metricValues?.[2]?.value ?? 0);
            bucket.engagedSessions += Number(row.metricValues?.[3]?.value ?? 0);
          }
        });
      })
    );

    const rows: DateRangeRow[] = presetsToQuery.map((p) => {
      const currRange = resolveDateRange(p.value, customStart, customEnd);
      const curr = aggregated.get(`${p.value}__curr`) ?? emptyBucket();
      const prev = aggregated.get(`${p.value}__prev`) ?? emptyBucket();

      const visitorsChangePct =
        prev.visitors > 0
          ? Math.round(((curr.visitors - prev.visitors) / prev.visitors) * 100)
          : curr.visitors > 0
            ? 100
            : 0;

      const pagesPerVisitor =
        curr.visitors > 0 ? Number((curr.pageViews / curr.visitors).toFixed(1)) : 0;

      const engagementRate =
        curr.sessions > 0 ? curr.engagedSessions / curr.sessions : 0;

      return {
        preset: p.value,
        label: p.label,
        rangeLabel: formatResolvedDateRange(currRange),
        startDate: currRange.startDate,
        endDate: currRange.endDate,
        activeUsers: totalRealtimeActive,
        visitors: curr.visitors,
        prevVisitors: prev.visitors,
        visitorsChangePct,
        pageViews: curr.pageViews,
        prevPageViews: prev.pageViews,
        pagesPerVisitor,
        sessions: curr.sessions,
        engagedSessions: curr.engagedSessions,
        engagementRate,
      };
    });

    const savedToDb = await upsertDateRangeRows(siteKey, rows);

    return NextResponse.json({
      rows,
      savedToDb,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("GET /api/analytics/ranges error:", error);
    const cached = await listDateRangeRows(siteKey);
    if (cached.length > 0) {
      const orderMap = new Map(DATE_PRESETS.map((p, idx) => [p.value, idx]));
      const ordered = [...cached].sort(
        (a, b) =>
          (orderMap.get(a.preset as DatePreset) ?? 99) -
          (orderMap.get(b.preset as DatePreset) ?? 99)
      );
      return NextResponse.json({
        rows: ordered,
        savedToDb: true,
        fromCache: true,
        updatedAt: ordered[0]?.updatedAt ?? new Date().toISOString(),
      });
    }
    return NextResponse.json(
      { error: "Failed to fetch date range comparison" },
      { status: 500 }
    );
  }
}
