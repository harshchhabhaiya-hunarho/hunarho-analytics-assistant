import {
  expandIsoDateKeys,
  getPreviousIsoDateRange,
  type IsoDateRange,
} from "./dateRange";
import {
  getAvailableMetaAccounts,
  getMetaAccessToken,
  getMetaAccountById,
  getMetaApiVersion,
  isMetaConfigured,
  type MetaAccountConfig,
} from "./metaAccounts";
import { evaluateMetaAlerts, type MetaAdAlert } from "./metaAlerts";

export interface MetaCampaignMetric {
  id: string;
  name: string;
  status: string;
  effectiveStatus: string;
  objective: string;
  dailyBudget?: number;
  lifetimeBudget?: number;
  spend: number;
  impressions: number;
  reach: number;
  frequency: number;
  clicks: number;
  linkClicks: number;
  landingPageViews: number;
  ctr: number;
  cpc: number;
  cpm: number;
  leads: number;
  purchases: number;
  results: number;
  costPerResult: number;
  purchaseValue: number;
  roas: number;
}

export interface MetaAdSetMetric {
  id: string;
  campaignId: string;
  campaignName: string;
  name: string;
  effectiveStatus: string;
  optimizationGoal: string;
  dailyBudget?: number;
  spend: number;
  impressions: number;
  reach: number;
  frequency: number;
  clicks: number;
  linkClicks: number;
  ctr: number;
  cpc: number;
  cpm: number;
  results: number;
  costPerResult: number;
  roas: number;
}

export interface MetaCreativeMetric {
  id: string;
  adName: string;
  campaignName: string;
  adSetName: string;
  effectiveStatus: string;
  title?: string;
  body?: string;
  cta?: string;
  thumbnailUrl?: string;
  spend: number;
  impressions: number;
  reach: number;
  frequency: number;
  clicks: number;
  linkClicks: number;
  ctr: number;
  cpc: number;
  results: number;
  costPerResult: number;
  roas: number;
  video3sPlays: number;
  thruPlays: number;
  hookRate: number; // 3s plays / impressions * 100
  holdRate: number; // ThruPlays / 3s plays * 100
}

export interface MetaPlatformMetric {
  platform: string;
  spend: number;
  impressions: number;
  clicks: number;
  linkClicks: number;
  results: number;
  ctr: number;
  cpc: number;
}

export interface MetaPlacementMetric {
  placement: string;
  platform: string;
  spend: number;
  impressions: number;
  clicks: number;
  results: number;
  ctr: number;
}

export interface MetaCountryMetric {
  country: string;
  spend: number;
  impressions: number;
  clicks: number;
  results: number;
}

export interface MetaDemographicMetric {
  age: string;
  gender: string;
  spend: number;
  impressions: number;
  clicks: number;
  results: number;
}

export interface MetaDeviceMetric {
  device: string;
  spend: number;
  impressions: number;
  clicks: number;
  results: number;
}

export interface MetaDailyTrendPoint {
  date: string; // YYYY-MM-DD
  spend: number;
  impressions: number;
  clicks: number;
  linkClicks: number;
  results: number;
  purchaseValue: number;
}

export interface MetaAccountSummary {
  id: string;
  name: string;
  currency: string;
  spend: number;
  impressions: number;
  clicks: number;
  results: number;
  roas: number;
}

export interface MetaBudgetPacing {
  monthlyBudget: number;
  mtdSpend: number;
  daysElapsed: number;
  daysInMonth: number;
  expectedPct: number;
  actualPct: number;
  paceDeltaPct: number;
  projectedMonthEndSpend: number;
  status: "on_track" | "over_pacing" | "under_pacing" | "exhausted";
}

export interface MetaAdsSnapshot {
  accountId: string;
  accountName: string;
  currency: string;
  isDemo: boolean;
  dateRange: IsoDateRange;
  spend: number;
  prevSpend?: number;
  mtdSpend?: number;
  budgetPacing?: MetaBudgetPacing;
  impressions: number;
  prevImpressions?: number;
  reach: number;
  frequency: number;
  clicks: number;
  prevClicks?: number;
  linkClicks: number;
  landingPageViews: number;
  ctr: number;
  prevCtr?: number;
  linkCtr: number;
  cpc: number;
  prevCpc?: number;
  cpm: number;
  leads: number;
  purchases: number;
  results: number;
  prevResults?: number;
  costPerResult: number;
  prevCostPerResult?: number;
  purchaseValue: number;
  roas: number;
  monthlyBudget?: number;
  campaigns: MetaCampaignMetric[];
  adSets: MetaAdSetMetric[];
  creatives: MetaCreativeMetric[];
  platforms: MetaPlatformMetric[];
  placements: MetaPlacementMetric[];
  topCountries: MetaCountryMetric[];
  demographics: MetaDemographicMetric[];
  devices: MetaDeviceMetric[];
  dailyTrend: MetaDailyTrendPoint[];
  alerts: MetaAdAlert[];
  accountBreakdown?: MetaAccountSummary[];
  updatedAt: string;
}

interface RawActionEntry {
  action_type?: string;
  value?: string;
}

interface RawInsightRow {
  date_start?: string;
  date_stop?: string;
  campaign_id?: string;
  campaign_name?: string;
  adset_id?: string;
  adset_name?: string;
  ad_id?: string;
  ad_name?: string;
  publisher_platform?: string;
  platform_position?: string;
  country?: string;
  age?: string;
  gender?: string;
  device_platform?: string;
  spend?: string;
  impressions?: string;
  reach?: string;
  frequency?: string;
  clicks?: string;
  inline_link_clicks?: string;
  ctr?: string;
  inline_link_click_ctr?: string;
  cpc?: string;
  cpm?: string;
  actions?: RawActionEntry[];
  action_values?: RawActionEntry[];
  purchase_roas?: RawActionEntry[];
  video_play_actions?: RawActionEntry[];
  video_thruplay_watched_actions?: RawActionEntry[];
}

interface RawCampaignMeta {
  id: string;
  name: string;
  status?: string;
  effective_status?: string;
  objective?: string;
  daily_budget?: string;
  lifetime_budget?: string;
}

interface RawAdSetMeta {
  id: string;
  name: string;
  campaign_id?: string;
  effective_status?: string;
  optimization_goal?: string;
  daily_budget?: string;
}

interface RawAdMeta {
  id: string;
  name: string;
  campaign_id?: string;
  adset_id?: string;
  effective_status?: string;
  creative?: {
    id?: string;
    title?: string;
    body?: string;
    thumbnail_url?: string;
    image_url?: string;
    call_to_action_type?: string;
  };
}

const LEAD_ACTION_PRIORITY = [
  "lead",
  "onsite_conversion.lead_grouped",
  "offsite_conversion.fb_pixel_lead",
  "onsite_web_lead",
];

const PURCHASE_ACTION_PRIORITY = [
  "omni_purchase",
  "purchase",
  "offsite_conversion.fb_pixel_purchase",
];

function pickActionMetric(entries: RawActionEntry[] | undefined, priorityList: string[]): number {
  if (!entries || entries.length === 0) return 0;
  for (const key of priorityList) {
    const match = entries.find((e) => e.action_type === key);
    if (match) {
      const val = Number(match.value ?? 0);
      if (Number.isFinite(val)) return val;
    }
  }
  return 0;
}

function parseNum(v: string | number | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function parseInsightMetrics(row: RawInsightRow | undefined) {
  if (!row) {
    return {
      spend: 0,
      impressions: 0,
      reach: 0,
      frequency: 0,
      clicks: 0,
      linkClicks: 0,
      landingPageViews: 0,
      ctr: 0,
      linkCtr: 0,
      cpc: 0,
      cpm: 0,
      leads: 0,
      purchases: 0,
      results: 0,
      costPerResult: 0,
      purchaseValue: 0,
      roas: 0,
      video3sPlays: 0,
      thruPlays: 0,
    };
  }

  const spend = parseNum(row.spend);
  const impressions = parseNum(row.impressions);
  const reach = parseNum(row.reach);
  const frequency =
    parseNum(row.frequency) || (reach > 0 ? Number((impressions / reach).toFixed(2)) : 0);
  const clicks = parseNum(row.clicks);
  const linkClicks =
    parseNum(row.inline_link_clicks) || pickActionMetric(row.actions, ["link_click"]);
  const landingPageViews = pickActionMetric(row.actions, ["landing_page_view"]);
  const ctr =
    parseNum(row.ctr) || (impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0);
  const linkCtr =
    parseNum(row.inline_link_click_ctr) ||
    (impressions > 0 ? Number(((linkClicks / impressions) * 100).toFixed(2)) : 0);
  const cpc = parseNum(row.cpc) || (clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0);
  const cpm =
    parseNum(row.cpm) || (impressions > 0 ? Number(((spend / impressions) * 1000).toFixed(2)) : 0);

  const leads = pickActionMetric(row.actions, LEAD_ACTION_PRIORITY);
  const purchases = pickActionMetric(row.actions, PURCHASE_ACTION_PRIORITY);
  const results = leads + purchases > 0 ? leads + purchases : landingPageViews;
  const costPerResult = results > 0 ? Number((spend / results).toFixed(2)) : 0;

  const purchaseValue = pickActionMetric(row.action_values, PURCHASE_ACTION_PRIORITY);
  const roasFromApi = pickActionMetric(row.purchase_roas, ["omni_purchase", "purchase"]);
  const roas =
    roasFromApi > 0
      ? Number(roasFromApi.toFixed(2))
      : spend > 0 && purchaseValue > 0
        ? Number((purchaseValue / spend).toFixed(2))
        : 0;

  const video3sPlays =
    pickActionMetric(row.video_play_actions, ["video_view"]) ||
    pickActionMetric(row.actions, ["video_view"]);
  const thruPlays = pickActionMetric(row.video_thruplay_watched_actions, ["video_view"]);

  return {
    spend,
    impressions,
    reach,
    frequency,
    clicks,
    linkClicks,
    landingPageViews,
    ctr,
    linkCtr,
    cpc,
    cpm,
    leads,
    purchases,
    results,
    costPerResult,
    purchaseValue,
    roas,
    video3sPlays,
    thruPlays,
  };
}

const INSIGHT_FIELDS = [
  "spend",
  "impressions",
  "reach",
  "frequency",
  "clicks",
  "inline_link_clicks",
  "ctr",
  "inline_link_click_ctr",
  "cpc",
  "cpm",
  "actions",
  "action_values",
  "purchase_roas",
  "video_play_actions",
  "video_thruplay_watched_actions",
].join(",");

async function metaGraphGet<T>(
  path: string,
  params: Record<string, string>,
  token: string
): Promise<T[]> {
  const version = getMetaApiVersion();
  const url = new URL(`https://graph.facebook.com/${version}/${path}`);
  url.searchParams.set("access_token", token);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString(), {
    method: "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Meta Graph API ${res.status} on ${path}: ${body.slice(0, 300)}`);
  }

  const json = (await res.json()) as { data?: T[] };
  return Array.isArray(json.data) ? json.data : [];
}

function formatPlatformLabel(raw?: string): string {
  const p = (raw ?? "").toLowerCase();
  if (p === "facebook") return "Facebook";
  if (p === "instagram") return "Instagram";
  if (p === "audience_network") return "Audience Network";
  if (p === "messenger") return "Messenger";
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : "Other";
}

function formatPlacementLabel(raw?: string): string {
  return (raw ?? "feed")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function formatDeviceLabel(raw?: string): string {
  const d = (raw ?? "").toLowerCase();
  if (d === "mobile_app") return "Mobile App";
  if (d === "mobile_web") return "Mobile Web";
  if (d === "desktop") return "Desktop";
  return raw || "Other";
}

function computeBudgetPacing(
  mtdSpend: number,
  monthlyBudget?: number
): MetaBudgetPacing | undefined {
  if (!monthlyBudget || monthlyBudget <= 0) return undefined;
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysElapsed = Math.max(1, now.getDate());
  const expectedPct = Number(((daysElapsed / daysInMonth) * 100).toFixed(1));
  const actualPct = Number(((mtdSpend / monthlyBudget) * 100).toFixed(1));
  const paceDeltaPct = Number((actualPct - expectedPct).toFixed(1));
  const projectedMonthEndSpend = Number(((mtdSpend / daysElapsed) * daysInMonth).toFixed(2));
  const status: MetaBudgetPacing["status"] =
    actualPct >= 95
      ? "exhausted"
      : paceDeltaPct >= 12
        ? "over_pacing"
        : paceDeltaPct <= -15
          ? "under_pacing"
          : "on_track";
  return {
    monthlyBudget,
    mtdSpend: Number(mtdSpend.toFixed(2)),
    daysElapsed,
    daysInMonth,
    expectedPct,
    actualPct,
    paceDeltaPct,
    projectedMonthEndSpend,
    status,
  };
}

function buildDemoSnapshot(
  account: MetaAccountConfig,
  dateRange: IsoDateRange
): MetaAdsSnapshot {
  const dateKeys = expandIsoDateKeys(dateRange);
  const days = Math.max(dateKeys.length, 1);
  const factor = account.id.includes("avgc") ? 0.65 : 1.0;

  const dailyTrend: MetaDailyTrendPoint[] = dateKeys.map((date, idx) => {
    const wave = 0.82 + ((idx * 37) % 35) / 100;
    const spend = Number((4200 * factor * wave).toFixed(2));
    const impressions = Math.round(28500 * factor * wave);
    const clicks = Math.round(540 * factor * wave);
    const linkClicks = Math.round(clicks * 0.78);
    const results = Math.max(1, Math.round(24 * factor * wave));
    const purchaseValue = Number((results * 620 * wave).toFixed(2));
    return { date, spend, impressions, clicks, linkClicks, results, purchaseValue };
  });

  const spend = Number(dailyTrend.reduce((a, d) => a + d.spend, 0).toFixed(2));
  const impressions = dailyTrend.reduce((a, d) => a + d.impressions, 0);
  const clicks = dailyTrend.reduce((a, d) => a + d.clicks, 0);
  const linkClicks = dailyTrend.reduce((a, d) => a + d.linkClicks, 0);
  const results = dailyTrend.reduce((a, d) => a + d.results, 0);
  const purchaseValue = Number(dailyTrend.reduce((a, d) => a + d.purchaseValue, 0).toFixed(2));
  const reach = Math.round(impressions / 1.92);
  const frequency = reach > 0 ? Number((impressions / reach).toFixed(2)) : 0;
  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
  const linkCtr = impressions > 0 ? Number(((linkClicks / impressions) * 100).toFixed(2)) : 0;
  const cpc = clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0;
  const cpm = impressions > 0 ? Number(((spend / impressions) * 1000).toFixed(2)) : 0;
  const costPerResult = results > 0 ? Number((spend / results).toFixed(2)) : 0;
  const roas = spend > 0 ? Number((purchaseValue / spend).toFixed(2)) : 0;

  const campaigns: MetaCampaignMetric[] = [
    {
      id: `${account.id}-camp-1`,
      name: `${account.name} — Lead Gen (Reels & Stories)`,
      status: "ACTIVE",
      effectiveStatus: "ACTIVE",
      objective: "OUTCOME_LEADS",
      dailyBudget: Math.round(2500 * factor),
      spend: Number((spend * 0.48).toFixed(2)),
      impressions: Math.round(impressions * 0.46),
      reach: Math.round(reach * 0.44),
      frequency: 2.01,
      clicks: Math.round(clicks * 0.52),
      linkClicks: Math.round(linkClicks * 0.54),
      landingPageViews: Math.round(linkClicks * 0.44),
      ctr: Number((ctr * 1.13).toFixed(2)),
      cpc: Number((cpc * 0.92).toFixed(2)),
      cpm: Number((cpm * 1.04).toFixed(2)),
      leads: Math.round(results * 0.58),
      purchases: 0,
      results: Math.round(results * 0.58),
      costPerResult: Number(((spend * 0.48) / Math.max(1, Math.round(results * 0.58))).toFixed(2)),
      purchaseValue: Number((purchaseValue * 0.52).toFixed(2)),
      roas: Number(((purchaseValue * 0.52) / Math.max(1, spend * 0.48)).toFixed(2)),
    },
    {
      id: `${account.id}-camp-2`,
      name: `${account.name} — Career Workshop Conversions`,
      status: "ACTIVE",
      effectiveStatus: "ACTIVE",
      objective: "OUTCOME_SALES",
      dailyBudget: Math.round(1800 * factor),
      spend: Number((spend * 0.34).toFixed(2)),
      impressions: Math.round(impressions * 0.32),
      reach: Math.round(reach * 0.31),
      frequency: 2.15,
      clicks: Math.round(clicks * 0.33),
      linkClicks: Math.round(linkClicks * 0.31),
      landingPageViews: Math.round(linkClicks * 0.26),
      ctr: Number((ctr * 1.02).toFixed(2)),
      cpc: Number((cpc * 1.03).toFixed(2)),
      cpm: Number((cpm * 1.06).toFixed(2)),
      leads: Math.round(results * 0.22),
      purchases: Math.round(results * 0.14),
      results: Math.round(results * 0.36),
      costPerResult: Number(((spend * 0.34) / Math.max(1, Math.round(results * 0.36))).toFixed(2)),
      purchaseValue: Number((purchaseValue * 0.42).toFixed(2)),
      roas: Number(((purchaseValue * 0.42) / Math.max(1, spend * 0.34)).toFixed(2)),
    },
    {
      id: `${account.id}-camp-3`,
      name: `${account.name} — Retargeting Warm Visitors`,
      status: "ACTIVE",
      effectiveStatus: "ACTIVE",
      objective: "OUTCOME_TRAFFIC",
      dailyBudget: Math.round(800 * factor),
      spend: Number((spend * 0.18).toFixed(2)),
      impressions: Math.round(impressions * 0.22),
      reach: Math.round(reach * 0.14),
      frequency: 3.35,
      clicks: Math.round(clicks * 0.15),
      linkClicks: Math.round(linkClicks * 0.15),
      landingPageViews: Math.round(linkClicks * 0.12),
      ctr: 0.78,
      cpc: Number((cpc * 1.2).toFixed(2)),
      cpm: Number((cpm * 0.82).toFixed(2)),
      leads: Math.max(0, results - Math.round(results * 0.58) - Math.round(results * 0.36)),
      purchases: 0,
      results: Math.max(0, results - Math.round(results * 0.58) - Math.round(results * 0.36)),
      costPerResult: Number(
        (
          (spend * 0.18) /
          Math.max(1, results - Math.round(results * 0.58) - Math.round(results * 0.36))
        ).toFixed(2)
      ),
      purchaseValue: Number((purchaseValue * 0.06).toFixed(2)),
      roas: Number(((purchaseValue * 0.06) / Math.max(1, spend * 0.18)).toFixed(2)),
    },
  ];

  const adSets: MetaAdSetMetric[] = [
    {
      id: `${account.id}-as-1`,
      campaignId: campaigns[0].id,
      campaignName: campaigns[0].name,
      name: "Broad 18-32 • India Tier 1 Cities",
      effectiveStatus: "ACTIVE",
      optimizationGoal: "LEAD_GENERATION",
      dailyBudget: Math.round(1500 * factor),
      spend: Number((spend * 0.31).toFixed(2)),
      impressions: Math.round(impressions * 0.3),
      reach: Math.round(reach * 0.29),
      frequency: 1.98,
      clicks: Math.round(clicks * 0.34),
      linkClicks: Math.round(linkClicks * 0.35),
      ctr: Number((ctr * 1.15).toFixed(2)),
      cpc: Number((cpc * 0.91).toFixed(2)),
      cpm: Number((cpm * 1.03).toFixed(2)),
      results: Math.round(results * 0.41),
      costPerResult: Number(((spend * 0.31) / Math.max(1, Math.round(results * 0.41))).toFixed(2)),
      roas: 2.85,
    },
    {
      id: `${account.id}-as-2`,
      campaignId: campaigns[1].id,
      campaignName: campaigns[1].name,
      name: "Lookalike 2% • Past Course Enrollees",
      effectiveStatus: "ACTIVE",
      optimizationGoal: "OFFSITE_CONVERSIONS",
      dailyBudget: Math.round(1200 * factor),
      spend: Number((spend * 0.28).toFixed(2)),
      impressions: Math.round(impressions * 0.26),
      reach: Math.round(reach * 0.24),
      frequency: 2.12,
      clicks: Math.round(clicks * 0.29),
      linkClicks: Math.round(linkClicks * 0.28),
      ctr: Number((ctr * 1.09).toFixed(2)),
      cpc: Number((cpc * 0.96).toFixed(2)),
      cpm: Number((cpm * 1.07).toFixed(2)),
      results: Math.round(results * 0.35),
      costPerResult: Number(((spend * 0.28) / Math.max(1, Math.round(results * 0.35))).toFixed(2)),
      roas: 3.12,
    },
    {
      id: `${account.id}-as-3`,
      campaignId: campaigns[2].id,
      campaignName: campaigns[2].name,
      name: "Website Visitors 30d + IG Engagers",
      effectiveStatus: "LEARNING_LIMITED",
      optimizationGoal: "LANDING_PAGE_VIEWS",
      dailyBudget: Math.round(600 * factor),
      spend: Number((spend * 0.18).toFixed(2)),
      impressions: Math.round(impressions * 0.22),
      reach: Math.round(reach * 0.14),
      frequency: 3.35,
      clicks: Math.round(clicks * 0.15),
      linkClicks: Math.round(linkClicks * 0.15),
      ctr: 0.78,
      cpc: Number((cpc * 1.2).toFixed(2)),
      cpm: Number((cpm * 0.82).toFixed(2)),
      results: Math.max(1, Math.round(results * 0.08)),
      costPerResult: Number(((spend * 0.18) / Math.max(1, Math.round(results * 0.08))).toFixed(2)),
      roas: 1.15,
    },
  ];

  const creatives: MetaCreativeMetric[] = [
    {
      id: `${account.id}-cr-1`,
      adName: "Reel — Student Portfolio Transformation (15s)",
      campaignName: campaigns[0].name,
      adSetName: adSets[0].name,
      effectiveStatus: "ACTIVE",
      title: "Launch Your Creative Tech Career",
      body: "Hands-on studio mentorship, live portfolio reviews, and placement prep.",
      cta: "LEARN_MORE",
      spend: Number((spend * 0.41).toFixed(2)),
      impressions: Math.round(impressions * 0.39),
      reach: Math.round(reach * 0.38),
      frequency: 1.96,
      clicks: Math.round(clicks * 0.46),
      linkClicks: Math.round(linkClicks * 0.47),
      ctr: Number((ctr * 1.18).toFixed(2)),
      cpc: Number((cpc * 0.89).toFixed(2)),
      results: Math.round(results * 0.52),
      costPerResult: Number(((spend * 0.41) / Math.max(1, Math.round(results * 0.52))).toFixed(2)),
      roas: 3.24,
      video3sPlays: Math.round(impressions * 0.39 * 0.34),
      thruPlays: Math.round(impressions * 0.39 * 0.11),
      hookRate: 34.0,
      holdRate: 32.4,
    },
    {
      id: `${account.id}-cr-2`,
      adName: "Carousel — 5 Studio Labs & Mentors",
      campaignName: campaigns[1].name,
      adSetName: adSets[1].name,
      effectiveStatus: "ACTIVE",
      title: "Inside Hunarho AVGC Lab",
      body: "See real projects built by our cohort in 12 weeks.",
      cta: "SIGN_UP",
      spend: Number((spend * 0.35).toFixed(2)),
      impressions: Math.round(impressions * 0.35),
      reach: Math.round(reach * 0.34),
      frequency: 2.08,
      clicks: Math.round(clicks * 0.35),
      linkClicks: Math.round(linkClicks * 0.34),
      ctr: Number(ctr.toFixed(2)),
      cpc: Number(cpc.toFixed(2)),
      results: Math.round(results * 0.36),
      costPerResult: Number(((spend * 0.35) / Math.max(1, Math.round(results * 0.36))).toFixed(2)),
      roas: 2.71,
      video3sPlays: 0,
      thruPlays: 0,
      hookRate: 0,
      holdRate: 0,
    },
    {
      id: `${account.id}-cr-3`,
      adName: "Static — Early Bird Cohort Banner",
      campaignName: campaigns[2].name,
      adSetName: adSets[2].name,
      effectiveStatus: "ACTIVE",
      title: "Seats Closing Soon",
      body: "Reserve your seat for the upcoming batch.",
      cta: "APPLY_NOW",
      spend: Number((spend * 0.24).toFixed(2)),
      impressions: Math.round(impressions * 0.26),
      reach: Math.round(reach * 0.17),
      frequency: 3.25,
      clicks: Math.round(clicks * 0.19),
      linkClicks: Math.round(linkClicks * 0.19),
      ctr: 0.79,
      cpc: Number((cpc * 1.24).toFixed(2)),
      results: Math.max(1, Math.round(results * 0.12)),
      costPerResult: Number(((spend * 0.24) / Math.max(1, Math.round(results * 0.12))).toFixed(2)),
      roas: 1.42,
      video3sPlays: 0,
      thruPlays: 0,
      hookRate: 0,
      holdRate: 0,
    },
  ];

  const platforms: MetaPlatformMetric[] = [
    {
      platform: "Instagram",
      spend: Number((spend * 0.56).toFixed(2)),
      impressions: Math.round(impressions * 0.54),
      clicks: Math.round(clicks * 0.59),
      linkClicks: Math.round(linkClicks * 0.6),
      results: Math.round(results * 0.62),
      ctr: Number((ctr * 1.09).toFixed(2)),
      cpc: Number((cpc * 0.95).toFixed(2)),
    },
    {
      platform: "Facebook",
      spend: Number((spend * 0.37).toFixed(2)),
      impressions: Math.round(impressions * 0.38),
      clicks: Math.round(clicks * 0.35),
      linkClicks: Math.round(linkClicks * 0.34),
      results: Math.round(results * 0.34),
      ctr: Number((ctr * 0.92).toFixed(2)),
      cpc: Number((cpc * 1.06).toFixed(2)),
    },
    {
      platform: "Audience Network",
      spend: Number((spend * 0.07).toFixed(2)),
      impressions: Math.round(impressions * 0.08),
      clicks: Math.round(clicks * 0.06),
      linkClicks: Math.round(linkClicks * 0.06),
      results: Math.max(0, results - Math.round(results * 0.62) - Math.round(results * 0.34)),
      ctr: Number((ctr * 0.75).toFixed(2)),
      cpc: Number((cpc * 1.17).toFixed(2)),
    },
  ];

  const placements: MetaPlacementMetric[] = [
    {
      placement: "Instagram Reels",
      platform: "Instagram",
      spend: Number((spend * 0.34).toFixed(2)),
      impressions: Math.round(impressions * 0.33),
      clicks: Math.round(clicks * 0.39),
      results: Math.round(results * 0.41),
      ctr: Number((ctr * 1.18).toFixed(2)),
    },
    {
      placement: "Instagram Stories",
      platform: "Instagram",
      spend: Number((spend * 0.22).toFixed(2)),
      impressions: Math.round(impressions * 0.21),
      clicks: Math.round(clicks * 0.2),
      results: Math.round(results * 0.21),
      ctr: Number((ctr * 0.95).toFixed(2)),
    },
    {
      placement: "Facebook Feed",
      platform: "Facebook",
      spend: Number((spend * 0.27).toFixed(2)),
      impressions: Math.round(impressions * 0.28),
      clicks: Math.round(clicks * 0.26),
      results: Math.round(results * 0.26),
      ctr: Number((ctr * 0.93).toFixed(2)),
    },
    {
      placement: "Facebook Reels",
      platform: "Facebook",
      spend: Number((spend * 0.1).toFixed(2)),
      impressions: Math.round(impressions * 0.1),
      clicks: Math.round(clicks * 0.09),
      results: Math.round(results * 0.08),
      ctr: Number((ctr * 0.9).toFixed(2)),
    },
  ];

  const topCountries: MetaCountryMetric[] = [
    {
      country: "India",
      spend: Number((spend * 0.84).toFixed(2)),
      impressions: Math.round(impressions * 0.86),
      clicks: Math.round(clicks * 0.87),
      results: Math.round(results * 0.89),
    },
    {
      country: "United Arab Emirates",
      spend: Number((spend * 0.09).toFixed(2)),
      impressions: Math.round(impressions * 0.07),
      clicks: Math.round(clicks * 0.07),
      results: Math.round(results * 0.06),
    },
    {
      country: "United Kingdom",
      spend: Number((spend * 0.04).toFixed(2)),
      impressions: Math.round(impressions * 0.04),
      clicks: Math.round(clicks * 0.04),
      results: Math.round(results * 0.03),
    },
    {
      country: "United States",
      spend: Number((spend * 0.03).toFixed(2)),
      impressions: Math.round(impressions * 0.03),
      clicks: Math.round(clicks * 0.02),
      results: Math.max(0, results - Math.round(results * 0.98)),
    },
  ];

  const demographics: MetaDemographicMetric[] = [
    {
      age: "18-24",
      gender: "male",
      spend: Number((spend * 0.29).toFixed(2)),
      impressions: Math.round(impressions * 0.31),
      clicks: Math.round(clicks * 0.33),
      results: Math.round(results * 0.34),
    },
    {
      age: "18-24",
      gender: "female",
      spend: Number((spend * 0.24).toFixed(2)),
      impressions: Math.round(impressions * 0.25),
      clicks: Math.round(clicks * 0.27),
      results: Math.round(results * 0.28),
    },
    {
      age: "25-34",
      gender: "male",
      spend: Number((spend * 0.25).toFixed(2)),
      impressions: Math.round(impressions * 0.23),
      clicks: Math.round(clicks * 0.22),
      results: Math.round(results * 0.22),
    },
    {
      age: "25-34",
      gender: "female",
      spend: Number((spend * 0.16).toFixed(2)),
      impressions: Math.round(impressions * 0.15),
      clicks: Math.round(clicks * 0.13),
      results: Math.round(results * 0.12),
    },
    {
      age: "35-44",
      gender: "male",
      spend: Number((spend * 0.06).toFixed(2)),
      impressions: Math.round(impressions * 0.06),
      clicks: Math.round(clicks * 0.05),
      results: Math.max(0, results - Math.round(results * 0.96)),
    },
  ];

  const devices: MetaDeviceMetric[] = [
    {
      device: "Mobile App",
      spend: Number((spend * 0.86).toFixed(2)),
      impressions: Math.round(impressions * 0.87),
      clicks: Math.round(clicks * 0.88),
      results: Math.round(results * 0.89),
    },
    {
      device: "Mobile Web",
      spend: Number((spend * 0.09).toFixed(2)),
      impressions: Math.round(impressions * 0.08),
      clicks: Math.round(clicks * 0.08),
      results: Math.round(results * 0.07),
    },
    {
      device: "Desktop",
      spend: Number((spend * 0.05).toFixed(2)),
      impressions: Math.round(impressions * 0.05),
      clicks: Math.round(clicks * 0.04),
      results: Math.max(0, results - Math.round(results * 0.96)),
    },
  ];

  const prevSpend = Number((spend * (days > 1 ? 0.91 : 0.94)).toFixed(2));
  const prevImpressions = Math.round(impressions * 0.9);
  const prevClicks = Math.round(clicks * 0.88);
  const prevResults = Math.round(results * 0.86);
  const prevCtr = prevImpressions > 0 ? Number(((prevClicks / prevImpressions) * 100).toFixed(2)) : 0;
  const prevCpc = prevClicks > 0 ? Number((prevSpend / prevClicks).toFixed(2)) : 0;
  const prevCostPerResult = prevResults > 0 ? Number((prevSpend / prevResults).toFixed(2)) : 0;

  const now = new Date();
  const mtdSpend = Number((4200 * factor * Math.max(1, now.getDate())).toFixed(2));
  const budgetPacing = computeBudgetPacing(mtdSpend, account.monthlyBudget);

  const alerts = evaluateMetaAlerts({
    spend,
    prevSpend,
    results,
    ctr,
    cpc,
    prevCpc,
    frequency,
    currency: account.currency,
    monthlyBudget: account.monthlyBudget,
    mtdSpend,
    paceDeltaPct: budgetPacing?.paceDeltaPct,
    campaigns: campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      spend: c.spend,
      results: c.results,
      ctr: c.ctr,
      frequency: c.frequency,
    })),
    adSets: adSets.map((a) => ({
      id: a.id,
      name: a.name,
      effectiveStatus: a.effectiveStatus,
      spend: a.spend,
    })),
  });

  return {
    accountId: account.id,
    accountName: account.name,
    currency: account.currency,
    isDemo: true,
    dateRange,
    spend,
    prevSpend,
    mtdSpend,
    budgetPacing,
    impressions,
    prevImpressions,
    reach,
    frequency,
    clicks,
    prevClicks,
    linkClicks,
    landingPageViews: Math.round(linkClicks * 0.81),
    ctr,
    prevCtr,
    linkCtr,
    cpc,
    prevCpc,
    cpm,
    leads: Math.round(results * 0.82),
    purchases: Math.max(0, results - Math.round(results * 0.82)),
    results,
    prevResults,
    costPerResult,
    prevCostPerResult,
    purchaseValue,
    roas,
    monthlyBudget: account.monthlyBudget,
    campaigns,
    adSets,
    creatives,
    platforms,
    placements,
    topCountries,
    demographics,
    devices,
    dailyTrend,
    alerts,
    updatedAt: new Date().toISOString(),
  };
}

async function fetchSingleMetaAccountSnapshot(
  account: MetaAccountConfig,
  dateRange: IsoDateRange
): Promise<MetaAdsSnapshot> {
  const token = getMetaAccessToken();
  if (!token || !isMetaConfigured() || account.accountId.startsWith("act_demo_")) {
    return buildDemoSnapshot(account, dateRange);
  }

  const timeRangeJson = JSON.stringify(dateRange);
  const prevRange = getPreviousIsoDateRange(dateRange);
  const prevTimeRangeJson = JSON.stringify(prevRange);
  const actPath = account.accountId;

  const [
    acctRows,
    prevAcctRows,
    dailyRows,
    campaignMetaRows,
    campaignInsightRows,
    adSetMetaRows,
    adSetInsightRows,
    adMetaRows,
    adInsightRows,
    platformRows,
    placementRows,
    countryRows,
    demoRows,
    deviceRows,
    mtdRows,
  ] = await Promise.all([
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      { time_range: timeRangeJson, fields: INSIGHT_FIELDS, level: "account" },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      { time_range: prevTimeRangeJson, fields: INSIGHT_FIELDS, level: "account" },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      {
        time_range: timeRangeJson,
        fields: INSIGHT_FIELDS,
        level: "account",
        time_increment: "1",
        limit: "400",
      },
      token
    ),
    metaGraphGet<RawCampaignMeta>(
      `${actPath}/campaigns`,
      {
        fields: "id,name,status,effective_status,objective,daily_budget,lifetime_budget",
        limit: "100",
      },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      {
        time_range: timeRangeJson,
        fields: `campaign_id,campaign_name,${INSIGHT_FIELDS}`,
        level: "campaign",
        limit: "100",
      },
      token
    ),
    metaGraphGet<RawAdSetMeta>(
      `${actPath}/adsets`,
      {
        fields: "id,name,campaign_id,effective_status,optimization_goal,daily_budget",
        limit: "150",
      },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      {
        time_range: timeRangeJson,
        fields: `campaign_id,campaign_name,adset_id,adset_name,${INSIGHT_FIELDS}`,
        level: "adset",
        limit: "150",
      },
      token
    ),
    metaGraphGet<RawAdMeta>(
      `${actPath}/ads`,
      {
        fields:
          "id,name,campaign_id,adset_id,effective_status,creative{id,title,body,thumbnail_url,image_url,call_to_action_type}",
        limit: "150",
      },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      {
        time_range: timeRangeJson,
        fields: `campaign_name,adset_name,ad_id,ad_name,${INSIGHT_FIELDS}`,
        level: "ad",
        limit: "150",
      },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      {
        time_range: timeRangeJson,
        fields: INSIGHT_FIELDS,
        breakdowns: "publisher_platform",
        limit: "25",
      },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      {
        time_range: timeRangeJson,
        fields: INSIGHT_FIELDS,
        breakdowns: "publisher_platform,platform_position",
        limit: "30",
      },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      {
        time_range: timeRangeJson,
        fields: INSIGHT_FIELDS,
        breakdowns: "country",
        limit: "40",
      },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      {
        time_range: timeRangeJson,
        fields: INSIGHT_FIELDS,
        breakdowns: "age,gender",
        limit: "50",
      },
      token
    ),
    metaGraphGet<RawInsightRow>(
      `${actPath}/insights`,
      {
        time_range: timeRangeJson,
        fields: INSIGHT_FIELDS,
        breakdowns: "device_platform",
        limit: "20",
      },
      token
    ),
    account.monthlyBudget
      ? metaGraphGet<RawInsightRow>(
          `${actPath}/insights`,
          {
            date_preset: "this_month",
            fields: "spend",
            level: "account",
          },
          token
        )
      : Promise.resolve([] as RawInsightRow[]),
  ]);

  const curr = parseInsightMetrics(acctRows[0]);
  const prev = parseInsightMetrics(prevAcctRows[0]);

  const dailyByDate = new Map<string, MetaDailyTrendPoint>();
  for (const row of dailyRows) {
    const d = row.date_start ?? "";
    if (!d) continue;
    const m = parseInsightMetrics(row);
    dailyByDate.set(d, {
      date: d,
      spend: m.spend,
      impressions: m.impressions,
      clicks: m.clicks,
      linkClicks: m.linkClicks,
      results: m.results,
      purchaseValue: m.purchaseValue,
    });
  }

  const expandedKeys = expandIsoDateKeys(dateRange);
  const dailyTrend: MetaDailyTrendPoint[] =
    expandedKeys.length > 0
      ? expandedKeys.map(
          (date) =>
            dailyByDate.get(date) ?? {
              date,
              spend: 0,
              impressions: 0,
              clicks: 0,
              linkClicks: 0,
              results: 0,
              purchaseValue: 0,
            }
        )
      : Array.from(dailyByDate.values()).sort((a, b) => a.date.localeCompare(b.date));

  const campaignMetaMap = new Map(campaignMetaRows.map((c) => [c.id, c]));
  const campaigns: MetaCampaignMetric[] = campaignInsightRows
    .map((row) => {
      const id = row.campaign_id ?? row.campaign_name ?? "";
      const meta = campaignMetaMap.get(id);
      const m = parseInsightMetrics(row);
      return {
        id,
        name: row.campaign_name ?? meta?.name ?? "Unnamed Campaign",
        status: meta?.status ?? "ACTIVE",
        effectiveStatus: meta?.effective_status ?? "ACTIVE",
        objective: meta?.objective ?? "OUTCOME_TRAFFIC",
        dailyBudget: meta?.daily_budget ? Number(meta.daily_budget) / 100 : undefined,
        lifetimeBudget: meta?.lifetime_budget ? Number(meta.lifetime_budget) / 100 : undefined,
        spend: m.spend,
        impressions: m.impressions,
        reach: m.reach,
        frequency: m.frequency,
        clicks: m.clicks,
        linkClicks: m.linkClicks,
        landingPageViews: m.landingPageViews,
        ctr: m.ctr,
        cpc: m.cpc,
        cpm: m.cpm,
        leads: m.leads,
        purchases: m.purchases,
        results: m.results,
        costPerResult: m.costPerResult,
        purchaseValue: m.purchaseValue,
        roas: m.roas,
      };
    })
    .sort((a, b) => b.spend - a.spend);

  const adSetMetaMap = new Map(adSetMetaRows.map((a) => [a.id, a]));
  const adSets: MetaAdSetMetric[] = adSetInsightRows
    .map((row) => {
      const id = row.adset_id ?? row.adset_name ?? "";
      const meta = adSetMetaMap.get(id);
      const m = parseInsightMetrics(row);
      return {
        id,
        campaignId: row.campaign_id ?? meta?.campaign_id ?? "",
        campaignName: row.campaign_name ?? "",
        name: row.adset_name ?? meta?.name ?? "Unnamed Ad Set",
        effectiveStatus: meta?.effective_status ?? "ACTIVE",
        optimizationGoal: meta?.optimization_goal ?? "",
        dailyBudget: meta?.daily_budget ? Number(meta.daily_budget) / 100 : undefined,
        spend: m.spend,
        impressions: m.impressions,
        reach: m.reach,
        frequency: m.frequency,
        clicks: m.clicks,
        linkClicks: m.linkClicks,
        ctr: m.ctr,
        cpc: m.cpc,
        cpm: m.cpm,
        results: m.results,
        costPerResult: m.costPerResult,
        roas: m.roas,
      };
    })
    .sort((a, b) => b.spend - a.spend);

  const adMetaMap = new Map(adMetaRows.map((a) => [a.id, a]));
  const creatives: MetaCreativeMetric[] = adInsightRows
    .map((row) => {
      const id = row.ad_id ?? row.ad_name ?? "";
      const meta = adMetaMap.get(id);
      const m = parseInsightMetrics(row);
      const hookRate =
        m.impressions > 0 && m.video3sPlays > 0
          ? Number(((m.video3sPlays / m.impressions) * 100).toFixed(1))
          : 0;
      const holdRate =
        m.video3sPlays > 0 && m.thruPlays > 0
          ? Number(((m.thruPlays / m.video3sPlays) * 100).toFixed(1))
          : 0;
      return {
        id,
        adName: row.ad_name ?? meta?.name ?? "Unnamed Ad",
        campaignName: row.campaign_name ?? "",
        adSetName: row.adset_name ?? "",
        effectiveStatus: meta?.effective_status ?? "ACTIVE",
        title: meta?.creative?.title,
        body: meta?.creative?.body,
        cta: meta?.creative?.call_to_action_type,
        thumbnailUrl: meta?.creative?.image_url || meta?.creative?.thumbnail_url,
        spend: m.spend,
        impressions: m.impressions,
        reach: m.reach,
        frequency: m.frequency,
        clicks: m.clicks,
        linkClicks: m.linkClicks,
        ctr: m.ctr,
        cpc: m.cpc,
        results: m.results,
        costPerResult: m.costPerResult,
        roas: m.roas,
        video3sPlays: m.video3sPlays,
        thruPlays: m.thruPlays,
        hookRate,
        holdRate,
      };
    })
    .sort((a, b) => b.spend - a.spend);

  const platforms: MetaPlatformMetric[] = platformRows
    .map((row) => {
      const m = parseInsightMetrics(row);
      return {
        platform: formatPlatformLabel(row.publisher_platform),
        spend: m.spend,
        impressions: m.impressions,
        clicks: m.clicks,
        linkClicks: m.linkClicks,
        results: m.results,
        ctr: m.ctr,
        cpc: m.cpc,
      };
    })
    .sort((a, b) => b.spend - a.spend);

  const placements: MetaPlacementMetric[] = placementRows
    .map((row) => {
      const m = parseInsightMetrics(row);
      const platform = formatPlatformLabel(row.publisher_platform);
      const pos = formatPlacementLabel(row.platform_position);
      return {
        placement: `${platform} ${pos}`,
        platform,
        spend: m.spend,
        impressions: m.impressions,
        clicks: m.clicks,
        results: m.results,
        ctr: m.ctr,
      };
    })
    .sort((a, b) => b.spend - a.spend);

  const regionDisplay = new Intl.DisplayNames(["en"], { type: "region" });
  const topCountries: MetaCountryMetric[] = countryRows
    .map((row) => {
      const m = parseInsightMetrics(row);
      const code = (row.country ?? "").toUpperCase();
      let countryName = code || "Unknown";
      try {
        if (code.length === 2) {
          countryName = regionDisplay.of(code) ?? code;
        }
      } catch {
        countryName = code;
      }
      return {
        country: countryName,
        spend: m.spend,
        impressions: m.impressions,
        clicks: m.clicks,
        results: m.results,
      };
    })
    .sort((a, b) => b.spend - a.spend);

  const demographics: MetaDemographicMetric[] = demoRows
    .map((row) => {
      const m = parseInsightMetrics(row);
      return {
        age: row.age ?? "Unknown",
        gender: row.gender ?? "unknown",
        spend: m.spend,
        impressions: m.impressions,
        clicks: m.clicks,
        results: m.results,
      };
    })
    .sort((a, b) => b.spend - a.spend);

  const devices: MetaDeviceMetric[] = deviceRows
    .map((row) => {
      const m = parseInsightMetrics(row);
      return {
        device: formatDeviceLabel(row.device_platform),
        spend: m.spend,
        impressions: m.impressions,
        clicks: m.clicks,
        results: m.results,
      };
    })
    .sort((a, b) => b.spend - a.spend);

  const mtdSpend =
    mtdRows.length > 0 ? parseNum(mtdRows[0]?.spend) : curr.spend;
  const budgetPacing = computeBudgetPacing(mtdSpend, account.monthlyBudget);

  const alerts = evaluateMetaAlerts({
    spend: curr.spend,
    prevSpend: prev.spend,
    results: curr.results,
    ctr: curr.ctr,
    cpc: curr.cpc,
    prevCpc: prev.cpc,
    frequency: curr.frequency,
    currency: account.currency,
    monthlyBudget: account.monthlyBudget,
    mtdSpend,
    paceDeltaPct: budgetPacing?.paceDeltaPct,
    campaigns: campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.effectiveStatus,
      spend: c.spend,
      results: c.results,
      ctr: c.ctr,
      frequency: c.frequency,
    })),
    adSets: adSets.map((a) => ({
      id: a.id,
      name: a.name,
      effectiveStatus: a.effectiveStatus,
      spend: a.spend,
    })),
  });

  return {
    accountId: account.id,
    accountName: account.name,
    currency: account.currency,
    isDemo: false,
    dateRange,
    spend: curr.spend,
    prevSpend: prev.spend,
    mtdSpend,
    budgetPacing,
    impressions: curr.impressions,
    prevImpressions: prev.impressions,
    reach: curr.reach,
    frequency: curr.frequency,
    clicks: curr.clicks,
    prevClicks: prev.clicks,
    linkClicks: curr.linkClicks,
    landingPageViews: curr.landingPageViews,
    ctr: curr.ctr,
    prevCtr: prev.ctr,
    linkCtr: curr.linkCtr,
    cpc: curr.cpc,
    prevCpc: prev.cpc,
    cpm: curr.cpm,
    leads: curr.leads,
    purchases: curr.purchases,
    results: curr.results,
    prevResults: prev.results,
    costPerResult: curr.costPerResult,
    prevCostPerResult: prev.costPerResult,
    purchaseValue: curr.purchaseValue,
    roas: curr.roas,
    monthlyBudget: account.monthlyBudget,
    campaigns,
    adSets,
    creatives,
    platforms,
    placements,
    topCountries,
    demographics,
    devices,
    dailyTrend,
    alerts,
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchMetaAdsSnapshot(
  accountId: string | undefined,
  dateRange: IsoDateRange
): Promise<MetaAdsSnapshot> {
  const accounts = getAvailableMetaAccounts();
  if (accountId === "all" && accounts.length > 1) {
    return fetchAllMetaAccountsSnapshot(accounts, dateRange);
  }
  const target = getMetaAccountById(accountId) ?? accounts[0];
  return fetchSingleMetaAccountSnapshot(target, dateRange);
}

async function fetchAllMetaAccountsSnapshot(
  accounts: MetaAccountConfig[],
  dateRange: IsoDateRange
): Promise<MetaAdsSnapshot> {
  const snapshots = await Promise.all(
    accounts.map((acc) => fetchSingleMetaAccountSnapshot(acc, dateRange))
  );

  const platformMap = new Map<string, MetaPlatformMetric>();
  const placementMap = new Map<string, MetaPlacementMetric>();
  const countryMap = new Map<string, MetaCountryMetric>();
  const demoMap = new Map<string, MetaDemographicMetric>();
  const deviceMap = new Map<string, MetaDeviceMetric>();
  const trendMap = new Map<string, MetaDailyTrendPoint>();

  let spend = 0;
  let prevSpend = 0;
  let impressions = 0;
  let prevImpressions = 0;
  let reach = 0;
  let clicks = 0;
  let prevClicks = 0;
  let linkClicks = 0;
  let landingPageViews = 0;
  let leads = 0;
  let purchases = 0;
  let results = 0;
  let prevResults = 0;
  let purchaseValue = 0;
  let monthlyBudget = 0;
  let mtdSpend = 0;
  let allDemo = true;

  for (const s of snapshots) {
    if (!s.isDemo) allDemo = false;
    spend += s.spend;
    prevSpend += s.prevSpend ?? 0;
    impressions += s.impressions;
    prevImpressions += s.prevImpressions ?? 0;
    reach += s.reach;
    clicks += s.clicks;
    prevClicks += s.prevClicks ?? 0;
    linkClicks += s.linkClicks;
    landingPageViews += s.landingPageViews;
    leads += s.leads;
    purchases += s.purchases;
    results += s.results;
    prevResults += s.prevResults ?? 0;
    purchaseValue += s.purchaseValue;
    if (s.monthlyBudget) monthlyBudget += s.monthlyBudget;
    mtdSpend += s.mtdSpend ?? s.spend;

    for (const p of s.platforms) {
      const cur = platformMap.get(p.platform) ?? {
        platform: p.platform,
        spend: 0,
        impressions: 0,
        clicks: 0,
        linkClicks: 0,
        results: 0,
        ctr: 0,
        cpc: 0,
      };
      cur.spend += p.spend;
      cur.impressions += p.impressions;
      cur.clicks += p.clicks;
      cur.linkClicks += p.linkClicks;
      cur.results += p.results;
      cur.ctr = cur.impressions > 0 ? Number(((cur.clicks / cur.impressions) * 100).toFixed(2)) : 0;
      cur.cpc = cur.clicks > 0 ? Number((cur.spend / cur.clicks).toFixed(2)) : 0;
      platformMap.set(p.platform, cur);
    }

    for (const pl of s.placements) {
      const cur = placementMap.get(pl.placement) ?? {
        placement: pl.placement,
        platform: pl.platform,
        spend: 0,
        impressions: 0,
        clicks: 0,
        results: 0,
        ctr: 0,
      };
      cur.spend += pl.spend;
      cur.impressions += pl.impressions;
      cur.clicks += pl.clicks;
      cur.results += pl.results;
      cur.ctr = cur.impressions > 0 ? Number(((cur.clicks / cur.impressions) * 100).toFixed(2)) : 0;
      placementMap.set(pl.placement, cur);
    }

    for (const c of s.topCountries) {
      const cur = countryMap.get(c.country) ?? {
        country: c.country,
        spend: 0,
        impressions: 0,
        clicks: 0,
        results: 0,
      };
      cur.spend += c.spend;
      cur.impressions += c.impressions;
      cur.clicks += c.clicks;
      cur.results += c.results;
      countryMap.set(c.country, cur);
    }

    for (const dm of s.demographics) {
      const key = `${dm.age}::${dm.gender}`;
      const cur = demoMap.get(key) ?? {
        age: dm.age,
        gender: dm.gender,
        spend: 0,
        impressions: 0,
        clicks: 0,
        results: 0,
      };
      cur.spend += dm.spend;
      cur.impressions += dm.impressions;
      cur.clicks += dm.clicks;
      cur.results += dm.results;
      demoMap.set(key, cur);
    }

    for (const dv of s.devices) {
      const cur = deviceMap.get(dv.device) ?? {
        device: dv.device,
        spend: 0,
        impressions: 0,
        clicks: 0,
        results: 0,
      };
      cur.spend += dv.spend;
      cur.impressions += dv.impressions;
      cur.clicks += dv.clicks;
      cur.results += dv.results;
      deviceMap.set(dv.device, cur);
    }

    for (const pt of s.dailyTrend) {
      const cur = trendMap.get(pt.date) ?? {
        date: pt.date,
        spend: 0,
        impressions: 0,
        clicks: 0,
        linkClicks: 0,
        results: 0,
        purchaseValue: 0,
      };
      cur.spend = Number((cur.spend + pt.spend).toFixed(2));
      cur.impressions += pt.impressions;
      cur.clicks += pt.clicks;
      cur.linkClicks += pt.linkClicks;
      cur.results += pt.results;
      cur.purchaseValue = Number((cur.purchaseValue + pt.purchaseValue).toFixed(2));
      trendMap.set(pt.date, cur);
    }
  }

  const frequency = reach > 0 ? Number((impressions / reach).toFixed(2)) : 0;
  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
  const prevCtr =
    prevImpressions > 0 ? Number(((prevClicks / prevImpressions) * 100).toFixed(2)) : 0;
  const linkCtr = impressions > 0 ? Number(((linkClicks / impressions) * 100).toFixed(2)) : 0;
  const cpc = clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0;
  const prevCpc = prevClicks > 0 ? Number((prevSpend / prevClicks).toFixed(2)) : 0;
  const cpm = impressions > 0 ? Number(((spend / impressions) * 1000).toFixed(2)) : 0;
  const costPerResult = results > 0 ? Number((spend / results).toFixed(2)) : 0;
  const prevCostPerResult = prevResults > 0 ? Number((prevSpend / prevResults).toFixed(2)) : 0;
  const roas = spend > 0 && purchaseValue > 0 ? Number((purchaseValue / spend).toFixed(2)) : 0;

  const campaigns = snapshots
    .flatMap((s) => s.campaigns)
    .sort((a, b) => b.spend - a.spend);
  const adSets = snapshots
    .flatMap((s) => s.adSets)
    .sort((a, b) => b.spend - a.spend);
  const creatives = snapshots
    .flatMap((s) => s.creatives)
    .sort((a, b) => b.spend - a.spend);
  const currency = snapshots[0]?.currency ?? "INR";

  const budgetPacing = computeBudgetPacing(mtdSpend, monthlyBudget || undefined);

  const alerts = evaluateMetaAlerts({
    spend: Number(spend.toFixed(2)),
    prevSpend: Number(prevSpend.toFixed(2)),
    results,
    ctr,
    cpc,
    prevCpc,
    frequency,
    currency,
    monthlyBudget: monthlyBudget || undefined,
    mtdSpend,
    paceDeltaPct: budgetPacing?.paceDeltaPct,
    campaigns: campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.effectiveStatus,
      spend: c.spend,
      results: c.results,
      ctr: c.ctr,
      frequency: c.frequency,
    })),
    adSets: adSets.map((a) => ({
      id: a.id,
      name: a.name,
      effectiveStatus: a.effectiveStatus,
      spend: a.spend,
    })),
  });

  return {
    accountId: "all",
    accountName: "All Ad Accounts",
    currency,
    isDemo: allDemo,
    dateRange,
    spend: Number(spend.toFixed(2)),
    prevSpend: Number(prevSpend.toFixed(2)),
    mtdSpend: Number(mtdSpend.toFixed(2)),
    budgetPacing,
    impressions,
    prevImpressions,
    reach,
    frequency,
    clicks,
    prevClicks,
    linkClicks,
    landingPageViews,
    ctr,
    prevCtr,
    linkCtr,
    cpc,
    prevCpc,
    cpm,
    leads,
    purchases,
    results,
    prevResults,
    costPerResult,
    prevCostPerResult,
    purchaseValue: Number(purchaseValue.toFixed(2)),
    roas,
    monthlyBudget: monthlyBudget || undefined,
    campaigns,
    adSets,
    creatives,
    platforms: Array.from(platformMap.values()).sort((a, b) => b.spend - a.spend),
    placements: Array.from(placementMap.values()).sort((a, b) => b.spend - a.spend),
    topCountries: Array.from(countryMap.values()).sort((a, b) => b.spend - a.spend),
    demographics: Array.from(demoMap.values()).sort((a, b) => b.spend - a.spend),
    devices: Array.from(deviceMap.values()).sort((a, b) => b.spend - a.spend),
    dailyTrend: Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    alerts,
    accountBreakdown: snapshots.map((s) => ({
      id: s.accountId,
      name: s.accountName,
      currency: s.currency,
      spend: s.spend,
      impressions: s.impressions,
      clicks: s.clicks,
      results: s.results,
      roas: s.roas,
    })),
    updatedAt: new Date().toISOString(),
  };
}
