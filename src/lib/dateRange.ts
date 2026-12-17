export type DatePreset =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_7_days"
  | "last_week"
  | "last_28_days"
  | "last_30_days"
  | "this_month"
  | "last_month"
  | "custom";

export const DATE_PRESETS: Array<{ value: DatePreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "this_week", label: "This week (Sun - Today)" },
  { value: "last_7_days", label: "Last 7 days" },
  { value: "last_week", label: "Last week (Sun - Sat)" },
  { value: "last_28_days", label: "Last 28 days" },
  { value: "last_30_days", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "custom", label: "Custom" },
];

const WORD_NUMBERS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  fourteen: 14,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  sixty: 60,
  ninety: 90,
};

function fmt(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function normalizeQueryNumbers(q: string): string {
  return q.replace(
    /\b(a|an|one|two|three|four|five|six|seven|eight|nine|ten|fourteen|fifteen|twenty|thirty|sixty|ninety)\b/g,
    (match) => String(WORD_NUMBERS[match] ?? match)
  );
}

export function resolveDateRange(
  preset?: string | null,
  customStart?: string | null,
  customEnd?: string | null
): { startDate: string; endDate: string } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (preset) {
    case "yesterday":
      return { startDate: "yesterday", endDate: "yesterday" };
    case "this_week": {
      const sun = new Date(today);
      sun.setDate(today.getDate() - today.getDay());
      return { startDate: fmt(sun), endDate: "today" };
    }
    case "last_7_days":
      return { startDate: "7daysAgo", endDate: "today" };
    case "last_week": {
      const lastSat = new Date(today);
      lastSat.setDate(today.getDate() - today.getDay() - 1);
      const lastSun = new Date(lastSat);
      lastSun.setDate(lastSat.getDate() - 6);
      return { startDate: fmt(lastSun), endDate: fmt(lastSat) };
    }
    case "last_28_days":
      return { startDate: "28daysAgo", endDate: "today" };
    case "last_30_days":
      return { startDate: "30daysAgo", endDate: "today" };
    case "this_month": {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      return { startDate: fmt(first), endDate: "today" };
    }
    case "last_month": {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const last = new Date(today.getFullYear(), today.getMonth(), 0);
      return { startDate: fmt(first), endDate: fmt(last) };
    }
    case "custom":
      if (customStart && customEnd) {
        return { startDate: customStart, endDate: customEnd };
      }
      return { startDate: "today", endDate: "today" };
    case "today":
    default:
      return { startDate: "today", endDate: "today" };
  }
}

export function detectPresetFromQuery(query: string): DatePreset | null {
  const q = normalizeQueryNumbers(query.toLowerCase());
  if (q.includes("yesterday")) return "yesterday";
  if (/\b(?:last|past)?\s*7\s*days?\b/.test(q)) return "last_7_days";
  if (/\b(?:last|past)?\s*28\s*days?\b/.test(q)) return "last_28_days";
  if (/\b(?:last|past)?\s*30\s*days?\b/.test(q) || /\b(?:last|past)?\s*1\s*month\b/.test(q)) {
    return "last_30_days";
  }
  if (q.includes("this week")) return "this_week";
  if (q.includes("last week") || q.includes("past week")) return "last_week";
  if (q.includes("this month")) return "this_month";
  if (q.includes("last month") || q.includes("past month")) return "last_month";
  if (q.includes("today")) return "today";
  return null;
}

/**
 * Parses natural-language date ranges from a user query (e.g. "last 1 month",
 * "past 3 months", "last 14 days", "last 2 weeks", "last year", "yesterday").
 */
export function detectDateRangeFromQuery(
  query: string
): { startDate: string; endDate: string; label: string } | null {
  const q = normalizeQueryNumbers(query.toLowerCase());
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (/\byesterday\b/.test(q)) {
    return { startDate: "yesterday", endDate: "yesterday", label: "Yesterday" };
  }
  if (/\bthis week\b/.test(q)) {
    const r = resolveDateRange("this_week");
    return { ...r, label: "This week" };
  }
  if (/\b(?:last|past|previous)\s+week\b/.test(q)) {
    const r = resolveDateRange("last_week");
    return { ...r, label: "Last week" };
  }
  if (/\bthis month\b/.test(q)) {
    const r = resolveDateRange("this_month");
    return { ...r, label: "This month" };
  }
  if (/\b(?:last|past|previous)\s+month\b/.test(q)) {
    const r = resolveDateRange("last_month");
    return { ...r, label: "Last month" };
  }
  if (/\bthis year\b/.test(q)) {
    return { startDate: `${today.getFullYear()}-01-01`, endDate: "today", label: "This year" };
  }
  if (/\b(?:last|past|previous)\s+year\b/.test(q)) {
    const start = new Date(today);
    start.setFullYear(today.getFullYear() - 1);
    return { startDate: fmt(start), endDate: "today", label: "Last 1 year" };
  }

  const daysMatch = q.match(/(?:last|past|previous)?\s*(\d+)\s*days?\b/);
  if (daysMatch) {
    const n = Math.min(Math.max(Number(daysMatch[1]), 1), 3650);
    return {
      startDate: `${n}daysAgo`,
      endDate: "today",
      label: n === 1 ? "Last 1 day" : `Last ${n} days`,
    };
  }

  const weeksMatch = q.match(/(?:last|past|previous)?\s*(\d+)\s*weeks?\b/);
  if (weeksMatch) {
    const n = Math.min(Math.max(Number(weeksMatch[1]), 1), 260);
    return {
      startDate: `${n * 7}daysAgo`,
      endDate: "today",
      label: n === 1 ? "Last 1 week" : `Last ${n} weeks`,
    };
  }

  const monthsMatch = q.match(/(?:last|past|previous)?\s*(\d+)\s*months?\b/);
  if (monthsMatch) {
    const n = Math.min(Math.max(Number(monthsMatch[1]), 1), 60);
    const start = new Date(today);
    start.setMonth(today.getMonth() - n);
    return {
      startDate: fmt(start),
      endDate: "today",
      label: n === 1 ? "Last 1 month" : `Last ${n} months`,
    };
  }

  const yearsMatch = q.match(/(?:last|past|previous)?\s*(\d+)\s*years?\b/);
  if (yearsMatch) {
    const n = Math.min(Math.max(Number(yearsMatch[1]), 1), 10);
    const start = new Date(today);
    start.setFullYear(today.getFullYear() - n);
    return {
      startDate: fmt(start),
      endDate: "today",
      label: n === 1 ? "Last 1 year" : `Last ${n} years`,
    };
  }

  if (/\btoday\b/.test(q)) {
    return { startDate: "today", endDate: "today", label: "Today" };
  }

  return null;
}

function parseGaDateString(value: string, today: Date): Date {
  if (value === "today") return new Date(today);
  if (value === "yesterday") {
    const d = new Date(today);
    d.setDate(d.getDate() - 1);
    return d;
  }
  const daysAgoMatch = value.match(/^(\d+)daysAgo$/i);
  if (daysAgoMatch) {
    const d = new Date(today);
    d.setDate(d.getDate() - Number(daysAgoMatch[1]));
    return d;
  }
  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }
  return new Date(today);
}

/**
 * Returns the equal-length preceding date range immediately before `range`
 * so GA4 KPI percentages compare period-over-period totals accurately.
 */
export function getPreviousDateRange(range: {
  startDate: string;
  endDate: string;
}): { startDate: string; endDate: string } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = parseGaDateString(range.startDate, today);
  const end = parseGaDateString(range.endDate, today);
  const spanDays = Math.max(
    1,
    Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
  );

  const prevEnd = new Date(start);
  prevEnd.setDate(prevEnd.getDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevStart.getDate() - (spanDays - 1));

  return { startDate: fmt(prevStart), endDate: fmt(prevEnd) };
}

/**
 * Generates an ordered list of GA4 YYYYMMDD date keys covering every day in `range`
 * (up to 366 days) so days with zero visitors are preserved cleanly on charts.
 */
export function expandGaDateKeys(range: {
  startDate: string;
  endDate: string;
}): string[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = parseGaDateString(range.startDate, today);
  const end = parseGaDateString(range.endDate, today);
  if (end < start) return [];

  const spanDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (spanDays > 366) return [];

  const keys: string[] = [];
  const cur = new Date(start);
  for (let i = 0; i < spanDays; i++) {
    keys.push(fmt(cur).replace(/-/g, ""));
    cur.setDate(cur.getDate() + 1);
  }
  return keys;
}

/**
 * Rounds chart Y-axis maximum up to an even integer >= 2 so 3-line grid ticks
 * ([0, max / 2, max]) are always exact distinct whole numbers.
 */
export function niceChartMax(rawMax: number): number {
  if (rawMax <= 1) return 2;
  const ceilInt = Math.ceil(rawMax);
  return ceilInt % 2 === 0 ? ceilInt : ceilInt + 1;
}

/**
 * Formats a GA4 start/end range (including relative tokens like "7daysAgo" or "today")
 * into a concise human-readable calendar span.
 */
export function formatResolvedDateRange(range: {
  startDate: string;
  endDate: string;
}): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = parseGaDateString(range.startDate, today);
  const end = parseGaDateString(range.endDate, today);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  const sStr = start.toLocaleDateString("en-US", opts);
  const eStr = end.toLocaleDateString("en-US", opts);
  return sStr === eStr ? `${sStr}, ${end.getFullYear()}` : `${sStr} – ${eStr}`;
}

export interface IsoDateRange {
  since: string;
  until: string;
}

/**
 * Resolves any preset (or custom range) into concrete YYYY-MM-DD bounds
 * compatible with Meta Marketing API `time_range`.
 */
export function resolveIsoDateRange(
  preset?: string | null,
  customStart?: string | null,
  customEnd?: string | null
): IsoDateRange {
  const gaRange = resolveDateRange(preset, customStart, customEnd);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = parseGaDateString(gaRange.startDate, today);
  const end = parseGaDateString(gaRange.endDate, today);
  return { since: fmt(start), until: fmt(end) };
}

/**
 * Converts a GA4-style range (including relative tokens) into concrete
 * YYYY-MM-DD bounds for Meta Marketing API queries.
 */
export function toIsoDateRange(range: {
  startDate: string;
  endDate: string;
}): IsoDateRange {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = parseGaDateString(range.startDate, today);
  const end = parseGaDateString(range.endDate, today);
  return { since: fmt(start), until: fmt(end) };
}

/**
 * Returns the equal-length preceding YYYY-MM-DD date range immediately
 * before `range` for Meta Ads period-over-period comparisons.
 */
export function getPreviousIsoDateRange(range: IsoDateRange): IsoDateRange {
  const prev = getPreviousDateRange({
    startDate: range.since,
    endDate: range.until,
  });
  return { since: prev.startDate, until: prev.endDate };
}

/**
 * Generates an ordered list of YYYY-MM-DD keys covering every day in `range`
 * (up to 366 days) so zero-spend days remain visible in Meta Ads trend charts.
 */
export function expandIsoDateKeys(range: IsoDateRange): string[] {
  return expandGaDateKeys({ startDate: range.since, endDate: range.until }).map(
    (k) => `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`
  );
}
