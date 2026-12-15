"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { DeviceMetric } from "@/lib/ga4";

interface DevicePieCardProps {
  devices: DeviceMetric[];
  rangeLabel: string;
  className?: string;
}

const SLICE_COLORS = [
  "#ffc53a", // Brand highlight gold
  "#5b59c7", // Brand indigo
  "#34d399", // Emerald live
  "#38bdf8", // Sky blue
  "#f472b6", // Pink accent
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

/**
 * Glassmorphic card rendering Active users by Device as an interactive pie/donut chart
 * paired with a per-device legend and breakdown.
 */
export function DevicePieCard({ devices, rangeLabel, className = "" }: DevicePieCardProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const totalUsers = useMemo(
    () => devices.reduce((sum, d) => sum + d.activeUsers, 0),
    [devices]
  );

  const slices = useMemo(() => {
    if (totalUsers <= 0 || devices.length === 0) return [];
    let currentAngle = 0;
    return devices.map((d, idx) => {
      const share = d.activeUsers / totalUsers;
      const sweep = share * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sweep;
      currentAngle = endAngle;
      const exactPct = share * 100;
      const pctLabel = exactPct.toFixed(1).replace(/\.0$/, "");
      return {
        ...d,
        idx,
        pct: exactPct,
        pctLabel,
        startAngle,
        endAngle,
        sweep,
        color: SLICE_COLORS[idx % SLICE_COLORS.length],
      };
    });
  }, [devices, totalUsers]);

  const activeSlice = hoverIdx !== null ? slices[hoverIdx] ?? null : null;

  return (
    <div
      className={`glass-panel hover-card flex flex-col justify-between rounded-2xl border border-border-subtle border-t-2 border-t-brand-highlight bg-gradient-to-br from-[#ffc53a]/[0.08] via-transparent to-[#cdd4fb]/[0.12] dark:border-t-brand-highlight/75 dark:from-[#ffc53a]/[0.07] dark:to-[#36348E]/[0.14] p-5 ${className}`}
    >
      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Active users by Device</h3>
          <span className="h-2 w-2 rounded-full bg-brand-highlight" />
        </div>

        {/* Interactive Pie / Donut Chart */}
        <div className="mt-4 flex flex-col items-center">
          {slices.length === 0 ? (
            <div className="flex h-36 w-36 items-center justify-center rounded-full border-4 border-dashed border-border-subtle text-center text-xs text-text-muted">
              No device data
            </div>
          ) : (
            <div className="relative h-36 w-36 select-none">
              <svg viewBox="0 0 160 160" className="h-full w-full overflow-visible">
                {slices.map((s) => {
                  const isHovered = hoverIdx === s.idx;
                  const outerR = isHovered ? 70 : 66;
                  const innerR = 42;
                  const isFullCircle = s.sweep >= 359.5;

                  if (isFullCircle) {
                    return (
                      <circle
                        key={`${s.device}-${s.idx}`}
                        cx={80}
                        cy={80}
                        r={(outerR + innerR) / 2}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={outerR - innerR}
                        className="cursor-pointer transition-all duration-200"
                        onMouseEnter={() => setHoverIdx(s.idx)}
                        onMouseLeave={() => setHoverIdx(null)}
                      />
                    );
                  }

                  const gap = slices.length > 1 ? 1.5 : 0;
                  const dPath = describeDonutArc(
                    80,
                    80,
                    outerR,
                    innerR,
                    s.startAngle + gap / 2,
                    s.endAngle - gap / 2
                  );

                  return (
                    <path
                      key={`${s.device}-${s.idx}`}
                      d={dPath}
                      fill={s.color}
                      opacity={hoverIdx !== null && !isHovered ? 0.45 : 1}
                      style={
                        isHovered
                          ? { filter: `drop-shadow(0 0 8px ${s.color}88)` }
                          : undefined
                      }
                      className="cursor-pointer transition-all duration-200"
                      onMouseEnter={() => setHoverIdx(s.idx)}
                      onMouseLeave={() => setHoverIdx(null)}
                    />
                  );
                })}
              </svg>

              {/* Center Metric Readout */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-semibold leading-none tabular-nums">
                  {activeSlice ? `${activeSlice.pctLabel}%` : totalUsers.toLocaleString()}
                </span>
                <span className="mt-1 max-w-[74px] truncate text-[10px] font-medium capitalize text-text-muted">
                  {activeSlice ? activeSlice.device : "Total users"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Device Legend & Breakdown */}
        <div className="mt-4 space-y-2.5">
          {slices.map((s) => {
            const isHovered = hoverIdx === s.idx;
            return (
              <div
                key={`${s.device}-${s.idx}`}
                onMouseEnter={() => setHoverIdx(s.idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className={`space-y-1 rounded-lg px-1.5 py-1 transition-colors cursor-default ${
                  isHovered ? "bg-bg-primary/70" : ""
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 capitalize">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.device}
                  </span>
                  <span className="font-semibold tabular-nums text-text-primary">
                    {s.activeUsers.toLocaleString()}{" "}
                    <span className="text-text-muted">({s.pctLabel}%)</span>
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-bg-primary">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${s.pct}%`, backgroundColor: s.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-[11px] text-text-muted">
        <span>{rangeLabel}</span>
        <Link
          href="/tech"
          className="group inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline dark:text-brand-highlight"
        >
          <span>View tech</span>
          <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
        </Link>
      </div>
    </div>
  );
}
