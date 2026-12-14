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

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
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
  const q = query.toLowerCase();
  if (q.includes("yesterday")) return "yesterday";
  if (q.includes("last 7") || q.includes("past 7") || q.includes("7 days")) return "last_7_days";
  if (q.includes("last 28") || q.includes("past 28") || q.includes("28 days")) return "last_28_days";
  if (q.includes("last 30") || q.includes("past 30") || q.includes("30 days")) return "last_30_days";
  if (q.includes("this week")) return "this_week";
  if (q.includes("last week")) return "last_week";
  if (q.includes("this month")) return "this_month";
  if (q.includes("last month")) return "last_month";
  if (q.includes("today")) return "today";
  return null;
}
