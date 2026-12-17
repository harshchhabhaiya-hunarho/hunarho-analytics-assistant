import { NextRequest, NextResponse } from "next/server";
import { resolveDateRange, resolveIsoDateRange } from "@/lib/dateRange";
import { fetchMetaAdsSnapshot } from "@/lib/metaAds";
import { getOAuthClient } from "@/lib/ga4";
import { getConfiguredSites, getSiteById } from "@/lib/sites";

export interface CrossChannelSourceRow {
  sourceMedium: string;
  sessions: number;
  activeUsers: number;
  engagedSessions: number;
  engagementRate: number;
  eventCount: number;
}

export interface CrossChannelAttributionResponse {
  meta: {
    accountName: string;
    currency: string;
    isDemo: boolean;
    spend: number;
    clicks: number;
    linkClicks: number;
    landingPageViews: number;
    results: number;
    costPerResult: number;
  };
  ga4: {
    siteName: string;
    configured: boolean;
    sessions: number;
    activeUsers: number;
    engagedSessions: number;
    engagementRate: number;
    eventCount: number;
    sources: CrossChannelSourceRow[];
  };
  funnel: {
    clickToSessionRatePct: number;
    costPerGaSession: number;
    costPerEngagedSession: number;
    dropOffPct: number;
  };
}

const META_SOURCE_REGEX = /(facebook|fb|instagram|ig|meta)/i;

/**
 * Stitches Meta Ads paid link clicks & spend against GA4 sessions attributed
 * to Facebook / Instagram / Meta UTMs so teams can measure click-to-session drop-off.
 */
export async function GET(req: NextRequest) {
  const accountId = req.nextUrl.searchParams.get("account") ?? undefined;
  const siteId = req.nextUrl.searchParams.get("site") ?? undefined;
  const preset = req.nextUrl.searchParams.get("preset") ?? "last_7_days";
  const startDate = req.nextUrl.searchParams.get("startDate");
  const endDate = req.nextUrl.searchParams.get("endDate");

  try {
    const gaRange = resolveDateRange(preset, startDate, endDate);
    const metaRange = resolveIsoDateRange(preset, startDate, endDate);

    const [metaSnap, gaResult] = await Promise.all([
      fetchMetaAdsSnapshot(accountId, metaRange),
      (async () => {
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
          return {
            siteName: targetSites[0]?.name ?? "GA4 Not Connected",
            configured: false,
            sessions: 0,
            activeUsers: 0,
            engagedSessions: 0,
            engagementRate: 0,
            eventCount: 0,
            sources: [] as CrossChannelSourceRow[],
          };
        }

        const sourceMap = new Map<string, CrossChannelSourceRow>();
        await Promise.all(
          targetSites.map(async (site) => {
            if (!site.propertyId) return;
            const res = await client.runReport({
              property: `properties/${site.propertyId}`,
              dateRanges: [gaRange],
              dimensions: [{ name: "sessionSourceMedium" }],
              metrics: [
                { name: "sessions" },
                { name: "activeUsers" },
                { name: "engagedSessions" },
                { name: "eventCount" },
              ],
              limit: 200,
            });

            for (const row of res[0]?.rows ?? []) {
              const sm = row.dimensionValues?.[0]?.value ?? "";
              if (!META_SOURCE_REGEX.test(sm)) continue;
              const sessions = Number(row.metricValues?.[0]?.value ?? 0);
              const activeUsers = Number(row.metricValues?.[1]?.value ?? 0);
              const engagedSessions = Number(row.metricValues?.[2]?.value ?? 0);
              const eventCount = Number(row.metricValues?.[3]?.value ?? 0);
              const cur = sourceMap.get(sm) ?? {
                sourceMedium: sm,
                sessions: 0,
                activeUsers: 0,
                engagedSessions: 0,
                engagementRate: 0,
                eventCount: 0,
              };
              cur.sessions += sessions;
              cur.activeUsers += activeUsers;
              cur.engagedSessions += engagedSessions;
              cur.eventCount += eventCount;
              cur.engagementRate =
                cur.sessions > 0 ? cur.engagedSessions / cur.sessions : 0;
              sourceMap.set(sm, cur);
            }
          })
        );

        const sources = Array.from(sourceMap.values()).sort(
          (a, b) => b.sessions - a.sessions
        );
        const sessions = sources.reduce((a, b) => a + b.sessions, 0);
        const activeUsers = sources.reduce((a, b) => a + b.activeUsers, 0);
        const engagedSessions = sources.reduce((a, b) => a + b.engagedSessions, 0);
        const eventCount = sources.reduce((a, b) => a + b.eventCount, 0);

        return {
          siteName:
            siteId === "all"
              ? "All Websites"
              : (targetSites[0]?.name ?? "Configured Website"),
          configured: true,
          sessions,
          activeUsers,
          engagedSessions,
          engagementRate: sessions > 0 ? engagedSessions / sessions : 0,
          eventCount,
          sources,
        };
      })(),
    ]);

    const clickToSessionRatePct =
      metaSnap.linkClicks > 0 && gaResult.sessions > 0
        ? Number(((gaResult.sessions / metaSnap.linkClicks) * 100).toFixed(1))
        : 0;
    const dropOffPct =
      metaSnap.linkClicks > 0 && gaResult.sessions > 0
        ? Number(
            Math.max(
              0,
              ((metaSnap.linkClicks - gaResult.sessions) / metaSnap.linkClicks) * 100
            ).toFixed(1)
          )
        : 0;

    const payload: CrossChannelAttributionResponse = {
      meta: {
        accountName: metaSnap.accountName,
        currency: metaSnap.currency,
        isDemo: metaSnap.isDemo,
        spend: metaSnap.spend,
        clicks: metaSnap.clicks,
        linkClicks: metaSnap.linkClicks,
        landingPageViews: metaSnap.landingPageViews,
        results: metaSnap.results,
        costPerResult: metaSnap.costPerResult,
      },
      ga4: gaResult,
      funnel: {
        clickToSessionRatePct,
        costPerGaSession:
          gaResult.sessions > 0
            ? Number((metaSnap.spend / gaResult.sessions).toFixed(2))
            : 0,
        costPerEngagedSession:
          gaResult.engagedSessions > 0
            ? Number((metaSnap.spend / gaResult.engagedSessions).toFixed(2))
            : 0,
        dropOffPct,
      },
    };

    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/meta-ads/attribution error:", error);
    return NextResponse.json(
      { error: "Failed to compute cross-channel attribution" },
      { status: 500 }
    );
  }
}
