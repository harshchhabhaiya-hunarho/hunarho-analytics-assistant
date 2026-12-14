import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { OAuth2Client } from "google-auth-library";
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

export interface CityMetric {
  city: string;
  activeUsers: number;
}

export interface ChannelMetric {
  channel: string;
  sessions: number;
}

export interface DailyTrendPoint {
  date: string;
  visitors: number;
  pageViews: number;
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
  topCities?: CityMetric[];
  topChannels?: ChannelMetric[];
  dailyTrend?: DailyTrendPoint[];
  siteBreakdown?: SiteSummary[];
  updatedAt: string;
}

function getClient(propertyId?: string): { client: BetaAnalyticsDataClient; propertyId: string } | null {
  const resolvedPropertyId = propertyId?.trim();
  if (!resolvedPropertyId) return null;

  const oauthClientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const oauthClientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const oauthRefreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN?.trim();

  if (!oauthClientId || !oauthClientSecret || !oauthRefreshToken) {
    return null;
  }

  const authClient = new OAuth2Client(oauthClientId, oauthClientSecret);
  authClient.setCredentials({ refresh_token: oauthRefreshToken });
  return {
    client: new BetaAnalyticsDataClient({ authClient }),
    propertyId: resolvedPropertyId,
  };
}

const EMPTY_SNAPSHOT: Omit<AnalyticsSnapshot, "siteId" | "siteName"> = {
  isDemo: false,
  activeUsers: 0,
  todayVisitors: 0,
  todayPageViews: 0,
  topPages: [],
  topCountries: [],
  topSources: [],
  devices: [],
  updatedAt: new Date().toISOString(),
};

export async function fetchAnalyticsSnapshot(
  siteId?: string,
  dateRange: { startDate: string; endDate: string } = { startDate: "today", endDate: "today" }
): Promise<AnalyticsSnapshot> {
  if (siteId === "all") {
    return fetchAllWebsitesSnapshot(dateRange);
  }
  const site = getSiteById(siteId);
  const ga = site ? getClient(site.propertyId) : null;
  if (!ga || !site) {
    return {
      ...EMPTY_SNAPSHOT,
      siteId: site?.id ?? "none",
      siteName: site?.name ?? "No Website Configured",
      updatedAt: new Date().toISOString(),
    };
  }

  const property = `properties/${ga.propertyId}`;

  const [realtimeOverview, pagesReport, countriesReport, devicesReport, todayReport, sourcesReport, citiesReport, channelsReport, dailyTrendReport] =
    await Promise.all([
      ga.client.runRealtimeReport({
        property,
        metrics: [{ name: "activeUsers" }],
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "pageTitle" }],
        metrics: [{ name: "screenPageViews" }],
        limit: 8,
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "country" }],
        metrics: [{ name: "activeUsers" }],
        limit: 5,
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "deviceCategory" }],
        metrics: [{ name: "activeUsers" }],
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "sessionSourceMedium" }],
        metrics: [{ name: "sessions" }],
        limit: 5,
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "city" }],
        metrics: [{ name: "activeUsers" }],
        limit: 6,
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: [{ name: "sessions" }],
        limit: 5,
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "date" }],
        metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
        orderBys: [{ dimension: { dimensionName: "date" } }],
      }),
    ]);

  const activeUsers = Number(realtimeOverview[0]?.rows?.[0]?.metricValues?.[0]?.value ?? 0);
  const todayVisitors = Number(todayReport[0]?.rows?.[0]?.metricValues?.[0]?.value ?? 0);
  const todayPageViews = Number(todayReport[0]?.rows?.[0]?.metricValues?.[1]?.value ?? 0);

  const topPages: PageMetric[] = (pagesReport[0]?.rows ?? []).map((row) => ({
    page: row.dimensionValues?.[0]?.value || "Unknown Page",
    activeUsers: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const topCountries: CountryMetric[] = (countriesReport[0]?.rows ?? []).map((row) => ({
    country: row.dimensionValues?.[0]?.value || "Unknown",
    activeUsers: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const devices: DeviceMetric[] = (devicesReport[0]?.rows ?? []).map((row) => ({
    device: row.dimensionValues?.[0]?.value || "unknown",
    activeUsers: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const topSources: SourceMetric[] = (sourcesReport[0]?.rows ?? []).map((row) => ({
    source: row.dimensionValues?.[0]?.value || "(direct)",
    sessions: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const topCities: CityMetric[] = (citiesReport[0]?.rows ?? []).map((row) => ({
    city: row.dimensionValues?.[0]?.value || "(not set)",
    activeUsers: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const topChannels: ChannelMetric[] = (channelsReport[0]?.rows ?? []).map((row) => ({
    channel: row.dimensionValues?.[0]?.value || "Unassigned",
    sessions: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const dailyTrend: DailyTrendPoint[] = (dailyTrendReport[0]?.rows ?? []).map((row) => ({
    date: row.dimensionValues?.[0]?.value || "",
    visitors: Number(row.metricValues?.[0]?.value ?? 0),
    pageViews: Number(row.metricValues?.[1]?.value ?? 0),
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
    topCities,
    topChannels,
    dailyTrend,
    updatedAt: new Date().toISOString(),
  };
}

async function fetchAllWebsitesSnapshot(
  dateRange: { startDate: string; endDate: string } = { startDate: "today", endDate: "today" }
): Promise<AnalyticsSnapshot> {
  const sites = getConfiguredSites();
  const snapshots = await Promise.all(sites.map((s) => fetchAnalyticsSnapshot(s.id, dateRange)));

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
