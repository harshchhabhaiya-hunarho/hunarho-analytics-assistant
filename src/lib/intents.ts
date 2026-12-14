import { AnalyticsSnapshot } from "./ga4";

export interface IntentResult {
  intent: string;
  answer: string;
}

export function resolveVoiceIntent(rawQuery: string, data: AnalyticsSnapshot): IntentResult {
  const q = rawQuery.toLowerCase().trim();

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
        target.match.some((kw) => p.page.toLowerCase().includes(kw))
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

  // 5. Today's visitors / pageviews
  if (q.includes("today") || q.includes("total") || q.includes("page view") || q.includes("pageview")) {
    return {
      intent: "today_summary",
      answer: `Today, ${data.todayVisitors} visitors have viewed ${data.todayPageViews} pages on your website.`,
    };
  }

  // 6. Top pages / most traffic
  if (q.includes("page") || q.includes("traffic") || q.includes("popular")) {
    if (data.topPages.length === 0) {
      return { intent: "top_pages", answer: "No active page data is available right now." };
    }
    const summary = data.topPages
      .slice(0, 3)
      .map((p) => `${p.activeUsers} on ${p.page}`)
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
      .map((p) => `${p.activeUsers} on ${p.page}`)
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
    answer: `Right now there are ${data.activeUsers} active users on your website, and ${data.todayVisitors} visitors today. You can ask about top pages, AVGC Lab, countries, devices, or traffic sources.`,
  };
}
