import { NextRequest, NextResponse } from "next/server";
import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { OAuth2Client } from "google-auth-library";
import { expandGaDateKeys, resolveDateRange } from "@/lib/dateRange";
import { getConfiguredSites, getSiteById } from "@/lib/sites";

export interface ChannelDetailRow {
  channel: string;
  sessions: number;
  engagedSessions: number;
  engagementRate: number;
  avgEngagementSeconds: number;
  eventsPerSession: number;
  eventCount: number;
}

export interface ChannelDailySeries {
  dates: string[];
  total: number[];
  topChannels: Array<{
    channel: string;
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
        series: { dates: [], total: [], topChannels: [] },
        sites: sites.map(({ id, name }) => ({ id, name })),
      });
    }

    const rowMap = new Map<string, ChannelDetailRow>();
    const dailyTotalMap = new Map<string, number>();
    const dailyChannelMap = new Map<string, Map<string, number>>();

    await Promise.all(
      targetSites.map(async (site) => {
        if (!site.propertyId) return;
        const property = `properties/${site.propertyId}`;

        const [tableRes, dailyRes] = await Promise.all([
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "sessionDefaultChannelGroup" }],
            metrics: [
              { name: "sessions" },
              { name: "engagedSessions" },
              { name: "engagementRate" },
              { name: "userEngagementDuration" },
              { name: "eventCount" },
            ],
            limit: 100,
          }),
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "date" }, { name: "sessionDefaultChannelGroup" }],
            metrics: [{ name: "sessions" }],
            orderBys: [{ dimension: { dimensionName: "date" } }],
            limit: 500,
          }),
        ]);

        for (const r of tableRes[0]?.rows ?? []) {
          const rawChannel = r.dimensionValues?.[0]?.value;
          const channel = isUnset(rawChannel) ? "Unassigned" : rawChannel!.trim();

          const sessions = Number(r.metricValues?.[0]?.value ?? 0);
          const engagedSessions = Number(r.metricValues?.[1]?.value ?? 0);
          const engagementRate = Number(r.metricValues?.[2]?.value ?? 0);
          const durationSec = Number(r.metricValues?.[3]?.value ?? 0);
          const eventCount = Number(r.metricValues?.[4]?.value ?? 0);

          const prev = rowMap.get(channel);
          if (prev) {
            const totalSess = prev.sessions + sessions;
            prev.sessions = totalSess;
            prev.engagedSessions += engagedSessions;
            prev.eventCount += eventCount;
            prev.engagementRate = totalSess > 0 ? prev.engagedSessions / totalSess : 0;
            prev.eventsPerSession =
              totalSess > 0 ? Number((prev.eventCount / totalSess).toFixed(2)) : 0;
            prev.avgEngagementSeconds =
              totalSess > 0
                ? Math.round(
                    (prev.avgEngagementSeconds * (totalSess - sessions) + durationSec) / totalSess
                  )
                : 0;
          } else {
            rowMap.set(channel, {
              channel,
              sessions,
              engagedSessions,
              engagementRate,
              avgEngagementSeconds: sessions > 0 ? Math.round(durationSec / sessions) : 0,
              eventsPerSession: sessions > 0 ? Number((eventCount / sessions).toFixed(2)) : 0,
              eventCount,
            });
          }
        }

        for (const r of dailyRes[0]?.rows ?? []) {
          const date = r.dimensionValues?.[0]?.value || "";
          const rawChannel = r.dimensionValues?.[1]?.value;
          const channel = isUnset(rawChannel) ? "Unassigned" : rawChannel!.trim();
          const sessions = Number(r.metricValues?.[0]?.value ?? 0);

          dailyTotalMap.set(date, (dailyTotalMap.get(date) ?? 0) + sessions);
          if (!dailyChannelMap.has(channel)) dailyChannelMap.set(channel, new Map());
          const cMap = dailyChannelMap.get(channel)!;
          cMap.set(date, (cMap.get(date) ?? 0) + sessions);
        }
      })
    );

    const rows = Array.from(rowMap.values()).sort((a, b) => b.sessions - a.sessions);
    const expectedDates = expandGaDateKeys(dateRange);
    const dates =
      expectedDates.length > 0 ? expectedDates : Array.from(dailyTotalMap.keys()).sort();
    const total = dates.map((d) => dailyTotalMap.get(d) ?? 0);

    const top5Names = rows.slice(0, 5).map((r) => r.channel);
    const topChannels = top5Names.map((channel) => ({
      channel,
      values: dates.map((d) => dailyChannelMap.get(channel)?.get(d) ?? 0),
    }));

    return NextResponse.json({
      rows,
      series: { dates, total, topChannels },
      sites: sites.map(({ id, name }) => ({ id, name })),
    });
  } catch (error) {
    console.error("GET /api/analytics/traffic error:", error);
    return NextResponse.json({ error: "Failed to fetch traffic report" }, { status: 500 });
  }
}
