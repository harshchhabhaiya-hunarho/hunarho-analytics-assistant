"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  Globe,
  History,
  LayoutDashboard,
  Megaphone,
  Menu,
  Mic,
  Moon,
  RefreshCw,
  Send,
  Sun,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/ga4";
import { DATE_PRESETS } from "@/lib/dateRange";
import { useSavedFilters } from "@/hooks/useSavedFilters";
import { useValueFlash } from "@/hooks/useValueFlash";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { WorldHeatMap } from "../components/WorldHeatmap";
import { DateRangePicker } from "../components/DateRangePicker";
import { AnalyticsTrendChart } from "../components/AnalyticsTrendChart";
import { DevicePieCard } from "../components/DevicePieCard";
import { NavTabs } from "../components/NavTabs";
import { StatInfoButton } from "../components/StatInfoButton";

interface ChatEntry {
  id: string;
  sessionId?: string;
  query: string;
  answer: string;
  timestamp: string;
  count?: number;
}

interface SiteOption {
  id: string;
  name: string;
  url: string;
  configured: boolean;
}

const CHAT_STORAGE_KEY = "hunarho-chat-history";

function calcPctChange(current: number, previous?: number): number | undefined {
  if (previous === undefined) return undefined;
  if (previous > 0) return Math.round(((current - previous) / previous) * 100);
  return current > 0 ? 100 : 0;
}

function Sparkline({
  values,
  fallback = 0,
  height = 34,
  changePct,
}: {
  values: number[];
  fallback?: number;
  height?: number;
  changePct?: number;
}) {
  const series = values.length >= 2 ? values : [fallback, fallback];
  const current = series[series.length - 1];
  const past = series[series.length - 2];
  const computedPct =
    past > 0
      ? Math.round(((current - past) / past) * 100)
      : current > 0
        ? 100
        : 0;
  const pct = changePct !== undefined ? changePct : computedPct;
  const isUp = pct >= 0;
  const strokeColor = isUp ? "#38a176" : "#ef4444";

  const min = Math.min(...series);
  const max = Math.max(...series);
  const range = max - min || 1;
  const width = 120;

  const points = series
    .map((v, i) => {
      const x = (i / (series.length - 1)) * width;
      const y = height - ((v - min) / range) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="mt-2 flex items-end justify-between gap-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-8 w-28 overflow-visible">
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
      <span
        className={`text-[11px] font-semibold tabular-nums ${isUp ? "text-status-live" : "text-red-500"
          }`}
      >
        {isUp ? "▲" : "▼"} {Math.abs(pct)}%
      </span>
    </div>
  );
}

const QUICK_COMMANDS = [
  "How many people are active right now?",
  "How much did we spend on Meta Ads and how many visitors came?",
  "Which Meta campaign has the lowest cost per inquiry?",
  "How did we perform in the last 1 month?",
  "Which pages are getting the most traffic?",
  "Compare Facebook vs Instagram ad performance",
  "How many people visited /contact?",
  "Are people on the AVGC Lab page?",
  "Which countries are visitors coming from?",
  "Which cities have the most active users?",
  "Which day had the highest traffic?",
  "Compare desktop vs mobile traffic",
  "How many people visited today?",
  "How many visitors yesterday?",
  "How many visitors in the last 7 days?",
  "Show me the last 28 days summary",
  "Show me the last 3 months overview",
  "Show me the traffic sources",
  "How much organic search traffic did we get?",
  "Which primary channels bring the most sessions?",
  "Which browsers are visitors using most?",
  "What operating systems are users on?",
  "How many people viewed /about and /ecosystem?",
  "What is our pages per visitor?",
  "Compare this period with the previous period",
  "Give me a full GA4 and Meta Ads summary",
];

export default function Home() {
  const router = useRouter();
  const [darkMode, setDarkMode] = useState(false);
  const [sites, setSites] = useState<SiteOption[]>([]);
  const {
    selectedSite,
    setSelectedSite,
    datePreset,
    setDatePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    filtersReady,
  } = useSavedFilters();
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [historySeries, setHistorySeries] = useState<{
    activeUsers: number[];
    todayVisitors: number[];
    todayPageViews: number[];
    pagesPerVisitor: number[];
  }>({
    activeUsers: [],
    todayVisitors: [],
    todayPageViews: [],
    pagesPerVisitor: [],
  });
  const [queryText, setQueryText] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAllCities, setShowAllCities] = useState(false);
  const [showAllCountries, setShowAllCountries] = useState(false);
  const [snapshotLoading, setSnapshotLoading] = useState(true);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const marqueeRef = useRef<HTMLDivElement | null>(null);
  const isDraggingMarqueeRef = useRef(false);
  const marqueeStartXRef = useRef(0);
  const marqueeScrollLeftRef = useRef(0);
  const marqueeDraggedRef = useRef(false);

  useEffect(() => {
    const saved = localStorage.getItem("hunarho-theme");
    const prefersDark =
      saved === "dark" ||
      (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDarkMode(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);

    try {
      const savedChat = localStorage.getItem(CHAT_STORAGE_KEY);
      if (savedChat) {
        const parsed = JSON.parse(savedChat) as ChatEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setChatHistory(parsed);
        }
      }
    } catch {
      // Ignore malformed localStorage data
    }
  }, []);

  useEffect(() => {
    fetch("/api/chats?limit=100")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            chats?: Array<{
              _id?: string;
              sessionId?: string;
              query: string;
              answer: string;
              createdAt?: string;
            }>;
          } | null
        ) => {
          if (!data?.chats || data.chats.length === 0) return;
          const grouped = new Map<string, ChatEntry>();
          for (const c of data.chats) {
            const sid = c.sessionId || c._id || `${c.query}-${c.createdAt}`;
            const existing = grouped.get(sid);
            const ts = c.createdAt
              ? new Date(c.createdAt).toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
              : "";
            if (!existing) {
              grouped.set(sid, {
                id: c._id ?? sid,
                sessionId: c.sessionId,
                query: c.query,
                answer: c.answer,
                timestamp: ts,
                count: 1,
              });
            } else {
              existing.count = (existing.count ?? 1) + 1;
              existing.query = c.query;
              existing.timestamp = ts || existing.timestamp;
            }
          }
          setChatHistory(Array.from(grouped.values()));
        }
      )
      .catch(() => { });
  }, [historyOpen]);

  useEffect(() => {
    const val = historyOpen ? "hidden" : "";
    document.documentElement.style.overflow = val;
    document.body.style.overflow = val;
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, [historyOpen]);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("hunarho-theme", next ? "dark" : "light");
  };

  const buildFilterParams = useCallback(
    (extra?: Record<string, string>) => {
      const params = new URLSearchParams({
        site: selectedSite,
        preset: datePreset,
      });
      if (datePreset === "custom" && customStart && customEnd) {
        params.set("startDate", customStart);
        params.set("endDate", customEnd);
      }
      if (extra) {
        for (const [k, v] of Object.entries(extra)) {
          if (v) params.set(k, v);
        }
      }
      return params.toString();
    },
    [selectedSite, datePreset, customStart, customEnd]
  );

  const fetchSnapshot = useCallback(
    async (siteId = selectedSite, silent = false) => {
      if (!silent) setSnapshotLoading(true);
      try {
        const params = new URLSearchParams({ site: siteId, preset: datePreset });
        if (datePreset === "custom" && customStart && customEnd) {
          params.set("startDate", customStart);
          params.set("endDate", customEnd);
        }
        const res = await fetch(`/api/analytics?${params.toString()}`);
        if (res.ok) {
          const data = (await res.json()) as AnalyticsSnapshot & { sites?: SiteOption[] };
          if (data.sites) setSites(data.sites);
          setSnapshot(data);
          setSnapshotError(null);
          if (silent) {
            setHistorySeries((prev) => {
              const cur = prev.activeUsers;
              if (cur.length === 0) {
                return { ...prev, activeUsers: [data.activeUsers] };
              }
              if (cur[cur.length - 1] !== data.activeUsers) {
                return {
                  ...prev,
                  activeUsers: [...cur.slice(-23), data.activeUsers],
                };
              }
              return prev;
            });
          }
          setLastUpdated(
            new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          );
        } else {
          const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
          setSnapshotError(errBody?.error ?? "Unable to load GA4 analytics right now.");
        }
      } catch (err) {
        console.error("Failed to load snapshot:", err);
        setSnapshotError("Network error while reaching the analytics server.");
      } finally {
        if (!silent) setSnapshotLoading(false);
      }
    },
    [selectedSite, datePreset, customStart, customEnd]
  );

  useEffect(() => {
    if (!filtersReady) return;
    void fetchSnapshot(selectedSite);
    fetch(`/api/analytics/history?limit=24&site=${encodeURIComponent(selectedSite)}`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res: { records?: AnalyticsSnapshot[] } | null) => {
        const allRecs = res?.records ?? [];
        const exactRecs = allRecs.filter((r) => r.siteId === selectedSite);
        const recs =
          exactRecs.length >= 2
            ? exactRecs
            : selectedSite === "all"
              ? allRecs
              : exactRecs;
        if (recs.length >= 2) {
          const ordered = [...recs].reverse();
          setHistorySeries({
            activeUsers: ordered.map((r) => r.activeUsers),
            todayVisitors: ordered.map((r) => r.todayVisitors),
            todayPageViews: ordered.map((r) => r.todayPageViews),
            pagesPerVisitor: ordered.map((r) =>
              r.todayVisitors > 0 ? Number((r.todayPageViews / r.todayVisitors).toFixed(1)) : 0
            ),
          });
        } else if (recs.length === 1) {
          const only = recs[0];
          setHistorySeries({
            activeUsers: [only.activeUsers],
            todayVisitors: [only.todayVisitors],
            todayPageViews: [only.todayPageViews],
            pagesPerVisitor: [
              only.todayVisitors > 0 ? Number((only.todayPageViews / only.todayVisitors).toFixed(1)) : 0,
            ],
          });
        } else {
          setHistorySeries({
            activeUsers: [],
            todayVisitors: [],
            todayPageViews: [],
            pagesPerVisitor: [],
          });
        }
      })
      .catch(() => { });

    // Real-time live polling every 45 seconds
    const timer = window.setInterval(() => {
      void fetchSnapshot(selectedSite, true);
    }, 45_000);
    return () => window.clearInterval(timer);
  }, [filtersReady, fetchSnapshot, selectedSite]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryText.trim();
    if (!q) return;
    router.push(`/chat?${buildFilterParams({ q })}`);
  };

  const clearChatHistory = async () => {
    setChatHistory([]);
    localStorage.removeItem(CHAT_STORAGE_KEY);
    try {
      await fetch("/api/chats?all=true", { method: "DELETE" });
    } catch {
      // Ignore network errors
    }
  };

  const deleteChatSessionItem = async (item: ChatEntry) => {
    setChatHistory((prev) => {
      const next = prev.filter((c) => c.id !== item.id);
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    try {
      if (item.sessionId) {
        await fetch(`/api/chats?sessionId=${encodeURIComponent(item.sessionId)}`, {
          method: "DELETE",
        });
      } else {
        await fetch(`/api/chats?id=${encodeURIComponent(item.id)}`, {
          method: "DELETE",
        });
      }
    } catch {
      // Ignore network errors
    }
  };

  const pagesPerVisitorVal =
    snapshot && snapshot.todayVisitors > 0
      ? Number((snapshot.todayPageViews / snapshot.todayVisitors).toFixed(1))
      : snapshot
        ? 0
        : undefined;

  const activeUsersFlash = useValueFlash(snapshot?.activeUsers);
  const visitorsFlash = useValueFlash(snapshot?.todayVisitors);
  const pageViewsFlash = useValueFlash(snapshot?.todayPageViews);
  const ratioFlash = useValueFlash(pagesPerVisitorVal);

  const maxPageUsers = Math.max(...(snapshot?.topPages.map((p) => p.activeUsers) ?? [1]), 1);
  const maxCountryUsers = Math.max(...(snapshot?.topCountries.map((c) => c.activeUsers) ?? [1]), 1);

  return (
    <AuroraBackground className="overflow-x-hidden">
      {/* Clean Top Navigation Header */}
      <header className="sticky top-0 z-30 w-full border-b border-border-subtle bg-gradient-to-r from-[#cdd4fb]/35 via-white/85 to-[#ffc53a]/15 backdrop-blur-xl dark:from-transparent dark:via-transparent dark:to-transparent dark:bg-bg-surface/75">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-3 sm:px-6">
          {/* Left: Brand + Desktop Links */}
          <div className="flex min-w-0 items-center gap-4">
            <Link href="/" className="flex min-w-0 items-center gap-2.5">
              <img
                src="/hunarho_small_logo.png"
                alt="Hunarho Logo"
                className="h-7 w-7 shrink-0 rounded-lg object-contain"
              />
              <span className="truncate text-sm font-semibold tracking-tight text-text-primary sm:text-[15px]">
                Hunarho Analytics
              </span>
            </Link>

            <NavTabs active="overview" />
          </div>

          {/* Right: Clean Actions */}
          <div className="no-print flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setHistoryOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-primary/60 px-2.5 text-xs font-medium text-text-primary transition hover:border-brand-primary/60 hover:bg-bg-primary cursor-pointer sm:px-3"
              title="Recent Chat History"
            >
              <History className="h-3.5 w-3.5 text-text-muted" />
              <span className=" sm:inline">Chats</span>
              {chatHistory.length > 0 && (
                <span className="rounded-md bg-brand-primary/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-brand-primary dark:text-brand-highlight">
                  {chatHistory.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void fetchSnapshot(selectedSite)}
              title={lastUpdated ? `Refresh analytics (Updated ${lastUpdated})` : "Refresh analytics"}
              aria-label="Refresh analytics"
              className="hidden h-8 w-8 items-center justify-center rounded-lg text-text-muted transition hover:bg-bg-primary/80 hover:text-text-primary cursor-pointer sm:inline-flex"
            >
              <RefreshCw
                className={`h-4 w-4 ${snapshotLoading ? "animate-spin text-brand-primary dark:text-brand-highlight" : ""
                  }`}
              />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label="Toggle color theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition hover:bg-bg-primary/80 hover:text-text-primary cursor-pointer"
            >
              {darkMode ? (
                <Sun className="h-4 w-4 text-brand-highlight" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-primary transition hover:bg-bg-primary/80 cursor-pointer md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="no-print animate-fade-up border-t border-border-subtle/70 bg-bg-surface/95 px-3 py-2.5 backdrop-blur-xl md:hidden">
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-1 text-xs font-medium">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg bg-brand-primary/12 px-3 py-2.5 font-semibold text-brand-primary dark:bg-brand-primary/25 dark:text-white"
              >
                <span className="inline-flex items-center gap-2.5">
                  <LayoutDashboard className="h-4 w-4" />
                  Overview
                </span>
                <span className="text-[10px] opacity-80">Current</span>
              </Link>
              <Link
                href="/manager"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-text-primary hover:bg-bg-primary/80 transition"
              >
                <span className="inline-flex items-center gap-2.5">
                  <TrendingUp className="h-4 w-4 text-text-muted" />
                  Insights &amp; Summary
                </span>
                <span className="text-[11px] text-text-muted">→</span>
              </Link>
              <Link
                href="/analytics"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-text-primary hover:bg-bg-primary/80 transition"
              >
                <span className="inline-flex items-center gap-2.5">
                  <BarChart3 className="h-4 w-4 text-text-muted" />
                  Detailed Analytics
                </span>
                <span className="text-[11px] text-text-muted">→</span>
              </Link>
              <Link
                href="/ads"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-text-primary hover:bg-bg-primary/80 transition"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Megaphone className="h-4 w-4 text-text-muted" />
                  Meta Ads Manager
                </span>
                <span className="text-[11px] text-text-muted">→</span>
              </Link>
              <Link
                href={`/live?${buildFilterParams()}`}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-text-primary hover:bg-bg-primary/80 transition"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Mic className="h-4 w-4 text-status-live" />
                  Live Voice Assistant
                </span>
                <span className="text-[11px] text-text-muted">→</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void fetchSnapshot(selectedSite);
                }}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-text-muted hover:bg-bg-primary/80 hover:text-text-primary transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <RefreshCw className={`h-4 w-4 ${snapshotLoading ? "animate-spin" : ""}`} />
                  Refresh Data
                </span>
                {lastUpdated && <span className="text-[10px]">Updated {lastUpdated}</span>}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full min-w-0 max-w-6xl space-y-5 px-3 py-5 sm:space-y-6 sm:px-6 sm:py-8">
        {/* Voice Command Hero */}
        <section className="no-print glass-panel relative w-full min-w-0 overflow-hidden rounded-2xl border border-brand-primary/20 bg-gradient-to-br from-[#cdd4fb]/40 via-white/85 to-[#ffc53a]/18 dark:border-border-subtle dark:from-transparent dark:via-transparent dark:to-transparent p-4 sm:rounded-3xl sm:p-10">
          {/* Subtle Brand Ambient Glow */}
          <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-96 -translate-x-1/2 rounded-full bg-brand-primary/14 blur-3xl dark:bg-brand-primary/20" />
          <div className="pointer-events-none absolute -bottom-24 -right-12 h-48 w-64 rounded-full bg-brand-highlight/20 blur-3xl dark:hidden" />

          <div className="relative flex w-full min-w-0 flex-col items-center text-center">
            <div className="relative flex flex-col items-center">
              <button
                type="button"
                onClick={() => {
                  router.push(`/live?${buildFilterParams()}`);
                }}
                className="group hover-mic relative flex h-20 w-20 select-none touch-none items-center justify-center rounded-full bg-brand-primary text-white ring-4 ring-brand-primary/15 shadow-lg shadow-brand-primary/25 dark:ring-brand-primary/25 cursor-pointer sm:h-22 sm:w-22"
                aria-label="Start Live Voice Chat"
                title="Tap to start Live Voice Chat"
              >
                <span className="pointer-events-none absolute -inset-1 rounded-full border border-brand-primary/30 opacity-0 transition-all duration-300 group-hover:scale-110 group-hover:opacity-100" />
                <Mic className="h-8 w-8 transition-transform duration-200 group-hover:scale-110" />
              </button>
            </div>

            <p className="mt-3 text-xs text-text-muted">
              Tap mic to start hands-free Live chat
            </p>

            <h2 className="mt-5 text-2xl font-normal leading-tight sm:text-3xl">
              How can I help you today?
            </h2>

            {/* Text Chat Input */}
            <form onSubmit={handleSubmit} className="mt-4 flex w-full max-w-2xl flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder='Ask about GA4 traffic or Meta Ads (e.g. "Visitors & ad spend this week?")'
                className="min-w-0 flex-1 rounded-xl border border-brand-primary/25 bg-white/90 px-4 py-2.5 text-base shadow-sm outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15 dark:border-border-subtle dark:bg-bg-primary dark:shadow-none transition sm:text-sm"
              />
              <button
                type="submit"
                disabled={!queryText.trim()}
                className="hover-pill inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer sm:w-auto"
              >
                <Send className="h-4 w-4" />
                Ask
              </button>
            </form>

            {/* Quick Command Marquee (draggable left/right) */}
            <div
              ref={marqueeRef}
              onPointerDown={(e) => {
                if (!marqueeRef.current) return;
                isDraggingMarqueeRef.current = true;
                marqueeDraggedRef.current = false;
                marqueeStartXRef.current = e.clientX;
                marqueeScrollLeftRef.current = marqueeRef.current.scrollLeft;
              }}
              onPointerMove={(e) => {
                if (!isDraggingMarqueeRef.current || !marqueeRef.current) return;
                const dx = e.clientX - marqueeStartXRef.current;
                if (Math.abs(dx) > 4) marqueeDraggedRef.current = true;
                marqueeRef.current.scrollLeft = marqueeScrollLeftRef.current - dx;
              }}
              onPointerUp={() => {
                isDraggingMarqueeRef.current = false;
              }}
              onPointerLeave={() => {
                isDraggingMarqueeRef.current = false;
              }}
              className="marquee-track no-scrollbar mt-4 w-full max-w-5xl overflow-x-auto py-2 select-none cursor-grab active:cursor-grabbing [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
            >
              <div className="flex w-max animate-marquee gap-2.5">
                {[...QUICK_COMMANDS, ...QUICK_COMMANDS].map((cmd, idx) => (
                  <button
                    key={`${cmd}-${idx}`}
                    onClick={() => {
                      if (marqueeDraggedRef.current) return;
                      router.push(`/chat?${buildFilterParams({ q: cmd })}`);
                    }}
                    className="hover-pill shrink-0 rounded-full border border-brand-primary/20 bg-white/85 px-3.5 py-1.5 text-xs font-medium text-brand-primary/85 shadow-[0_1px_4px_rgba(54,52,142,0.06)] hover:border-brand-primary hover:bg-bg-accent-soft/50 hover:text-brand-primary dark:border-border-subtle dark:bg-bg-primary dark:font-normal dark:text-text-muted dark:shadow-none dark:hover:text-text-primary cursor-pointer"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 1-Click Site Filter Tabs + Date Range Filter (Single Row) */}
        <div
          className={`flex items-center justify-between gap-2.5 ${
            datePreset === "custom" ? "flex-wrap" : "flex-nowrap"
          }`}
        >
          {sites.length > 0 ? (
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-0.5">
              <button
                type="button"
                onClick={() => setSelectedSite("all")}
                className={`hover-pill shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${selectedSite === "all"
                  ? "border-brand-primary bg-brand-primary text-white shadow-sm"
                  : "border-brand-primary/20 bg-white/80 text-text-muted hover:border-brand-primary hover:bg-bg-accent-soft/40 hover:text-brand-primary dark:border-border-subtle dark:bg-bg-surface/70 dark:hover:text-text-primary"
                  }`}
              >
                All Websites ({sites.length})
              </button>
              {sites.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSite(s.id)}
                  className={`hover-pill shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${selectedSite === s.id
                    ? "border-brand-primary bg-brand-primary text-white shadow-sm"
                    : "border-brand-primary/20 bg-white/80 text-text-muted hover:border-brand-primary hover:bg-bg-accent-soft/40 hover:text-brand-primary dark:border-border-subtle dark:bg-bg-surface/70 dark:hover:text-text-primary"
                    }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          ) : (
            <div />
          )}

          <div className="shrink-0">
            <DateRangePicker
              value={datePreset}
              onChange={setDatePreset}
              customStart={customStart}
              customEnd={customEnd}
              onCustomStartChange={setCustomStart}
              onCustomEndChange={setCustomEnd}
            />
          </div>
        </div>

        {snapshotError && (
          <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-500 dark:text-red-400">
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {snapshotError}
            </span>
            <button
              type="button"
              onClick={() => void fetchSnapshot(selectedSite)}
              className="rounded-lg border border-red-500/40 px-3 py-1 font-semibold hover:bg-red-500/15 transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Bento KPI Stats */}
        <section className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4">
          {/* Featured Live Card */}
          <div className={`glass-panel hover-card relative col-span-2 flex flex-col justify-between rounded-2xl border border-status-live/40 bg-gradient-to-br from-[#297757]/[0.09] via-transparent to-[#cdd4fb]/[0.15] hover:z-30 focus-within:z-30 dark:border-brand-primary/30 dark:from-transparent dark:to-transparent p-4 sm:p-5 lg:col-span-1 lg:row-span-2 ${activeUsersFlash.cardFlashClass}`}>
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-status-live/15 blur-2xl" />
            </div>
            <div className="relative flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Active Users
                </span>
                <StatInfoButton
                  title="Active Users (Live 30m)"
                  description="Unique users active on your website within GA4's real-time 30-minute window, refreshed every 45 seconds."
                  formula="GA4 runRealtimeReport(activeUsers)"
                  comparison="((Current 30m − Previous Snapshot) ÷ Previous) × 100"
                />
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-status-live/15 px-2.5 py-0.5 text-[10px] font-semibold text-status-live">
                <span className="h-1.5 w-1.5 rounded-full bg-status-live animate-pulse" />
                Live 30m
              </span>
            </div>
            <div className="mt-3 flex items-end justify-between gap-4 lg:my-4 lg:block">
              <div>
                {snapshot === null && snapshotLoading ? (
                  <div className="h-10 w-20 animate-pulse rounded-lg bg-border-subtle/60" />
                ) : (
                  <p className={`text-4xl font-semibold tracking-tight tabular-nums transition-colors duration-300 sm:text-5xl ${activeUsersFlash.textFlashClass}`}>
                    {snapshot?.activeUsers !== undefined ? snapshot.activeUsers.toLocaleString() : "—"}
                  </p>
                )}
                <p className="mt-1 text-xs text-text-muted">
                  {snapshot?.siteName ?? "Hunarho"} • Real-time{lastUpdated ? ` • ${lastUpdated}` : ""}
                </p>
              </div>
              <div className="shrink-0 lg:mt-4">
                <Sparkline
                  values={
                    snapshot?.activeUsers !== undefined &&
                      historySeries.activeUsers.length > 0 &&
                      historySeries.activeUsers[historySeries.activeUsers.length - 1] !== snapshot.activeUsers
                      ? [...historySeries.activeUsers, snapshot.activeUsers]
                      : historySeries.activeUsers
                  }
                  fallback={snapshot?.activeUsers ?? 0}
                  height={38}
                />
              </div>
            </div>
          </div>

          <div className={`glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/80 bg-gradient-to-br from-[#cdd4fb]/[0.24] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-5 ${visitorsFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between gap-1.5">
              <span className="block truncate text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                {datePreset === "today"
                  ? "Today's Visitors"
                  : `Visitors (${DATE_PRESETS.find((p) => p.value === datePreset)?.label ?? ""})`}
              </span>
              <StatInfoButton
                title="Total Visitors"
                description="Unique active users who visited the selected property across the chosen date range."
                formula="GA4 activeUsers (selected range)"
                comparison="((Current Visitors − Prev Period) ÷ Prev Period) × 100"
              />
            </div>
            {snapshot === null && snapshotLoading ? (
              <div className="mt-3 h-8 w-20 animate-pulse rounded-lg bg-border-subtle/60" />
            ) : (
              <p className={`mt-2.5 text-3xl font-semibold tracking-tight tabular-nums transition-colors duration-300 ${visitorsFlash.textFlashClass}`}>
                {snapshot?.todayVisitors !== undefined ? snapshot.todayVisitors.toLocaleString() : "—"}
              </p>
            )}
            <Sparkline
              values={
                snapshot?.dailyTrend && snapshot.dailyTrend.length >= 2
                  ? snapshot.dailyTrend.map((d) => d.visitors)
                  : snapshot?.prevVisitors !== undefined
                    ? [snapshot.prevVisitors, snapshot.todayVisitors]
                    : []
              }
              fallback={snapshot?.todayVisitors ?? 0}
              changePct={
                snapshot
                  ? calcPctChange(snapshot.todayVisitors, snapshot.prevVisitors)
                  : undefined
              }
            />
          </div>

          <div className={`glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-[#36348E]/70 bg-gradient-to-br from-[#cdd4fb]/[0.22] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-5 ${pageViewsFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between gap-1.5">
              <span className="block truncate text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                {datePreset === "today"
                  ? "Today's Pageviews"
                  : `Pageviews (${DATE_PRESETS.find((p) => p.value === datePreset)?.label ?? ""})`}
              </span>
              <StatInfoButton
                title="Total Pageviews"
                description="Total pages and screens viewed across all sessions in the selected date range (repeated views count)."
                formula="GA4 screenPageViews (selected range)"
                comparison="((Current Pageviews − Prev Period) ÷ Prev Period) × 100"
                align="right"
              />
            </div>
            {snapshot === null && snapshotLoading ? (
              <div className="mt-3 h-8 w-20 animate-pulse rounded-lg bg-border-subtle/60" />
            ) : (
              <p className={`mt-2.5 text-3xl font-semibold tracking-tight tabular-nums transition-colors duration-300 ${pageViewsFlash.textFlashClass}`}>
                {snapshot?.todayPageViews !== undefined ? snapshot.todayPageViews.toLocaleString() : "—"}
              </p>
            )}
            <Sparkline
              values={
                snapshot?.dailyTrend && snapshot.dailyTrend.length >= 2
                  ? snapshot.dailyTrend.map((d) => d.pageViews)
                  : snapshot?.prevPageViews !== undefined
                    ? [snapshot.prevPageViews, snapshot.todayPageViews]
                    : []
              }
              fallback={snapshot?.todayPageViews ?? 0}
              changePct={
                snapshot
                  ? calcPctChange(snapshot.todayPageViews, snapshot.prevPageViews)
                  : undefined
              }
            />
          </div>

          <div className={`glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight bg-gradient-to-br from-[#ffc53a]/[0.16] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-5 ${ratioFlash.cardFlashClass}`}>
            <div className="flex items-center justify-between gap-1.5">
              <span className="block truncate text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Pages / Visitor
              </span>
              <StatInfoButton
                title="Pages per Visitor"
                description="Measures browsing depth — the average number of pages viewed by each visitor in the selected period."
                formula="screenPageViews ÷ activeUsers"
                comparison="((Current Ratio − Prev Ratio) ÷ Prev Ratio) × 100"
                align="left-to-right"
              />
            </div>
            {snapshot === null && snapshotLoading ? (
              <div className="mt-3 h-8 w-16 animate-pulse rounded-lg bg-border-subtle/60" />
            ) : (
              <p className={`mt-2.5 text-3xl font-semibold tracking-tight tabular-nums transition-colors duration-300 ${ratioFlash.textFlashClass}`}>
                {snapshot && snapshot.todayVisitors > 0
                  ? (snapshot.todayPageViews / snapshot.todayVisitors).toFixed(1)
                  : "—"}
              </p>
            )}
            <Sparkline
              values={
                snapshot?.dailyTrend && snapshot.dailyTrend.length >= 2
                  ? snapshot.dailyTrend.map((d) =>
                    d.visitors > 0 ? Number((d.pageViews / d.visitors).toFixed(1)) : 0
                  )
                  : snapshot && snapshot.prevVisitors !== undefined && snapshot.prevPageViews !== undefined
                    ? [
                      snapshot.prevVisitors > 0
                        ? Number((snapshot.prevPageViews / snapshot.prevVisitors).toFixed(1))
                        : 0,
                      snapshot.todayVisitors > 0
                        ? Number((snapshot.todayPageViews / snapshot.todayVisitors).toFixed(1))
                        : 0,
                    ]
                    : []
              }
              changePct={
                snapshot && snapshot.prevVisitors !== undefined
                  ? calcPctChange(
                    snapshot.todayVisitors > 0
                      ? snapshot.todayPageViews / snapshot.todayVisitors
                      : 0,
                    snapshot.prevVisitors > 0 && snapshot.prevPageViews !== undefined
                      ? snapshot.prevPageViews / snapshot.prevVisitors
                      : 0
                  )
                  : undefined
              }
            />
          </div>

          <div className="glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-status-live/75 bg-gradient-to-br from-[#297757]/[0.07] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-5">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Top Country
                </span>
                <StatInfoButton
                  title="Top Country"
                  description="Country sending the highest number of active users during the selected period."
                  formula="max(country.activeUsers) in selected range"
                  align="right-to-left"
                />
              </div>
              <span className="text-[11px] text-status-live font-semibold">
                {snapshot?.topCountries?.[0] ? `${snapshot.topCountries[0].activeUsers} live` : ""}
              </span>
            </div>
            {snapshot === null && snapshotLoading ? (
              <div className="mt-3 h-7 w-28 animate-pulse rounded-lg bg-border-subtle/60" />
            ) : (
              <p className="mt-2.5 truncate text-xl font-semibold tracking-tight">
                {snapshot?.topCountries?.[0]?.country ?? "—"}
              </p>
            )}
          </div>

          <div className="glass-panel hover-card relative col-span-2 rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight/85 bg-gradient-to-br from-[#ffc53a]/[0.13] via-transparent to-transparent hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent p-4 sm:p-5 lg:col-span-2">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  {datePreset === "today"
                    ? "Top Traffic Source Today"
                    : `Top Source (${DATE_PRESETS.find((p) => p.value === datePreset)?.label ?? ""})`}
                </span>
                <StatInfoButton
                  title="Top Traffic Source"
                  description="Highest-volume acquisition source and medium driving sessions in the selected range."
                  formula="max(sessionSourceMedium.sessions)"
                  align="right"
                />
              </div>
              <span className="shrink-0 text-[11px] font-semibold text-brand-primary dark:text-brand-highlight">
                {snapshot?.topSources?.[0] ? `${snapshot.topSources[0].sessions} sessions` : ""}
              </span>
            </div>
            <p className="mt-2.5 truncate text-xl font-semibold tracking-tight">
              {snapshot?.topSources?.[0]?.source ?? "—"}
            </p>
          </div>
        </section>

        {/* Active Users by Device Pie Card + GA4-Style Interactive Trend Chart */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <DevicePieCard
            devices={snapshot?.devices ?? []}
            rangeLabel={DATE_PRESETS.find((p) => p.value === datePreset)?.label ?? "Last 7 days"}
          />
          <AnalyticsTrendChart
            className="flex flex-col justify-between lg:col-span-2"
            data={snapshot?.dailyTrend ?? []}
            totalVisitors={snapshot?.todayVisitors ?? 0}
            totalPageViews={snapshot?.todayPageViews ?? 0}
            rangeLabel={DATE_PRESETS.find((p) => p.value === datePreset)?.label ?? "Last 7 days"}
          />
        </section>

        {/* Website Breakdown (shown when All Websites is selected) */}
        {selectedSite === "all" && snapshot?.siteBreakdown && (
          <section className="glass-panel rounded-2xl border border-border-subtle p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Websites Overview</h3>
              <span className="text-xs text-text-muted">Click a site to filter</span>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {snapshot.siteBreakdown.map((site) => (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => setSelectedSite(site.id)}
                  className="hover-card rounded-xl border border-border-subtle bg-bg-primary/70 p-3.5 text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-text-primary">{site.name}</span>
                    <span className="text-xs font-semibold text-status-live">
                      {site.activeUsers} live
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-text-muted">
                    {site.todayVisitors.toLocaleString()} visitors today
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* GA4-Style Report Cards (in Hunarho Glass Style) */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Active Users by Country (with World Heat Map) */}
          <div className="glass-panel hover-card flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-status-live/70 bg-gradient-to-br from-[#297757]/[0.06] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5 md:col-span-2 lg:col-span-2">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold">
                  <Globe className="h-4 w-4 text-status-live" />
                  Active users by Country
                </h3>
                <span className="h-2 w-2 rounded-full bg-status-live" />
              </div>
              <div className="mt-4 grid grid-cols-1 items-center gap-5 sm:grid-cols-5">
                <div className="sm:col-span-3">
                  <WorldHeatMap countries={snapshot?.topCountries ?? []} />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between border-b border-border-subtle pb-2 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                    <span>Country</span>
                    <span>Active Users</span>
                  </div>
                  <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto overflow-x-hidden pr-1">
                    {(showAllCountries
                      ? snapshot?.topCountries ?? []
                      : (snapshot?.topCountries ?? []).slice(0, 6)
                    ).map((c, idx) => {
                      const pct = Math.round((c.activeUsers / maxCountryUsers) * 100);
                      return (
                        <div key={`${c.country}-${idx}`} className="hover-row space-y-1 px-1.5 py-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="truncate pr-2">{c.country}</span>
                            <span className="font-semibold tabular-nums text-status-live">
                              {c.activeUsers}
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-bg-primary">
                            <div
                              className="h-full rounded-full bg-status-live transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-[11px] text-text-muted">
              <span>{DATE_PRESETS.find((p) => p.value === datePreset)?.label}</span>
              <div className="flex items-center gap-3">
                {(snapshot?.topCountries?.length ?? 0) > 6 && (
                  <button
                    type="button"
                    onClick={() => setShowAllCountries((v) => !v)}
                    className="font-semibold text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    {showAllCountries
                      ? "Show less"
                      : `Show more (${(snapshot?.topCountries?.length ?? 0) - 6})`}
                  </button>
                )}
                <Link
                  href="/countries"
                  className="group inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline dark:text-brand-highlight"
                >
                  <span>View countries</span>
                  <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Views by Page Title */}
          <div className="glass-panel hover-card flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.18] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Views by Page title</h3>
                <span className="h-2 w-2 rounded-full bg-brand-primary dark:bg-brand-highlight" />
              </div>
              <div className="mt-4 flex items-center justify-between border-b border-border-subtle pb-2 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                <span>Page Title</span>
                <span>Views</span>
              </div>
              <div className="mt-3 max-h-60 space-y-2.5 overflow-y-auto overflow-x-hidden pr-1">
                {(snapshot?.topPages ?? []).map((item, idx) => {
                  const pct = Math.round((item.activeUsers / maxPageUsers) * 100);
                  return (
                    <div key={`${item.page}-${item.path ?? ""}-${idx}`} className="hover-row space-y-1 px-1.5 py-1">
                      <div className="flex items-center justify-between gap-2 text-xs leading-tight">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-text-primary">{item.page}</p>
                          {item.path && (
                            <p className="mt-0.5 truncate font-mono text-[10px] text-text-muted">
                              {item.path === "/" ? "/ (Landing page)" : item.path}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums text-brand-primary dark:text-brand-highlight">
                          {item.activeUsers}
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-bg-primary">
                        <div className="h-full rounded-full bg-brand-primary transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-[11px] text-text-muted">
              <span>{DATE_PRESETS.find((p) => p.value === datePreset)?.label}</span>
              <Link
                href="/pages"
                className="group inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline dark:text-brand-highlight"
              >
                <span>View pages</span>
                <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
              </Link>
            </div>
          </div>

          {/* Active Users by City */}
          <div className="glass-panel hover-card flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-status-live/70 bg-gradient-to-br from-[#297757]/[0.06] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Active users by City</h3>
                <span className="h-2 w-2 rounded-full bg-status-live" />
              </div>
              <div className="mt-4 flex items-center justify-between border-b border-border-subtle pb-2 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                <span>City</span>
                <span>Active Users</span>
              </div>
              <div className="mt-3 max-h-80 space-y-3 overflow-y-auto overflow-x-hidden pr-1">
                {(showAllCities
                  ? snapshot?.topCities ?? []
                  : (snapshot?.topCities ?? []).slice(0, 6)
                ).map((c, idx) => {
                  const maxCity = Math.max(...(snapshot?.topCities?.map((x) => x.activeUsers) ?? [1]), 1);
                  const pct = Math.round((c.activeUsers / maxCity) * 100);
                  return (
                    <div key={`${c.city}-${idx}`} className="hover-row space-y-1 px-1.5 py-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2">{c.city}</span>
                        <span className="font-semibold tabular-nums text-status-live">{c.activeUsers}</span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-bg-primary">
                        <div className="h-full rounded-full bg-status-live transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-[11px] text-text-muted">
              <span>{DATE_PRESETS.find((p) => p.value === datePreset)?.label}</span>
              <div className="flex items-center gap-3">
                {(snapshot?.topCities?.length ?? 0) > 6 && (
                  <button
                    type="button"
                    onClick={() => setShowAllCities((v) => !v)}
                    className="font-semibold text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    {showAllCities
                      ? "Show less"
                      : `Show more (${(snapshot?.topCities?.length ?? 0) - 6})`}
                  </button>
                )}
                <Link
                  href="/cities"
                  className="group inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline dark:text-brand-highlight"
                >
                  <span>View cities</span>
                  <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Sessions by Primary Channel */}
          <div className="glass-panel hover-card flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.18] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Sessions by Primary Channel</h3>
                <span className="h-2 w-2 rounded-full bg-brand-primary dark:bg-brand-highlight" />
              </div>
              <div className="mt-4 flex items-center justify-between border-b border-border-subtle pb-2 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                <span>Channel</span>
                <span>Sessions</span>
              </div>
              <div className="mt-3 space-y-3">
                {(snapshot?.topChannels ?? []).map((ch, idx) => {
                  const maxCh = Math.max(...(snapshot?.topChannels?.map((x) => x.sessions) ?? [1]), 1);
                  const pct = Math.round((ch.sessions / maxCh) * 100);
                  return (
                    <div key={`${ch.channel}-${idx}`} className="hover-row space-y-1 px-1.5 py-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2">{ch.channel}</span>
                        <span className="font-semibold tabular-nums text-brand-primary dark:text-brand-highlight">
                          {ch.sessions}
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-bg-primary">
                        <div className="h-full rounded-full bg-brand-primary transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-[11px] text-text-muted">
              <span>{DATE_PRESETS.find((p) => p.value === datePreset)?.label}</span>
              <Link
                href="/traffic"
                className="group inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline dark:text-brand-highlight"
              >
                <span>View traffic</span>
                <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
              </Link>
            </div>
          </div>

          {/* Sessions by Source / Medium */}
          <div className="glass-panel hover-card flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight/85 bg-gradient-to-br from-[#ffc53a]/[0.12] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Sessions by Source / Medium</h3>
                <span className="h-2 w-2 rounded-full bg-brand-highlight" />
              </div>
              <div className="mt-4 flex items-center justify-between border-b border-border-subtle pb-2 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                <span>Source / Medium</span>
                <span>Sessions</span>
              </div>
              <div className="mt-3 space-y-3">
                {(snapshot?.topSources ?? []).map((s, idx) => {
                  const maxSrc = Math.max(...(snapshot?.topSources?.map((x) => x.sessions) ?? [1]), 1);
                  const pct = Math.round((s.sessions / maxSrc) * 100);
                  return (
                    <div key={`${s.source}-${idx}`} className="hover-row space-y-1 px-1.5 py-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2">{s.source}</span>
                        <span className="font-semibold tabular-nums">{s.sessions}</span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-bg-primary">
                        <div className="h-full rounded-full bg-brand-highlight transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-[11px] text-text-muted">
              <span>{DATE_PRESETS.find((p) => p.value === datePreset)?.label}</span>
              <Link
                href="/sources"
                className="group inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline dark:text-brand-highlight"
              >
                <span>View sources</span>
                <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
              </Link>
            </div>
          </div>

        </section>
      </main>

      {/* Slide-Over Chat History Side Window */}
      {historyOpen && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="animate-fade-in fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setHistoryOpen(false)}
          />
          <aside className="glass-panel animate-slide-in-right relative z-50 flex h-full w-full max-w-md flex-col border-l border-border-subtle shadow-2xl">
            <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-brand-primary dark:text-brand-highlight" />
                <h2 className="text-base font-semibold">Chat History</h2>
                <span className="rounded-full bg-bg-accent-soft/60 px-2 py-0.5 text-xs font-semibold text-brand-primary dark:text-brand-highlight">
                  {chatHistory.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {chatHistory.length > 0 && (
                  <button
                    onClick={clearChatHistory}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-text-muted hover:bg-red-500/10 hover:text-red-500 transition cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
                <button
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close chat history"
                  className="rounded-lg p-1.5 text-text-muted hover:bg-bg-accent-soft hover:text-text-primary transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {chatHistory.length === 0 ? (
                <p className="py-12 text-center text-sm text-text-muted">
                  No chat history yet. Ask a question to get started.
                </p>
              ) : (
                chatHistory.map((item) => (
                  <div
                    key={item.id}
                    className="group relative flex items-start gap-2 rounded-2xl border border-border-subtle bg-bg-primary p-3.5 hover:border-brand-primary transition"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setHistoryOpen(false);
                        if (item.sessionId) {
                          router.push(`/chat?${buildFilterParams({ sessionId: item.sessionId })}`);
                        } else {
                          router.push(`/chat?${buildFilterParams({ q: item.query })}`);
                        }
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-brand-primary dark:text-brand-highlight">
                        <span className="truncate">
                          {item.sessionId?.startsWith("live_") ? "🎙 " : ""}
                          {item.query}
                        </span>
                        <span className="shrink-0 font-normal text-text-muted">{item.timestamp}</span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-text-primary">
                        {item.answer}
                      </p>
                      {item.count && item.count > 1 && (
                        <span className="mt-2 inline-block rounded-full bg-brand-primary/15 px-2 py-0.5 text-[10px] font-semibold text-brand-primary dark:text-brand-highlight">
                          {item.count} messages in session →
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteChatSessionItem(item)}
                      title="Delete session"
                      aria-label="Delete chat session"
                      className="shrink-0 rounded-lg p-1.5 text-text-muted opacity-70 hover:bg-red-500/10 hover:text-red-500 hover:opacity-100 transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </AuroraBackground>
  );
}
