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
