import { NextRequest, NextResponse } from "next/server";
import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { OAuth2Client } from "google-auth-library";
import { expandGaDateKeys, resolveDateRange } from "@/lib/dateRange";
import { getConfiguredSites, getSiteById } from "@/lib/sites";

export interface PageDetailRow {
  pageTitle: string;
  pagePath: string;
  views: number;
  activeUsers: number;
  viewsPerUser: number;
  avgEngagementSeconds: number;
  eventCount: number;
}

export interface PageDailySeries {
  dates: string[];
  total: number[];
  topPages: Array<{
    page: string;
    values: number[];
  }>;
}

function getOAuthClient(): BetaAnalyticsDataClient | null {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const refreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN?.trim();
  if (!clientId || !clientSecret || !refreshToken) return null;

  const authClient = new OAuth2Client(clientId, clientSecret);
  authClient.setCredentials({ refresh_token: refreshToken });
  return new BetaAnalyticsDataClient({ authClient });
}

function isUnset(val?: string | null): boolean {
  const v = (val ?? "").trim().toLowerCase();
  return !v || v === "(not set)" || v === "(other)";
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
        series: { dates: [], total: [], topPages: [] },
        sites: sites.map(({ id, name }) => ({ id, name })),
      });
    }

    const rowMap = new Map<string, PageDetailRow>();
    const dailyTotalMap = new Map<string, number>();
    const dailyPageMap = new Map<string, Map<string, number>>();

    await Promise.all(
      targetSites.map(async (site) => {
        if (!site.propertyId) return;
        const property = `properties/${site.propertyId}`;

        const [tableRes, dailyRes] = await Promise.all([
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "pageTitle" }, { name: "pagePath" }],
            metrics: [
              { name: "screenPageViews" },
              { name: "activeUsers" },
              { name: "userEngagementDuration" },
              { name: "eventCount" },
            ],
            limit: 250,
          }),
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "date" }, { name: "pageTitle" }, { name: "pagePath" }],
            metrics: [{ name: "screenPageViews" }],
            orderBys: [{ dimension: { dimensionName: "date" } }],
            limit: 500,
          }),
        ]);

        for (const r of tableRes[0]?.rows ?? []) {
          const rawTitle = r.dimensionValues?.[0]?.value;
          const rawPath = r.dimensionValues?.[1]?.value;
          const pagePath = !isUnset(rawPath) ? rawPath!.trim() : "/";
          const pageTitle = !isUnset(rawTitle)
            ? rawTitle!.trim()
            : pagePath === "/"
            ? "Homepage (/)"
            : pagePath;

          const views = Number(r.metricValues?.[0]?.value ?? 0);
          const activeUsers = Number(r.metricValues?.[1]?.value ?? 0);
          const durationSec = Number(r.metricValues?.[2]?.value ?? 0);
          const eventCount = Number(r.metricValues?.[3]?.value ?? 0);

          const key = `${pageTitle}::${pagePath}`;
          const prev = rowMap.get(key);
          if (prev) {
            const totalUsers = prev.activeUsers + activeUsers;
            prev.views += views;
            prev.activeUsers = totalUsers;
            prev.eventCount += eventCount;
            prev.viewsPerUser = totalUsers > 0 ? Number((prev.views / totalUsers).toFixed(2)) : 0;
            prev.avgEngagementSeconds =
              totalUsers > 0
                ? Math.round(
                    (prev.avgEngagementSeconds * (totalUsers - activeUsers) + durationSec) /
                      totalUsers
                  )
                : 0;
          } else {
            rowMap.set(key, {
              pageTitle,
              pagePath,
              views,
              activeUsers,
              viewsPerUser: activeUsers > 0 ? Number((views / activeUsers).toFixed(2)) : 0,
              avgEngagementSeconds: activeUsers > 0 ? Math.round(durationSec / activeUsers) : 0,
              eventCount,
            });
          }
        }

        for (const r of dailyRes[0]?.rows ?? []) {
          const date = r.dimensionValues?.[0]?.value || "";
          const rawTitle = r.dimensionValues?.[1]?.value;
          const rawPath = r.dimensionValues?.[2]?.value;
          const pageLabel = !isUnset(rawTitle)
            ? rawTitle!.trim()
            : !isUnset(rawPath)
            ? rawPath!.trim()
            : "Non-Page Event";
          const views = Number(r.metricValues?.[0]?.value ?? 0);

          dailyTotalMap.set(date, (dailyTotalMap.get(date) ?? 0) + views);
          if (!dailyPageMap.has(pageLabel)) dailyPageMap.set(pageLabel, new Map());
          const pMap = dailyPageMap.get(pageLabel)!;
          pMap.set(date, (pMap.get(date) ?? 0) + views);
        }
      })
    );

    const rows = Array.from(rowMap.values()).sort((a, b) => b.views - a.views);
    const expectedDates = expandGaDateKeys(dateRange);
    const dates =
      expectedDates.length > 0 ? expectedDates : Array.from(dailyTotalMap.keys()).sort();
    const total = dates.map((d) => dailyTotalMap.get(d) ?? 0);

    const top5Names = Array.from(new Set(rows.map((r) => r.pageTitle))).slice(0, 5);
    const topPages = top5Names.map((page) => ({
      page,
      values: dates.map((d) => dailyPageMap.get(page)?.get(d) ?? 0),
    }));

    return NextResponse.json({
      rows,
      series: { dates, total, topPages },
      sites: sites.map(({ id, name }) => ({ id, name })),
    });
  } catch (error) {
    console.error("GET /api/analytics/pages error:", error);
    return NextResponse.json({ error: "Failed to fetch pages report" }, { status: 500 });
  }
}
