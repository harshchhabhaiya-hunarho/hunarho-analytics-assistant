import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { OAuth2Client } from "google-auth-library";
import { getConfiguredSites, getSiteById } from "./sites";
import { expandGaDateKeys, getPreviousDateRange } from "./dateRange";

export interface PageMetric {
  page: string;
  path?: string;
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

export interface BrowserMetric {
  browser: string;
  activeUsers: number;
}

export interface OsMetric {
  os: string;
  activeUsers: number;
}

export interface EventMetric {
  eventName: string;
  count: number;
  users: number;
  keyEvents?: number;
}

export interface HourlyCell {
  dayOfWeek: number;
  hour: number;
  activeUsers: number;
}

export interface SiteSummary {
  id: string;
  name: string;
  activeUsers: number;
  todayVisitors: number;
  todayPageViews?: number;
  sessions?: number;
  engagementRate?: number;
  bounceRate?: number;
  keyEvents?: number;
}

export interface AnalyticsSnapshot {
  siteId: string;
  siteName: string;
  isDemo: boolean;
  activeUsers: number;
  todayVisitors: number;
  todayPageViews: number;
  prevVisitors?: number;
  prevPageViews?: number;
  newUsers?: number;
  returningUsers?: number;
  sessions?: number;
  engagedSessions?: number;
  engagementRate?: number;
  bounceRate?: number;
  avgSessionSeconds?: number;
  totalKeyEvents?: number;
  topPages: PageMetric[];
  topCountries: CountryMetric[];
  topSources: SourceMetric[];
  devices: DeviceMetric[];
  topCities?: CityMetric[];
  topChannels?: ChannelMetric[];
  topBrowsers?: BrowserMetric[];
  topOS?: OsMetric[];
  topEvents?: EventMetric[];
  hourlyActivity?: HourlyCell[];
  dailyTrend?: DailyTrendPoint[];
  prevDailyTrend?: DailyTrendPoint[];
  siteBreakdown?: SiteSummary[];
  updatedAt: string;
}

export function getOAuthClient(): BetaAnalyticsDataClient | null {
  const oauthClientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const oauthClientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const oauthRefreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN?.trim();

  if (!oauthClientId || !oauthClientSecret || !oauthRefreshToken) {
    return null;
  }

  const authClient = new OAuth2Client(oauthClientId, oauthClientSecret);
  authClient.setCredentials({ refresh_token: oauthRefreshToken });
  return new BetaAnalyticsDataClient({ authClient });
}

function getClient(propertyId?: string): { client: BetaAnalyticsDataClient; propertyId: string } | null {
  const resolvedPropertyId = propertyId?.trim();
  if (!resolvedPropertyId) return null;
  const client = getOAuthClient();
  return client ? { client, propertyId: resolvedPropertyId } : null;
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

export function isUnset(val?: string | null): boolean {
  const v = (val ?? "").trim().toLowerCase();
  return !v || v === "(not set)" || v === "(other)";
}

function aggregateByKey<T extends Record<string, unknown>>(
  items: Array<{ key: string; value: number }>,
  limit: number,
  build: (key: string, value: number) => T
): T[] {
  const map = new Map<string, number>();
  for (const item of items) {
    map.set(item.key, (map.get(item.key) ?? 0) + item.value);
  }
  return Array.from(map.entries())
    .map(([k, v]) => build(k, v))
    .sort((a, b) => {
      const va = (a as unknown as { activeUsers?: number; sessions?: number }).activeUsers ?? (a as unknown as { sessions?: number }).sessions ?? 0;
      const vb = (b as unknown as { activeUsers?: number; sessions?: number }).activeUsers ?? (b as unknown as { sessions?: number }).sessions ?? 0;
      return vb - va;
    })
    .slice(0, limit);
}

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
  const prevDateRange = getPreviousDateRange(dateRange);

  const [realtimeOverview, pagesReport, countriesReport, devicesReport, todayReport, prevReport, sourcesReport, citiesReport, channelsReport, dailyTrendReport, prevDailyTrendReport, browsersReport, osReport, eventsReport, hourlyReport] =
    await Promise.all([
      ga.client.runRealtimeReport({
        property,
        metrics: [{ name: "activeUsers" }],
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "pageTitle" }, { name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 25,
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "country" }],
        metrics: [{ name: "activeUsers" }],
        limit: 100,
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
        metrics: [
          { name: "activeUsers" },
          { name: "screenPageViews" },
          { name: "newUsers" },
          { name: "sessions" },
          { name: "engagedSessions" },
          { name: "averageSessionDuration" },
        ],
      }),
      ga.client.runReport({
        property,
        dateRanges: [prevDateRange],
        metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "sessionSourceMedium" }],
        metrics: [{ name: "sessions" }],
        limit: 8,
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "city" }, { name: "country" }],
        metrics: [{ name: "activeUsers" }],
        limit: 100,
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
      ga.client.runReport({
        property,
        dateRanges: [prevDateRange],
        dimensions: [{ name: "date" }],
        metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
        orderBys: [{ dimension: { dimensionName: "date" } }],
      }).catch(() => [{ rows: [] }]),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "browser" }],
        metrics: [{ name: "activeUsers" }],
        limit: 5,
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "operatingSystem" }],
        metrics: [{ name: "activeUsers" }],
        limit: 5,
      }),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }, { name: "totalUsers" }, { name: "keyEvents" }],
        orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
        limit: 10,
      }).catch(() =>
        ga.client.runReport({
          property,
          dateRanges: [dateRange],
          dimensions: [{ name: "eventName" }],
          metrics: [{ name: "eventCount" }, { name: "totalUsers" }],
          orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
          limit: 10,
        })
      ),
      ga.client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "dayOfWeek" }, { name: "hour" }],
        metrics: [{ name: "activeUsers" }],
        limit: 200,
      }),
    ]);

  const activeUsers = Number(realtimeOverview[0]?.rows?.[0]?.metricValues?.[0]?.value ?? 0);
  const todayRow = todayReport[0]?.rows?.[0]?.metricValues;
  const todayVisitors = Number(todayRow?.[0]?.value ?? 0);
  const todayPageViews = Number(todayRow?.[1]?.value ?? 0);
  const newUsers = Number(todayRow?.[2]?.value ?? 0);
  const returningUsers = Math.max(0, todayVisitors - newUsers);
  const sessions = Number(todayRow?.[3]?.value ?? 0);
  const engagedSessions = Number(todayRow?.[4]?.value ?? 0);
  const avgSessionSeconds = Math.round(Number(todayRow?.[5]?.value ?? 0));
  const engagementRate = sessions > 0 ? engagedSessions / sessions : 0;
  const bounceRate = sessions > 0 ? Math.max(0, 1 - engagementRate) : 0;
  const prevVisitors = Number(prevReport[0]?.rows?.[0]?.metricValues?.[0]?.value ?? 0);
  const prevPageViews = Number(prevReport[0]?.rows?.[0]?.metricValues?.[1]?.value ?? 0);

  const pageMap = new Map<string, PageMetric>();
  for (const row of pagesReport[0]?.rows ?? []) {
    const rawTitle = row.dimensionValues?.[0]?.value;
    const rawPath = row.dimensionValues?.[1]?.value;
    const path = !isUnset(rawPath) ? rawPath!.trim() : "/";
    const title = !isUnset(rawTitle)
      ? rawTitle!.trim()
      : path === "/"
      ? "Homepage (/)"
      : path;
    const views = Number(row.metricValues?.[0]?.value ?? 0);
    const key = `${title}::${path}`;
    const prev = pageMap.get(key);
    if (prev) {
      prev.activeUsers += views;
    } else {
      pageMap.set(key, { page: title, path, activeUsers: views });
    }
  }
  const topPages: PageMetric[] = Array.from(pageMap.values())
    .sort((a, b) => b.activeUsers - a.activeUsers)
    .slice(0, 8);

  const topCountries: CountryMetric[] = aggregateByKey(
    (countriesReport[0]?.rows ?? []).map((row) => {
      const raw = row.dimensionValues?.[0]?.value;
      const label = isUnset(raw) ? "Private / Undetected Country" : raw!.trim();
      return { key: label, value: Number(row.metricValues?.[0]?.value ?? 0) };
    }),
    100,
    (country, activeUsers) => ({ country, activeUsers })
  );

  const devices: DeviceMetric[] = aggregateByKey(
    (devicesReport[0]?.rows ?? []).map((row) => {
      const raw = row.dimensionValues?.[0]?.value;
      const label = isUnset(raw) ? "Other / Unknown" : raw!.trim();
      return { key: label, value: Number(row.metricValues?.[0]?.value ?? 0) };
    }),
    5,
    (device, activeUsers) => ({ device, activeUsers })
  );

  const topSources: SourceMetric[] = aggregateByKey(
    (sourcesReport[0]?.rows ?? []).map((row) => {
      const raw = row.dimensionValues?.[0]?.value;
      const label = isUnset(raw) ? "Unattributed / Direct" : raw!.trim();
      return { key: label, value: Number(row.metricValues?.[0]?.value ?? 0) };
    }),
    6,
    (source, sessions) => ({ source, sessions })
  );

  const topCities: CityMetric[] = aggregateByKey(
    (citiesReport[0]?.rows ?? []).map((row) => {
      const city = row.dimensionValues?.[0]?.value;
      const country = row.dimensionValues?.[1]?.value;
      const label = !isUnset(city)
        ? city!.trim()
        : !isUnset(country)
        ? `${country!.trim()} (City undetected)`
        : "Private / Undetected Location";
      return { key: label, value: Number(row.metricValues?.[0]?.value ?? 0) };
    }),
    100,
    (city, activeUsers) => ({ city, activeUsers })
  );

  const topChannels: ChannelMetric[] = (channelsReport[0]?.rows ?? []).map((row) => ({
    channel: row.dimensionValues?.[0]?.value || "Unassigned",
    sessions: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  const rawTrendMap = new Map<string, { visitors: number; pageViews: number }>();
  for (const row of dailyTrendReport[0]?.rows ?? []) {
    const dateKey = row.dimensionValues?.[0]?.value || "";
    if (!dateKey) continue;
    rawTrendMap.set(dateKey, {
      visitors: Number(row.metricValues?.[0]?.value ?? 0),
      pageViews: Number(row.metricValues?.[1]?.value ?? 0),
    });
  }
  const expectedDateKeys = expandGaDateKeys(dateRange);
  const orderedTrendKeys =
    expectedDateKeys.length > 0
      ? expectedDateKeys
      : Array.from(rawTrendMap.keys()).sort();
  const dailyTrend: DailyTrendPoint[] = orderedTrendKeys.map((date) => ({
    date,
    visitors: rawTrendMap.get(date)?.visitors ?? 0,
    pageViews: rawTrendMap.get(date)?.pageViews ?? 0,
  }));

  const rawPrevTrendMap = new Map<string, { visitors: number; pageViews: number }>();
  for (const row of prevDailyTrendReport[0]?.rows ?? []) {
    const dateKey = row.dimensionValues?.[0]?.value || "";
    if (!dateKey) continue;
    rawPrevTrendMap.set(dateKey, {
      visitors: Number(row.metricValues?.[0]?.value ?? 0),
      pageViews: Number(row.metricValues?.[1]?.value ?? 0),
    });
  }
  const expectedPrevKeys = expandGaDateKeys(prevDateRange);
  const orderedPrevKeys =
    expectedPrevKeys.length > 0
      ? expectedPrevKeys
      : Array.from(rawPrevTrendMap.keys()).sort();
  const prevDailyTrend: DailyTrendPoint[] = orderedPrevKeys.map((date) => ({
    date,
    visitors: rawPrevTrendMap.get(date)?.visitors ?? 0,
    pageViews: rawPrevTrendMap.get(date)?.pageViews ?? 0,
  }));

  const topBrowsers: BrowserMetric[] = aggregateByKey(
    (browsersReport[0]?.rows ?? []).map((row) => ({
      key: isUnset(row.dimensionValues?.[0]?.value)
        ? "Other / Unknown"
        : row.dimensionValues![0]!.value!.trim(),
      value: Number(row.metricValues?.[0]?.value ?? 0),
    })),
    5,
    (browser, activeUsers) => ({ browser, activeUsers })
  );

  const topOS: OsMetric[] = aggregateByKey(
    (osReport[0]?.rows ?? []).map((row) => ({
      key: isUnset(row.dimensionValues?.[0]?.value)
        ? "Other / Unknown"
        : row.dimensionValues![0]!.value!.trim(),
      value: Number(row.metricValues?.[0]?.value ?? 0),
    })),
    5,
    (os, activeUsers) => ({ os, activeUsers })
  );

  const topEvents: EventMetric[] = (eventsReport[0]?.rows ?? []).map((row) => ({
    eventName: row.dimensionValues?.[0]?.value || "event",
    count: Number(row.metricValues?.[0]?.value ?? 0),
    users: Number(row.metricValues?.[1]?.value ?? 0),
    keyEvents: Number(row.metricValues?.[2]?.value ?? 0),
  }));
  const totalKeyEvents = topEvents.reduce((sum, ev) => sum + (ev.keyEvents ?? 0), 0);

  const hourlyActivity: HourlyCell[] = (hourlyReport[0]?.rows ?? []).map((row) => ({
    dayOfWeek: Number(row.dimensionValues?.[0]?.value ?? 0),
    hour: Number(row.dimensionValues?.[1]?.value ?? 0),
    activeUsers: Number(row.metricValues?.[0]?.value ?? 0),
  }));

  return {
    siteId: site.id,
    siteName: site.name,
    isDemo: false,
    activeUsers,
    todayVisitors,
    todayPageViews,
    prevVisitors,
    prevPageViews,
    newUsers,
    returningUsers,
    sessions,
    engagedSessions,
    engagementRate,
    bounceRate,
    avgSessionSeconds,
    totalKeyEvents,
    topPages,
    topCountries,
    topSources,
    devices,
    topCities,
    topChannels,
    topBrowsers,
    topOS,
    topEvents,
    hourlyActivity,
    dailyTrend,
    prevDailyTrend,
    updatedAt: new Date().toISOString(),
  };
}

async function fetchAllWebsitesSnapshot(
  dateRange: { startDate: string; endDate: string } = { startDate: "today", endDate: "today" }
): Promise<AnalyticsSnapshot> {
  const sites = getConfiguredSites();
  const snapshots = await Promise.all(sites.map((s) => fetchAnalyticsSnapshot(s.id, dateRange)));

  const pageMap = new Map<string, PageMetric>();
  const countryMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();
  const deviceMap = new Map<string, number>();
  const cityMap = new Map<string, number>();
  const channelMap = new Map<string, number>();
  const trendMap = new Map<string, { visitors: number; pageViews: number }>();
  const prevTrendMap = new Map<string, { visitors: number; pageViews: number }>();
  const eventMap = new Map<string, EventMetric>();
  const hourlyMap = new Map<string, HourlyCell>();

  let activeUsers = 0;
  let todayVisitors = 0;
  let todayPageViews = 0;
  let prevVisitors = 0;
  let prevPageViews = 0;
  let newUsers = 0;
  let sessions = 0;
  let engagedSessions = 0;
  let totalSessionDurationWeighted = 0;
  let allDemo = true;

  for (const snap of snapshots) {
    if (!snap.isDemo) allDemo = false;
    activeUsers += snap.activeUsers;
    todayVisitors += snap.todayVisitors;
    todayPageViews += snap.todayPageViews;
    prevVisitors += snap.prevVisitors ?? 0;
    prevPageViews += snap.prevPageViews ?? 0;
    newUsers += snap.newUsers ?? 0;
    const snapSess = snap.sessions ?? 0;
    sessions += snapSess;
    engagedSessions += snap.engagedSessions ?? 0;
    totalSessionDurationWeighted += (snap.avgSessionSeconds ?? 0) * snapSess;

    for (const p of snap.topPages) {
      const key = `${snap.siteName}: ${p.page}::${p.path ?? ""}`;
      const prev = pageMap.get(key);
      if (prev) {
        prev.activeUsers += p.activeUsers;
      } else {
        pageMap.set(key, {
          page: `${snap.siteName}: ${p.page}`,
          path: p.path,
          activeUsers: p.activeUsers,
        });
      }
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
    for (const ct of snap.topCities ?? []) {
      cityMap.set(ct.city, (cityMap.get(ct.city) ?? 0) + ct.activeUsers);
    }
    for (const ch of snap.topChannels ?? []) {
      channelMap.set(ch.channel, (channelMap.get(ch.channel) ?? 0) + ch.sessions);
    }
    for (const pt of snap.dailyTrend ?? []) {
      const prev = trendMap.get(pt.date) ?? { visitors: 0, pageViews: 0 };
      trendMap.set(pt.date, {
        visitors: prev.visitors + pt.visitors,
        pageViews: prev.pageViews + pt.pageViews,
      });
    }
    for (const pt of snap.prevDailyTrend ?? []) {
      const prev = prevTrendMap.get(pt.date) ?? { visitors: 0, pageViews: 0 };
      prevTrendMap.set(pt.date, {
        visitors: prev.visitors + pt.visitors,
        pageViews: prev.pageViews + pt.pageViews,
      });
    }
    for (const ev of snap.topEvents ?? []) {
      const prev = eventMap.get(ev.eventName);
      if (prev) {
        prev.count += ev.count;
        prev.users += ev.users;
        prev.keyEvents = (prev.keyEvents ?? 0) + (ev.keyEvents ?? 0);
      } else {
        eventMap.set(ev.eventName, { ...ev });
      }
    }
    for (const hc of snap.hourlyActivity ?? []) {
      const key = `${hc.dayOfWeek}-${hc.hour}`;
      const prev = hourlyMap.get(key);
      if (prev) {
        prev.activeUsers += hc.activeUsers;
      } else {
        hourlyMap.set(key, { ...hc });
      }
    }
  }

  const returningUsers = Math.max(0, todayVisitors - newUsers);
  const engagementRate = sessions > 0 ? engagedSessions / sessions : 0;
  const bounceRate = sessions > 0 ? Math.max(0, 1 - engagementRate) : 0;
  const avgSessionSeconds =
    sessions > 0 ? Math.round(totalSessionDurationWeighted / sessions) : 0;

  const mergedEvents = Array.from(eventMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  const totalKeyEvents = mergedEvents.reduce((sum, ev) => sum + (ev.keyEvents ?? 0), 0);

  return {
    siteId: "all",
    siteName: "All Websites",
    isDemo: allDemo,
    activeUsers,
    todayVisitors,
    todayPageViews,
    prevVisitors,
    prevPageViews,
    newUsers,
    returningUsers,
    sessions,
    engagedSessions,
    engagementRate,
    bounceRate,
    avgSessionSeconds,
    totalKeyEvents,
    topPages: Array.from(pageMap.values())
      .sort((a, b) => b.activeUsers - a.activeUsers)
      .slice(0, 8),
    topCountries: Array.from(countryMap.entries())
      .map(([country, activeUsers]) => ({ country, activeUsers }))
      .sort((a, b) => b.activeUsers - a.activeUsers)
      .slice(0, 100),
    topSources: Array.from(sourceMap.entries())
      .map(([source, sessions]) => ({ source, sessions }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 6),
    devices: Array.from(deviceMap.entries())
      .map(([device, activeUsers]) => ({ device, activeUsers }))
      .sort((a, b) => b.activeUsers - a.activeUsers),
    topCities: Array.from(cityMap.entries())
      .map(([city, activeUsers]) => ({ city, activeUsers }))
      .sort((a, b) => b.activeUsers - a.activeUsers)
      .slice(0, 100),
    topChannels: Array.from(channelMap.entries())
      .map(([channel, sessions]) => ({ channel, sessions }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 5),
    topEvents: mergedEvents,
    hourlyActivity: Array.from(hourlyMap.values()),
    dailyTrend: Array.from(trendMap.entries())
      .map(([date, v]) => ({ date, visitors: v.visitors, pageViews: v.pageViews }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    prevDailyTrend: Array.from(prevTrendMap.entries())
      .map(([date, v]) => ({ date, visitors: v.visitors, pageViews: v.pageViews }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    siteBreakdown: snapshots.map((s) => ({
      id: s.siteId,
      name: s.siteName,
      activeUsers: s.activeUsers,
      todayVisitors: s.todayVisitors,
      todayPageViews: s.todayPageViews,
      sessions: s.sessions,
      engagementRate: s.engagementRate,
      bounceRate: s.bounceRate,
      keyEvents: s.totalKeyEvents,
    })),
    updatedAt: new Date().toISOString(),
  };
}
