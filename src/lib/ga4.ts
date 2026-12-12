import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { getConfiguredSites, getSiteById } from "./sites";

export interface PageMetric {
  page: string;
  activeUsers: number;
}

export interface CountryMetric {
  country: string;
  activeUsers: number;
}

export interface SourceMetric {
  source: string;
  sessions: number;
}

export interface DeviceMetric {
  device: string;
  activeUsers: number;
}

export interface SiteSummary {
  id: string;
  name: string;
  activeUsers: number;
  todayVisitors: number;
}

export interface AnalyticsSnapshot {
  siteId: string;
  siteName: string;
  isDemo: boolean;
  activeUsers: number;
  todayVisitors: number;
  todayPageViews: number;
  topPages: PageMetric[];
  topCountries: CountryMetric[];
  topSources: SourceMetric[];
  devices: DeviceMetric[];
  siteBreakdown?: SiteSummary[];
  updatedAt: string;
}

function getClient(propertyId?: string): { client: BetaAnalyticsDataClient; propertyId: string } | null {
  const resolvedPropertyId = propertyId?.trim();
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();

  if (!resolvedPropertyId || !clientEmail || !privateKey) {
    return null;
  }

  const client = new BetaAnalyticsDataClient({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey,
    },
  });

  return { client, propertyId: resolvedPropertyId };
}

const DEMO_SNAPSHOT: Omit<AnalyticsSnapshot, "siteId" | "siteName"> = {
  isDemo: true,
  activeUsers: 27,
  todayVisitors: 486,
  todayPageViews: 1342,
  topPages: [
    { page: "Homepage", activeUsers: 12 },
    { page: "AVGC Lab", activeUsers: 8 },
    { page: "Courses", activeUsers: 5 },
    { page: "Contact Us", activeUsers: 2 },
  ],
  topCountries: [
    { country: "India", activeUsers: 19 },
    { country: "United States", activeUsers: 4 },
    { country: "United Arab Emirates", activeUsers: 2 },
    { country: "United Kingdom", activeUsers: 2 },
  ],
  topSources: [
    { source: "google / organic", sessions: 218 },
    { source: "(direct) / (none)", sessions: 142 },
    { source: "instagram / social", sessions: 74 },
    { source: "youtube / referral", sessions: 52 },
  ],
  devices: [
    { device: "mobile", activeUsers: 17 },
    { device: "desktop", activeUsers: 9 },
    { device: "tablet", activeUsers: 1 },
  ],
  updatedAt: new Date().toISOString(),
};

export async function fetchAnalyticsSnapshot(siteId?: string): Promise<AnalyticsSnapshot> {
  if (siteId === "all") {
    return fetchAllWebsitesSnapshot();
  }
  const site = getSiteById(siteId);
  const ga = getClient(site.propertyId);
  if (!ga) {
    return {
      ...DEMO_SNAPSHOT,
      siteId: site.id,
      siteName: site.name,
      updatedAt: new Date().toISOString(),
    };
  }

  const property = `properties/${ga.propertyId}`;

  const [realtimeOverview, realtimePages, realtimeCountries, realtimeDevices, todayReport, sourcesReport] =
    await Promise.all([
      ga.client.runRealtimeReport({
        property,
        metrics: [{ name: "activeUsers" }],
      }),
      ga.client.runRealtimeReport({
        property,
        dimensions: [{ name: "unifiedScreenName" }],
        metrics: [{ name: "activeUsers" }],
        limit: 8,
      }),
      ga.client.runRealtimeReport({
        property,
        dimensions: [{ name: "country" }],
        metrics: [{ name: "activeUsers" }],
        limit: 5,
      }),
      ga.client.runRealtimeReport({
        property,
        dimensions: [{ name: "deviceCategory" }],
        metrics: [{ name: "activeUsers" }],
      }),
      ga.client.runReport({
        property,
        dateRanges: [{ startDate: "today", endDate: "today" }],
        metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
      }),
      ga.client.runReport({
        property,
        dateRanges: [{ startDate: "today", endDate: "today" }],
        dimensions: [{ name: "sessionSourceMedium" }],
        metrics: [{ name: "sessions" }],
        limit: 5,
      }),
    ]);

  const activeUsers = Number(realtimeOverview[0]?.rows?.[0]?.metricValues?.[0]?.value ?? 0);
  const todayVisitors = Number(todayReport[0]?.rows?.[0]?.metricValues?.[0]?.value ?? 0);
  const todayPageViews = Number(todayReport[0]?.rows?.[0]?.metricValues?.[1]?.value ?? 0);

  const topPages: PageMetric[] = (realtimePages[0]?.rows ?? []).map((row) => ({
    page: row.dimensionValues?.[0]?.value || "Unknown Page",
    activeUsers: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const topCountries: CountryMetric[] = (realtimeCountries[0]?.rows ?? []).map((row) => ({
    country: row.dimensionValues?.[0]?.value || "Unknown",
    activeUsers: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const devices: DeviceMetric[] = (realtimeDevices[0]?.rows ?? []).map((row) => ({
    device: row.dimensionValues?.[0]?.value || "unknown",
    activeUsers: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const topSources: SourceMetric[] = (sourcesReport[0]?.rows ?? []).map((row) => ({
    source: row.dimensionValues?.[0]?.value || "(direct)",
    sessions: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  return {
    siteId: site.id,
    siteName: site.name,
    isDemo: false,
    activeUsers,
    todayVisitors,
    todayPageViews,
    topPages,
    topCountries,
    topSources,
    devices,
    updatedAt: new Date().toISOString(),
  };
}

async function fetchAllWebsitesSnapshot(): Promise<AnalyticsSnapshot> {
  const sites = getConfiguredSites();
  const snapshots = await Promise.all(sites.map((s) => fetchAnalyticsSnapshot(s.id)));

  const pageMap = new Map<string, number>();
  const countryMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();
  const deviceMap = new Map<string, number>();

  let activeUsers = 0;
  let todayVisitors = 0;
  let todayPageViews = 0;
  let allDemo = true;

  for (const snap of snapshots) {
    if (!snap.isDemo) allDemo = false;
    activeUsers += snap.activeUsers;
    todayVisitors += snap.todayVisitors;
    todayPageViews += snap.todayPageViews;

    for (const p of snap.topPages) {
      const key = `${snap.siteName}: ${p.page}`;
      pageMap.set(key, (pageMap.get(key) ?? 0) + p.activeUsers);
    }
    for (const c of snap.topCountries) {
      countryMap.set(c.country, (countryMap.get(c.country) ?? 0) + c.activeUsers);
    }
    for (const src of snap.topSources) {
      sourceMap.set(src.source, (sourceMap.get(src.source) ?? 0) + src.sessions);
    }
    for (const d of snap.devices) {
      deviceMap.set(d.device, (deviceMap.get(d.device) ?? 0) + d.activeUsers);
    }
  }

  return {
    siteId: "all",
    siteName: "All Websites",
    isDemo: allDemo,
    activeUsers,
    todayVisitors,
    todayPageViews,
    topPages: Array.from(pageMap.entries())
      .map(([page, activeUsers]) => ({ page, activeUsers }))
      .sort((a, b) => b.activeUsers - a.activeUsers)
      .slice(0, 8),
    topCountries: Array.from(countryMap.entries())
      .map(([country, activeUsers]) => ({ country, activeUsers }))
      .sort((a, b) => b.activeUsers - a.activeUsers)
      .slice(0, 5),
    topSources: Array.from(sourceMap.entries())
      .map(([source, sessions]) => ({ source, sessions }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 5),
    devices: Array.from(deviceMap.entries())
      .map(([device, activeUsers]) => ({ device, activeUsers }))
      .sort((a, b) => b.activeUsers - a.activeUsers),
    siteBreakdown: snapshots.map((s) => ({
      id: s.siteId,
      name: s.siteName,
      activeUsers: s.activeUsers,
      todayVisitors: s.todayVisitors,
    })),
    updatedAt: new Date().toISOString(),
  };
}
