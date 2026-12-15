import { NextRequest, NextResponse } from "next/server";
import { resolveDateRange } from "@/lib/dateRange";
import { getOAuthClient, isUnset } from "@/lib/ga4";
import { getConfiguredSites, getSiteById } from "@/lib/sites";

export interface TechDetailRow {
  name: string;
  activeUsers: number;
  newUsers: number;
  engagedSessions: number;
  engagementRate: number;
  avgEngagementSeconds: number;
  eventCount: number;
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
        browsers: [],
        operatingSystems: [],
        devices: [],
        sites: sites.map(({ id, name }) => ({ id, name })),
      });
    }

    const mergeDimension = (
      map: Map<string, TechDetailRow>,
      rows: Array<{
        dimensionValues?: Array<{ value?: string | null }> | null;
        metricValues?: Array<{ value?: string | null }> | null;
      }>
    ) => {
      for (const r of rows) {
        const raw = r.dimensionValues?.[0]?.value;
        const name = isUnset(raw) ? "Other / Unknown" : raw!.trim();
        const activeUsers = Number(r.metricValues?.[0]?.value ?? 0);
        const newUsers = Number(r.metricValues?.[1]?.value ?? 0);
        const engagedSessions = Number(r.metricValues?.[2]?.value ?? 0);
        const engagementRate = Number(r.metricValues?.[3]?.value ?? 0);
        const durationSec = Number(r.metricValues?.[4]?.value ?? 0);
        const eventCount = Number(r.metricValues?.[5]?.value ?? 0);

        const prev = map.get(name);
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
          map.set(name, {
            name,
            activeUsers,
            newUsers,
            engagedSessions,
            engagementRate,
            avgEngagementSeconds: activeUsers > 0 ? Math.round(durationSec / activeUsers) : 0,
            eventCount,
          });
        }
      }
    };

    const browserMap = new Map<string, TechDetailRow>();
    const osMap = new Map<string, TechDetailRow>();
    const deviceMap = new Map<string, TechDetailRow>();

    const metrics = [
      { name: "activeUsers" },
      { name: "newUsers" },
      { name: "engagedSessions" },
      { name: "engagementRate" },
      { name: "userEngagementDuration" },
      { name: "eventCount" },
    ];

    await Promise.all(
      targetSites.map(async (site) => {
        if (!site.propertyId) return;
        const property = `properties/${site.propertyId}`;
        const [bRes, osRes, dRes] = await Promise.all([
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "browser" }],
            metrics,
            limit: 100,
          }),
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "operatingSystem" }],
            metrics,
            limit: 100,
          }),
          client.runReport({
            property,
            dateRanges: [dateRange],
            dimensions: [{ name: "deviceCategory" }],
            metrics,
            limit: 20,
          }),
        ]);

        mergeDimension(browserMap, bRes[0]?.rows ?? []);
        mergeDimension(osMap, osRes[0]?.rows ?? []);
        mergeDimension(deviceMap, dRes[0]?.rows ?? []);
      })
    );

    const sortDesc = (m: Map<string, TechDetailRow>) =>
      Array.from(m.values()).sort((a, b) => b.activeUsers - a.activeUsers);

    return NextResponse.json({
      browsers: sortDesc(browserMap),
      operatingSystems: sortDesc(osMap),
      devices: sortDesc(deviceMap),
      sites: sites.map(({ id, name }) => ({ id, name })),
    });
  } catch (error) {
    console.error("GET /api/analytics/tech error:", error);
    return NextResponse.json({ error: "Failed to fetch tech report" }, { status: 500 });
  }
}
