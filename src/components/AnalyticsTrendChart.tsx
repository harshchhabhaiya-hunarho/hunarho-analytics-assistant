"use client";

import { useMemo, useState } from "react";
import type { DailyTrendPoint } from "@/lib/ga4";
import { niceChartMax } from "@/lib/dateRange";

interface AnalyticsTrendChartProps {
  data: DailyTrendPoint[];
  prevData?: DailyTrendPoint[];
  totalVisitors: number;
  totalPageViews: number;
  rangeLabel: string;
  className?: string;
}

function formatGaDate(yyyymmdd: string): string {
  if (yyyymmdd.length !== 8) return yyyymmdd;
  const y = Number(yyyymmdd.slice(0, 4));
  const m = Number(yyyymmdd.slice(4, 6)) - 1;
  const d = Number(yyyymmdd.slice(6, 8));
  return new Date(y, m, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function AnalyticsTrendChart({
  data,
  prevData = [],
  totalVisitors,
  totalPageViews,
  rangeLabel,
  className = "",
}: AnalyticsTrendChartProps) {
  const [metric, setMetric] = useState<"visitors" | "pageViews">("visitors");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [comparePrev, setComparePrev] = useState(false);

  const width = 760;
  const height = 210;
  const padL = 12;
  const padR = 40;
  const padT = 14;
  const padB = 28;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const values = useMemo(
    () => data.map((d) => (metric === "visitors" ? d.visitors : d.pageViews)),
    [data, metric]
  );

  const prevValues = useMemo(
    () => prevData.map((d) => (metric === "visitors" ? d.visitors : d.pageViews)),
    [prevData, metric]
  );

  const canCompare = prevValues.length > 0 && data.length > 0;

  const maxVal = useMemo(() => {
    const curMax = Math.max(...values, 0);
    const prevMax = comparePrev && canCompare ? Math.max(...prevValues, 0) : 0;
    return niceChartMax(Math.max(curMax, prevMax));
  }, [values, prevValues, comparePrev, canCompare]);

  const points = useMemo(() => {
    if (values.length === 0) return [];
    return values.map((v, i) => {
      const x =
        values.length === 1 ? padL + chartW / 2 : padL + (i / (values.length - 1)) * chartW;
      const y = padT + chartH - (v / maxVal) * chartH;
      const prevMatch =
        prevValues.length > 0 ? prevValues[Math.min(i, prevValues.length - 1)] : undefined;
      return {
        x,
        y,
        v,
        date: data[i]?.date ?? "",
        prevV: prevMatch,
        prevDate: prevData[Math.min(i, Math.max(prevData.length - 1, 0))]?.date ?? "",
      };
    });
  }, [values, prevValues, maxVal, chartW, chartH, data, prevData]);

  const linePath = useMemo(() => {
    if (points.length === 0) return "";
    return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  }, [points]);

  const prevLinePath = useMemo(() => {
    if (!comparePrev || !canCompare || prevValues.length === 0) return "";
    return prevValues
      .map((v, i) => {
        const x =
          prevValues.length === 1
            ? padL + chartW / 2
            : padL + (i / (prevValues.length - 1)) * chartW;
        const y = padT + chartH - (v / maxVal) * chartH;
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  }, [comparePrev, canCompare, prevValues, chartW, chartH, maxVal]);

  const areaPath = useMemo(() => {
    if (points.length === 0) return "";
    const first = points[0];
    const last = points[points.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${padT + chartH} L ${first.x.toFixed(1)} ${padT + chartH} Z`;
  }, [linePath, points, chartH]);

  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;
  const prevPoint = hoverIdx !== null && hoverIdx > 0 ? points[hoverIdx - 1] : null;
  const hoverPct =
    activePoint && prevPoint
      ? prevPoint.v > 0
        ? Math.round(((activePoint.v - prevPoint.v) / prevPoint.v) * 100)
        : activePoint.v > 0
          ? 100
          : 0
      : null;

  return (
    <section className={`glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.20] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5 sm:p-6 ${className}`}>
      {/* Top Metric Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-4">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setMetric("visitors")}
            className={`hover-pill rounded-lg px-1.5 py-0.5 text-left cursor-pointer ${
              metric === "visitors" ? "opacity-100" : "opacity-55 hover:opacity-90"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Active users
            </span>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums">
              {totalVisitors.toLocaleString()}
            </p>
            {metric === "visitors" && (
              <span className="mt-1 block h-0.5 w-full rounded-full bg-brand-primary dark:bg-brand-highlight" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMetric("pageViews")}
            className={`hover-pill rounded-lg px-1.5 py-0.5 text-left cursor-pointer ${
              metric === "pageViews" ? "opacity-100" : "opacity-55 hover:opacity-90"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Views
            </span>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums">
              {totalPageViews.toLocaleString()}
            </p>
            {metric === "pageViews" && (
              <span className="mt-1 block h-0.5 w-full rounded-full bg-brand-primary dark:bg-brand-highlight" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {canCompare && (
            <button
              type="button"
              onClick={() => setComparePrev((c) => !c)}
              className={`hover-pill inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                comparePrev
                  ? "border-brand-highlight bg-brand-highlight/20 text-text-primary"
                  : "border-border-subtle bg-bg-primary/70 text-text-muted hover:border-brand-primary hover:text-text-primary"
              }`}
              title="Overlay previous matching period"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-brand-highlight" />
              Compare prev
            </button>
          )}
          <span className="text-xs text-text-muted">{rangeLabel}</span>
        </div>
      </div>

      {/* Interactive SVG Line Chart */}
      <div className="relative mt-4 w-full select-none">
        {points.length === 0 ? (
          <div className="flex h-44 items-center justify-center text-xs text-text-muted">
            No daily trend data available for this range.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-52 w-full overflow-visible"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="hunarhoTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5b59c7" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#5b59c7" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines + Y-axis labels */}
            {[0, 0.5, 1].map((ratio) => {
              const y = padT + chartH - ratio * chartH;
              const label = Math.round(ratio * maxVal);
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    stroke="currentColor"
                    className="text-border-subtle"
                    strokeWidth="1"
                  />
                  <text
                    x={width - padR + 8}
                    y={y + 4}
                    className="fill-text-muted text-[10px] tabular-nums"
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            {/* Previous Period Overlay Curve */}
            {comparePrev && prevLinePath && (
              <path
                d={prevLinePath}
                fill="none"
                stroke="#ffc53a"
                strokeWidth="2"
                strokeDasharray="4 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Area & Line */}
            {points.length > 1 ? (
              <>
                <path d={areaPath} fill="url(#hunarhoTrendFill)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="#5b59c7"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              points[0] && (
                <circle
                  cx={points[0].x}
                  cy={points[0].y}
                  r="5"
                  fill="#5b59c7"
                />
              )
            )}

            {/* Hover Crosshair & Dot */}
            {activePoint && (
              <g>
                <line
                  x1={activePoint.x}
                  y1={padT}
                  x2={activePoint.x}
                  y2={padT + chartH}
                  stroke="currentColor"
                  className="text-text-muted/40"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="5"
                  className="fill-brand-highlight stroke-bg-surface"
                  strokeWidth="2"
                />
              </g>
            )}

            {/* Invisible Hover Hit Targets */}
            {points.map((p, idx) => (
              <rect
                key={idx}
                x={p.x - chartW / Math.max(points.length * 2, 2)}
                y={padT}
                width={chartW / Math.max(points.length, 1)}
                height={chartH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx(idx)}
              />
            ))}

            {/* X-axis Start / Mid / End Dates */}
            {points.length > 0 && (
              <>
                <text x={padL} y={height - 4} className="fill-text-muted text-[10px]">
                  {formatGaDate(points[0].date)}
                </text>
                {points.length > 2 && (
                  <text
                    x={padL + chartW / 2}
                    y={height - 4}
                    textAnchor="middle"
                    className="fill-text-muted text-[10px]"
                  >
                    {formatGaDate(points[Math.floor(points.length / 2)].date)}
                  </text>
                )}
                <text
                  x={width - padR}
                  y={height - 4}
                  textAnchor="end"
                  className="fill-text-muted text-[10px]"
                >
                  {formatGaDate(points[points.length - 1].date)}
                </text>
              </>
            )}
          </svg>
        )}

        {/* Hover Tooltip */}
        {activePoint && (
          <div className="pointer-events-none absolute right-12 top-2 rounded-xl border border-border-subtle bg-bg-surface/95 px-3.5 py-2 text-xs shadow-xl backdrop-blur-xl">
            <p className="text-[11px] text-text-muted">{formatGaDate(activePoint.date)}</p>
            <div className="mt-1 flex items-center gap-3">
              <span className="font-semibold">
                {metric === "visitors" ? "Active users" : "Views"}:{" "}
                <span className="tabular-nums">{activePoint.v.toLocaleString()}</span>
              </span>
              {hoverPct !== null && (
                <span
                  className={`font-semibold tabular-nums ${
                    hoverPct >= 0 ? "text-status-live" : "text-red-500"
                  }`}
                >
                  {hoverPct >= 0 ? "↑" : "▼"} {Math.abs(hoverPct)}%
                </span>
              )}
            </div>
            {comparePrev && activePoint.prevV !== undefined && (
              <p className="mt-1 text-[11px] text-text-muted">
                Prev ({formatGaDate(activePoint.prevDate)}):{" "}
                <span className="font-semibold tabular-nums text-brand-highlight">
                  {activePoint.prevV.toLocaleString()}
                </span>
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
