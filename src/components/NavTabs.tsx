"use client";

import Link from "next/link";
import { BarChart3, LayoutDashboard, Megaphone, TrendingUp } from "lucide-react";

export type NavTabId = "overview" | "manager" | "detailed" | "ads";

const NAV_ITEMS: Array<{
  id: NavTabId;
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", href: "/", label: "Overview", icon: LayoutDashboard },
  { id: "manager", href: "/manager", label: "Insights", icon: TrendingUp },
  { id: "detailed", href: "/analytics", label: "Detailed", icon: BarChart3 },
  { id: "ads", href: "/ads", label: "Meta Ads", icon: Megaphone },
];

/**
 * Shared top navigation tabs rendered flush against the header bottom border
 * with an animated gradient active bar and soft hover pill states.
 */
export function NavTabs({ active }: { active: NavTabId }) {
  return (
    <div className="no-print hidden items-center gap-4 md:flex">
      <span className="h-4 w-px bg-border-subtle/80" aria-hidden="true" />
      <nav aria-label="Primary navigation" className="flex h-14 items-stretch gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === active;
          return (
            <Link
              key={item.id}
              href={item.href}
              className="group relative flex items-center px-1"
            >
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-all duration-200 ${
                  isActive
                    ? "font-semibold text-text-primary"
                    : "font-medium text-text-muted group-hover:bg-bg-primary/70 group-hover:text-text-primary dark:group-hover:bg-white/[0.05]"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 transition-colors duration-200 ${
                    isActive
                      ? "text-brand-primary dark:text-brand-highlight"
                      : "text-text-muted/80 group-hover:text-brand-primary dark:group-hover:text-brand-highlight"
                  }`}
                />
                <span>{item.label}</span>
              </span>

              <span
                className={`pointer-events-none absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-brand-primary via-[#7c7af2] to-brand-highlight transition-all duration-200 ${
                  isActive
                    ? "opacity-100 scale-x-100 shadow-[0_-2px_10px_rgba(91,89,199,0.55)]"
                    : "opacity-0 scale-x-50 group-hover:opacity-60 group-hover:scale-x-100"
                }`}
              />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
