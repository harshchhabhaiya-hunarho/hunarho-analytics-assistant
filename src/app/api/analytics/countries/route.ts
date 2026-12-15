import { NextRequest, NextResponse } from "next/server";
import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { OAuth2Client } from "google-auth-library";
import { expandGaDateKeys, resolveDateRange } from "@/lib/dateRange";
import { getConfiguredSites, getSiteById } from "@/lib/sites";

export interface CountryDetailRow {
  country: string;
  activeUsers: number;
  newUsers: number;
  engagedSessions: number;
  engagementRate: number;
  avgEngagementSeconds: number;
  eventCount: number;
}

export interface CountryDailySeries {
  dates: string[];
  total: number[];
  topCountries: Array<{
    country: string;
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
        series: { dates: [], total: [], topCountries: [] },
        sites: sites.map(({ id, name }) => ({ id, name })),
      });
    }

    const rowMap = new Map<string, CountryDetailRow>();
    const dailyTotalMap = new Map<string, number>();
    const dailyCountryMap = new Map<string, Map<string, number>>();

    await Promise.all(
      targetSites.map(async (site) => {
        if (!site.propertyId) return;
        const property = `properties/${site.propertyId}`;

        const [tableRes, dailyRes] = await Promise.all([
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "country" }],
            metrics: [
              { name: "activeUsers" },
              { name: "newUsers" },
              { name: "engagedSessions" },
              { name: "engagementRate" },
              { name: "userEngagementDuration" },
              { name: "eventCount" },
            ],
            limit: 250,
          }),
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "date" }, { name: "country" }],
            metrics: [{ name: "activeUsers" }],
            orderBys: [{ dimension: { dimensionName: "date" } }],
            limit: 500,
          }),
        ]);

        for (const r of tableRes[0]?.rows ?? []) {
          const rawCountry = r.dimensionValues?.[0]?.value;
          const country = isUnset(rawCountry) ? "Private / Undetected Country" : rawCountry!.trim();

          const activeUsers = Number(r.metricValues?.[0]?.value ?? 0);
          const newUsers = Number(r.metricValues?.[1]?.value ?? 0);
          const engagedSessions = Number(r.metricValues?.[2]?.value ?? 0);
          const engagementRate = Number(r.metricValues?.[3]?.value ?? 0);
          const durationSec = Number(r.metricValues?.[4]?.value ?? 0);
          const eventCount = Number(r.metricValues?.[5]?.value ?? 0);

          const prev = rowMap.get(country);
          if (prev) {
            const prevUsers = prev.activeUsers;
            const totalUsers = prevUsers + activeUsers;
            prev.activeUsers = totalUsers;
            prev.newUsers += newUsers;
            prev.engagedSessions += engagedSessions;
            prev.eventCount += eventCount;
            prev.engagementRate =
              totalUsers > 0
                ? (prev.engagementRate * prevUsers + engagementRate * activeUsers) / totalUsers
                : 0;
            prev.avgEngagementSeconds =
              totalUsers > 0
                ? Math.round(
                    (prev.avgEngagementSeconds * prevUsers + durationSec) / totalUsers
                  )
                : 0;
          } else {
            rowMap.set(country, {
              country,
              activeUsers,
              newUsers,
              engagedSessions,
              engagementRate,
              avgEngagementSeconds: activeUsers > 0 ? Math.round(durationSec / activeUsers) : 0,
              eventCount,
            });
          }
        }

        for (const r of dailyRes[0]?.rows ?? []) {
          const date = r.dimensionValues?.[0]?.value || "";
          const rawCountry = r.dimensionValues?.[1]?.value;
          const country = isUnset(rawCountry) ? "Private / Undetected Country" : rawCountry!.trim();
          const users = Number(r.metricValues?.[0]?.value ?? 0);

          dailyTotalMap.set(date, (dailyTotalMap.get(date) ?? 0) + users);
          if (!dailyCountryMap.has(country)) dailyCountryMap.set(country, new Map());
          const cMap = dailyCountryMap.get(country)!;
          cMap.set(date, (cMap.get(date) ?? 0) + users);
        }
      })
    );

    const rows = Array.from(rowMap.values()).sort((a, b) => b.activeUsers - a.activeUsers);
    const expectedDates = expandGaDateKeys(dateRange);
    const dates =
      expectedDates.length > 0 ? expectedDates : Array.from(dailyTotalMap.keys()).sort();
    const total = dates.map((d) => dailyTotalMap.get(d) ?? 0);

    const top5Names = rows.slice(0, 5).map((r) => r.country);
    const topCountries = top5Names.map((country) => ({
      country,
      values: dates.map((d) => dailyCountryMap.get(country)?.get(d) ?? 0),
    }));

    return NextResponse.json({
      rows,
      series: { dates, total, topCountries },
      sites: sites.map(({ id, name }) => ({ id, name })),
    });
  } catch (error) {
    console.error("GET /api/analytics/countries error:", error);
    return NextResponse.json({ error: "Failed to fetch countries report" }, { status: 500 });
  }
}
