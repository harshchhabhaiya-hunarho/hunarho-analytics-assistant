import { AnalyticsSnapshot } from "./ga4";
import type { MetaAdsSnapshot } from "./metaAds";

export interface IntentResult {
  intent: string;
  answer: string;
}

export function resolveVoiceIntent(
  rawQuery: string,
  data: AnalyticsSnapshot,
  dateRangeLabel = "the selected period"
): IntentResult {
  const q = rawQuery.toLowerCase().trim();

  // 0. Greetings & conversational openers / closers
  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q) && q.length < 32) {
    return {
      intent: "greeting",
      answer: `Hi! For ${dateRangeLabel}, ${data.siteName} has ${data.todayVisitors} visitors and ${data.todayPageViews} pageviews, with ${data.activeUsers} active users live right now. What would you like to explore?`,
    };
  }
  if (/^(thanks|thank you|ok|okay|great|nice|cool|got it)\b/.test(q) && q.length < 30) {
    return {
      intent: "acknowledgement",
      answer: `Happy to help! Feel free to ask about pages, countries, cities, traffic sources, or a different date range anytime.`,
    };
  }

  // 1. Specific page checks (AVGC Lab, Homepage, Courses, Contact)
  const pageKeywords = [
    { match: ["avgc", "lab"], label: "AVGC Lab" },
    { match: ["home", "homepage", "main page"], label: "Homepage" },
    { match: ["course", "courses"], label: "Courses" },
    { match: ["contact"], label: "Contact Us" },
  ];

  for (const target of pageKeywords) {
    if (target.match.some((kw) => q.includes(kw))) {
      const found = data.topPages.find((p) =>
        target.match.some(
          (kw) => p.page.toLowerCase().includes(kw) || (p.path ?? "").toLowerCase().includes(kw)
        )
      );
      const count = found?.activeUsers ?? 0;
      return {
        intent: "page_specific",
        answer:
          count > 0
            ? `There ${count === 1 ? "is" : "are"} currently ${count} active ${
                count === 1 ? "visitor" : "visitors"
              } on the ${found?.page ?? target.label} page.`
            : `There are currently no active visitors on the ${target.label} page.`,
      };
    }
  }

  // 2. Cities
  if (q.includes("city") || q.includes("cities")) {
    const cities = data.topCities ?? [];
    if (cities.length === 0) {
      return { intent: "cities", answer: "No city data is available for this period." };
    }
    const summary = cities
      .slice(0, 3)
      .map((c) => `${c.city} with ${c.activeUsers}`)
      .join(", ");
    return {
      intent: "cities",
      answer: `Top cities are ${summary}.`,
    };
  }

  // 3. Primary Channels
  if (q.includes("channel") || q.includes("channels")) {
    const channels = data.topChannels ?? [];
    if (channels.length === 0) {
      return { intent: "channels", answer: "No channel data is available for this period." };
    }
    const summary = channels
      .slice(0, 3)
      .map((ch) => `${ch.channel} with ${ch.sessions} sessions`)
      .join(", ");
    return {
      intent: "channels",
      answer: `Top primary channels are ${summary}.`,
    };
  }

  // 4. Countries / locations
  if (q.includes("country") || q.includes("countries") || q.includes("where") || q.includes("location")) {
    if (data.topCountries.length === 0) {
      return { intent: "countries", answer: "No country data is available right now." };
    }
    const summary = data.topCountries
      .slice(0, 3)
      .map((c) => `${c.country} with ${c.activeUsers}`)
      .join(", ");
    return {
      intent: "countries",
      answer: `Active visitors are coming from ${summary}.`,
    };
  }

  // 3. Traffic sources
  if (q.includes("source") || q.includes("referr") || q.includes("channel") || q.includes("coming from")) {
    if (data.topSources.length === 0) {
      return { intent: "sources", answer: "No traffic source data is available for today yet." };
    }
    const summary = data.topSources
      .slice(0, 3)
      .map((s) => `${s.source} with ${s.sessions} sessions`)
      .join(", ");
    return {
      intent: "sources",
      answer: `Today's top traffic sources are ${summary}.`,
    };
  }

  // 6. Browsers & Operating Systems
  if (q.includes("browser") || q.includes("chrome") || q.includes("safari")) {
    const browsers = data.topBrowsers ?? [];
    if (browsers.length === 0) {
      return { intent: "browsers", answer: "No browser data is available for this period." };
    }
    const summary = browsers
      .slice(0, 3)
      .map((b) => `${b.browser} with ${b.activeUsers}`)
      .join(", ");
    return {
      intent: "browsers",
      answer: `Top browsers are ${summary}.`,
    };
  }

  if (q.includes("operating system") || q.includes("windows") || q.includes("android") || q.includes("ios") || q.includes("mac")) {
    const osList = data.topOS ?? [];
    if (osList.length === 0) {
      return { intent: "os", answer: "No operating system data is available for this period." };
    }
    const summary = osList
      .slice(0, 3)
      .map((o) => `${o.os} with ${o.activeUsers}`)
      .join(", ");
    return {
      intent: "os",
      answer: `Top operating systems are ${summary}.`,
    };
  }

  // 7. Devices (mobile vs desktop)
  if (q.includes("device") || q.includes("mobile") || q.includes("desktop")) {
    if (data.devices.length === 0) {
      return { intent: "devices", answer: "No device breakdown is available right now." };
    }
    const summary = data.devices.map((d) => `${d.activeUsers} on ${d.device}`).join(", ");
    return {
      intent: "devices",
      answer: `Right now, active users are ${summary}.`,
    };
  }

  // 4b. Peak day / trend / pages per visitor
  if (q.includes("peak") || q.includes("highest") || q.includes("best day") || q.includes("trend")) {
    const trend = data.dailyTrend ?? [];
    if (trend.length === 0) {
      return { intent: "trend", answer: `No daily trend data is available for ${dateRangeLabel}.` };
    }
    const peak = trend.reduce((best, cur) => (cur.visitors > best.visitors ? cur : best), trend[0]);
    return {
      intent: "trend",
      answer: `Across ${dateRangeLabel}, the busiest day was ${peak.date} with ${peak.visitors} visitors and ${peak.pageViews} pageviews.`,
    };
  }

  if (q.includes("pages per visitor") || q.includes("pages/visitor") || q.includes("engagement")) {
    const ratio = data.todayVisitors > 0 ? (data.todayPageViews / data.todayVisitors).toFixed(2) : "0";
    return {
      intent: "engagement",
      answer: `For ${dateRangeLabel}, visitors averaged ${ratio} pages per visitor (${data.todayPageViews} views across ${data.todayVisitors} visitors).`,
    };
  }

  // 5. Date range summary / visitors / pageviews (e.g. "last 1 month", "last 7 days", "today")
  if (
    q.includes("month") ||
    q.includes("week") ||
    q.includes("day") ||
    q.includes("year") ||
    q.includes("yesterday") ||
    q.includes("today") ||
    q.includes("total") ||
    q.includes("summary") ||
    q.includes("report") ||
    q.includes("overview") ||
    q.includes("data") ||
    q.includes("page view") ||
    q.includes("pageview")
  ) {
    const topCountry = data.topCountries[0]
      ? ` Top country was ${data.topCountries[0].country} (${data.topCountries[0].activeUsers} users).`
      : "";
    return {
      intent: "period_summary",
      answer: `For ${dateRangeLabel}, ${data.siteName} had ${data.todayVisitors} visitors and ${data.todayPageViews} pageviews, with ${data.activeUsers} active users right now.${topCountry}`,
    };
  }

  // 6. Top pages / most traffic
  if (q.includes("page") || q.includes("traffic") || q.includes("popular")) {
    if (data.topPages.length === 0) {
      return { intent: "top_pages", answer: "No active page data is available right now." };
    }
    const summary = data.topPages
      .slice(0, 3)
      .map((p) => `${p.activeUsers} on ${p.path ? `${p.path} (${p.page})` : p.page}`)
      .join(", ");
    return {
      intent: "top_pages",
      answer: `The top active pages right now are: ${summary}.`,
    };
  }

  // 7. Default: Active users right now
  if (
    q.includes("active") ||
    q.includes("right now") ||
    q.includes("how many") ||
    q.includes("live") ||
    q.includes("people") ||
    q.includes("visitor")
  ) {
    const topBreakdown = data.topPages
      .slice(0, 3)
      .map((p) => `${p.activeUsers} on ${p.path ? `${p.path} (${p.page})` : p.page}`)
      .join(", ");
    return {
      intent: "active_users",
      answer: topBreakdown
        ? `There are ${data.activeUsers} active users on your website right now: ${topBreakdown}.`
        : `There are currently ${data.activeUsers} active users on your website.`,
    };
  }

  // Fallback
  return {
    intent: "fallback",
    answer: `For ${dateRangeLabel}, ${data.siteName} has ${data.todayVisitors} visitors and ${data.todayPageViews} pageviews, with ${data.activeUsers} active users right now. You can ask about top pages, countries, cities, devices, or traffic sources.`,
  };
}

function fmtMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

export function resolveMetaAdsIntent(
  rawQuery: string,
  data: MetaAdsSnapshot,
  dateRangeLabel = "the selected period"
): IntentResult {
  const q = rawQuery.toLowerCase().trim();

  if (q.includes("fatigue") || q.includes("alert") || q.includes("waste") || q.includes("issue")) {
    if (data.alerts.length === 0) {
      return {
        intent: "meta_alerts",
        answer: `No ad fatigue or wasted-spend alerts were detected for ${data.accountName} across ${dateRangeLabel}.`,
      };
    }
    return {
      intent: "meta_alerts",
      answer: data.alerts
        .slice(0, 2)
        .map((a) => `${a.title}: ${a.detail}`)
        .join(" "),
    };
  }

  if (q.includes("platform") || q.includes("instagram") || q.includes("facebook")) {
    if (data.platforms.length === 0) {
      return { intent: "meta_platforms", answer: "No platform breakdown is available." };
    }
    const summary = data.platforms
      .slice(0, 3)
      .map((p) => `${p.platform} (${fmtMoney(p.spend, data.currency)}, ${p.results} results, ${p.ctr}% CTR)`)
      .join("; ");
    return {
      intent: "meta_platforms",
      answer: `Platform split for ${dateRangeLabel}: ${summary}.`,
    };
  }

  if (q.includes("creative") || q.includes("reel") || q.includes("hook") || q.includes("ad ")) {
    if (data.creatives.length === 0) {
      return { intent: "meta_creatives", answer: "No ad creative data is available." };
    }
    const top = [...data.creatives].sort((a, b) => b.results - a.results)[0];
    return {
      intent: "meta_creatives",
      answer: `Top creative is "${top.adName}" with ${top.results} results at ${fmtMoney(top.costPerResult, data.currency)} per result and ${top.ctr}% CTR.`,
    };
  }

  if (q.includes("campaign") || q.includes("cpl") || q.includes("cost per")) {
    if (data.campaigns.length === 0) {
      return { intent: "meta_campaigns", answer: "No campaign data is available for this period." };
    }
    const summary = data.campaigns
      .slice(0, 3)
      .map((c) => `${c.name} (${fmtMoney(c.spend, data.currency)}, ${c.results} results, CPL ${fmtMoney(c.costPerResult, data.currency)})`)
      .join("; ");
    return {
      intent: "meta_campaigns",
      answer: `Top Meta campaigns for ${dateRangeLabel}: ${summary}.`,
    };
  }

  if (q.includes("roas") || q.includes("revenue") || q.includes("purchase")) {
    return {
      intent: "meta_roas",
      answer: `For ${dateRangeLabel}, ${data.accountName} achieved ${data.roas.toFixed(2)}x ROAS (${fmtMoney(data.purchaseValue, data.currency)} purchase value on ${fmtMoney(data.spend, data.currency)} spend).`,
    };
  }

  return {
    intent: "meta_summary",
    answer: `For ${dateRangeLabel}, ${data.accountName} spent ${fmtMoney(data.spend, data.currency)} across ${data.impressions.toLocaleString()} impressions, generating ${data.clicks.toLocaleString()} clicks (${data.ctr}% CTR) and ${data.results} results at ${fmtMoney(data.costPerResult, data.currency)} per result.`,
  };
}
