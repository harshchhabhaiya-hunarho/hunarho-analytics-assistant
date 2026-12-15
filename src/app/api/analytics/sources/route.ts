import { NextRequest, NextResponse } from "next/server";
import { expandGaDateKeys, resolveDateRange } from "@/lib/dateRange";
import { getOAuthClient, isUnset } from "@/lib/ga4";
import { getConfiguredSites, getSiteById } from "@/lib/sites";

export interface SourceDetailRow {
  source: string;
  sessions: number;
  activeUsers: number;
  newUsers: number;
  engagedSessions: number;
  engagementRate: number;
  avgEngagementSeconds: number;
  eventCount: number;
}

export interface SourceDailySeries {
  dates: string[];
  total: number[];
  topSources: Array<{
    source: string;
    values: number[];
  }>;
}

export async function GET(req: NextRequest) {
  const siteId = req.nextUrl.searchParams.get("site") ?? undefined;
  const preset = req.nextUrl.searchParams.get("preset");
  const startDate = req.nextUrl.searchParams.get("startDate");
  const endDate = req.nextUrl.searchParams.get("endDate");
  try {
    const dateRange = resolveDateRange(preset, startDate, endDate);

    const client = getOAuthClient();
    const sites = getConfiguredSites();
    const targetSites =
      siteId === "all"
        ? sites
        : (() => {
            const s = getSiteById(siteId);
            return s ? [s] : [];
          })();

    if (!client || targetSites.length === 0) {
      return NextResponse.json({
        rows: [],
        series: { dates: [], total: [], topSources: [] },
        sites: sites.map(({ id, name }) => ({ id, name })),
      });
    }

    const rowMap = new Map<string, SourceDetailRow>();
    const dailyTotalMap = new Map<string, number>();
    const dailySourceMap = new Map<string, Map<string, number>>();

    await Promise.all(
      targetSites.map(async (site) => {
        if (!site.propertyId) return;
        const property = `properties/${site.propertyId}`;

        const [tableRes, dailyRes] = await Promise.all([
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "sessionSourceMedium" }],
            metrics: [
              { name: "sessions" },
              { name: "activeUsers" },
              { name: "newUsers" },
              { name: "engagedSessions" },
              { name: "engagementRate" },
              { name: "userEngagementDuration" },
              { name: "eventCount" },
            ],
            limit: 200,
          }),
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "date" }, { name: "sessionSourceMedium" }],
            metrics: [{ name: "sessions" }],
            orderBys: [{ dimension: { dimensionName: "date" } }],
            limit: 500,
          }),
        ]);

        for (const r of tableRes[0]?.rows ?? []) {
          const raw = r.dimensionValues?.[0]?.value;
          const source = isUnset(raw) ? "Unattributed / Direct" : raw!.trim();

          const sessions = Number(r.metricValues?.[0]?.value ?? 0);
          const activeUsers = Number(r.metricValues?.[1]?.value ?? 0);
          const newUsers = Number(r.metricValues?.[2]?.value ?? 0);
          const engagedSessions = Number(r.metricValues?.[3]?.value ?? 0);
          const engagementRate = Number(r.metricValues?.[4]?.value ?? 0);
          const durationSec = Number(r.metricValues?.[5]?.value ?? 0);
          const eventCount = Number(r.metricValues?.[6]?.value ?? 0);

          const prev = rowMap.get(source);
          if (prev) {
            const totalSess = prev.sessions + sessions;
            prev.sessions = totalSess;
            prev.activeUsers += activeUsers;
            prev.newUsers += newUsers;
            prev.engagedSessions += engagedSessions;
            prev.eventCount += eventCount;
            prev.engagementRate = totalSess > 0 ? prev.engagedSessions / totalSess : 0;
            prev.avgEngagementSeconds =
              totalSess > 0
                ? Math.round(
                    (prev.avgEngagementSeconds * (totalSess - sessions) + durationSec) / totalSess
                  )
                : 0;
          } else {
            rowMap.set(source, {
              source,
              sessions,
              activeUsers,
              newUsers,
              engagedSessions,
              engagementRate,
              avgEngagementSeconds: sessions > 0 ? Math.round(durationSec / sessions) : 0,
              eventCount,
            });
          }
        }

        for (const r of dailyRes[0]?.rows ?? []) {
          const date = r.dimensionValues?.[0]?.value || "";
          const raw = r.dimensionValues?.[1]?.value;
          const source = isUnset(raw) ? "Unattributed / Direct" : raw!.trim();
          const sessions = Number(r.metricValues?.[0]?.value ?? 0);

          dailyTotalMap.set(date, (dailyTotalMap.get(date) ?? 0) + sessions);
          if (!dailySourceMap.has(source)) dailySourceMap.set(source, new Map());
          const sMap = dailySourceMap.get(source)!;
          sMap.set(date, (sMap.get(date) ?? 0) + sessions);
        }
      })
    );

    const rows = Array.from(rowMap.values()).sort((a, b) => b.sessions - a.sessions);
    const expectedDates = expandGaDateKeys(dateRange);
    const dates =
      expectedDates.length > 0 ? expectedDates : Array.from(dailyTotalMap.keys()).sort();
    const total = dates.map((d) => dailyTotalMap.get(d) ?? 0);

    const top5Names = rows.slice(0, 5).map((r) => r.source);
    const topSources = top5Names.map((source) => ({
      source,
      values: dates.map((d) => dailySourceMap.get(source)?.get(d) ?? 0),
    }));

    return NextResponse.json({
      rows,
      series: { dates, total, topSources },
      sites: sites.map(({ id, name }) => ({ id, name })),
    });
  } catch (error) {
    console.error("GET /api/analytics/sources error:", error);
    return NextResponse.json({ error: "Failed to fetch sources report" }, { status: 500 });
  }
}
