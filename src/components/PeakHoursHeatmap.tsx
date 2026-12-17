"use client";

import { useMemo, useState } from "react";
import { Flame } from "lucide-react";
import type { HourlyCell } from "@/lib/ga4";
import { StatInfoButton } from "@/components/StatInfoButton";

interface PeakHoursHeatmapProps {
  cells: HourlyCell[];
  rangeLabel: string;
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

function formatHour(h: number): string {
  if (h === 0) return "12a";
  if (h < 12) return `${h}a`;
  if (h === 12) return "12p";
  return `${h - 12}p`;
}

/**
 * 7x24 Day-of-Week x Hour heatmap highlighting when visitors are most active.
 */
export function PeakHoursHeatmap({ cells, rangeLabel }: PeakHoursHeatmapProps) {
  const [hovered, setHovered] = useState<HourlyCell | null>(null);

  const { grid, maxUsers, peakCell } = useMemo(() => {
    const map = new Map<string, number>();
    let max = 0;
    let peak: HourlyCell | null = null;

    for (const c of cells) {
      const key = `${c.dayOfWeek}-${c.hour}`;
      const val = (map.get(key) ?? 0) + c.activeUsers;
      map.set(key, val);
      if (val > max) {
        max = val;
        peak = { dayOfWeek: c.dayOfWeek, hour: c.hour, activeUsers: val };
      }
    }

    return { grid: map, maxUsers: Math.max(max, 1), peakCell: peak };
  }, [cells]);

  return (
    <section className="glass-panel hover-card relative rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight/90 bg-gradient-to-br from-[#ffc53a]/[0.10] via-transparent to-[#cdd4fb]/[0.14] hover:z-30 focus-within:z-30 dark:border-t-border-subtle dark:from-transparent dark:to-transparent p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-brand-highlight" />
          <h3 className="text-sm font-semibold">Peak Traffic Hours Heatmap</h3>
          <StatInfoButton
            title="Peak Traffic Hours Heatmap"
            description="7×24 activity grid mapping active users across days of the week and hours of the day."
            formula="Cell Intensity = 0.25 + 0.75 × (cell.activeUsers ÷ maxUsers)"
            comparison="Peak badge identifies max(dayOfWeek × hour)"
          />
        </div>
        <div className="flex items-center gap-3 text-[11px] text-text-muted">
          {peakCell && peakCell.activeUsers > 0 && (
            <span className="rounded-full bg-brand-highlight/15 px-2.5 py-0.5 font-semibold text-brand-highlight">
              Peak: {DAY_NAMES[peakCell.dayOfWeek] ?? "Day"} • {formatHour(peakCell.hour)} (
              {peakCell.activeUsers} users)
            </span>
          )}
          <span>{rangeLabel}</span>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto print:overflow-visible">
        <div className="min-w-[540px] space-y-1.5 print:min-w-0">
          {/* Hour Header */}
          <div className="grid grid-cols-[40px_repeat(24,minmax(0,1fr))] gap-1 text-[9px] text-text-muted">
            <span />
            {HOURS.map((h) => (
              <span key={h} className="text-center tabular-nums">
                {h % 3 === 0 ? formatHour(h) : ""}
              </span>
            ))}
          </div>

          {DAY_NAMES.map((dayLabel, dayIdx) => (
            <div
              key={dayLabel}
              className="grid grid-cols-[40px_repeat(24,minmax(0,1fr))] items-center gap-1"
            >
              <span className="text-[11px] font-medium text-text-muted">{dayLabel}</span>
              {HOURS.map((hour) => {
                const count = grid.get(`${dayIdx}-${hour}`) ?? 0;
                const intensity = count > 0 ? 0.25 + 0.75 * (count / maxUsers) : 0;
                return (
                  <div
                    key={hour}
                    onMouseEnter={() => setHovered({ dayOfWeek: dayIdx, hour, activeUsers: count })}
                    onMouseLeave={() => setHovered(null)}
                    className="h-5 rounded-[4px] border border-border-subtle/40 transition-transform duration-150 hover:scale-110 hover:border-brand-highlight cursor-pointer"
                    style={{
                      backgroundColor:
                        count > 0
                          ? `rgba(56, 161, 118, ${intensity.toFixed(2)})`
                          : "color-mix(in srgb, var(--bg-primary) 75%, transparent)",
                    }}
                    title={`${dayLabel} ${formatHour(hour)}: ${count} active users`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted print:justify-end">
        <span className="print:hidden">
          {hovered
            ? `${DAY_NAMES[hovered.dayOfWeek]} at ${formatHour(hovered.hour)}: ${hovered.activeUsers} active users`
            : "Hover over any time slot to inspect activity"}
        </span>
        <div className="flex items-center gap-1.5">
          <span>Low</span>
          {[0.15, 0.4, 0.7, 1].map((alpha) => (
            <span
              key={alpha}
              className="h-2.5 w-2.5 rounded-[3px]"
              style={{ backgroundColor: `rgba(56, 161, 118, ${alpha})` }}
            />
          ))}
          <span>High</span>
        </div>
      </div>
    </section>
  );
}
