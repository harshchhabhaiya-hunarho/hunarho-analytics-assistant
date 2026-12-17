"use client";

import { useMemo, useState } from "react";
import type { MetaDailyTrendPoint } from "@/lib/metaAds";
import { niceChartMax } from "@/lib/dateRange";

interface MetaTrendChartProps {
  data: MetaDailyTrendPoint[];
  totalSpend: number;
  totalClicks: number;
  totalResults: number;
  currency: string;
  rangeLabel: string;
  className?: string;
}

function fmtCurrency(amount: number, currency: string): string {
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

function fmtIsoDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function MetaTrendChart({
  data,
  totalSpend,
  totalClicks,
  totalResults,
  currency,
  rangeLabel,
  className = "",
}: MetaTrendChartProps) {
  const [metric, setMetric] = useState<"spend" | "clicks" | "results">("spend");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const height = 210;
  const padL = 12;
  const padR = 46;
  const padT = 14;
  const padB = 28;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const values = useMemo(
    () =>
      data.map((d) =>
        metric === "spend" ? d.spend : metric === "clicks" ? d.clicks : d.results
      ),
    [data, metric]
  );

  const maxVal = useMemo(() => niceChartMax(Math.max(...values, 0)), [values]);

  const points = useMemo(() => {
    if (values.length === 0) return [];
    return values.map((v, i) => {
      const x =
        values.length === 1 ? padL + chartW / 2 : padL + (i / (values.length - 1)) * chartW;
      const y = padT + chartH - (v / maxVal) * chartH;
      return { x, y, v, date: data[i]?.date ?? "" };
    });
  }, [values, maxVal, chartW, chartH, data]);

  const linePath = useMemo(() => {
    if (points.length === 0) return "";
    return points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
  }, [points]);

  const areaPath = useMemo(() => {
    if (points.length === 0) return "";
    const first = points[0];
    const last = points[points.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${padT + chartH} L ${first.x.toFixed(1)} ${padT + chartH} Z`;
  }, [linePath, points, chartH]);

  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;
  const fmtValue = (v: number) =>
    metric === "spend" ? fmtCurrency(v, currency) : Math.round(v).toLocaleString();

  return (
    <section
      className={`glass-panel hover-card rounded-2xl border border-border-subtle border-t-2 border-t-brand-primary/75 bg-gradient-to-br from-[#cdd4fb]/[0.20] via-transparent to-transparent dark:border-t-border-subtle dark:from-transparent p-5 sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-4">
        <div className="flex flex-wrap items-center gap-5 sm:gap-7">
          <button
            type="button"
            onClick={() => setMetric("spend")}
            className={`hover-pill rounded-lg px-1.5 py-0.5 text-left cursor-pointer ${
              metric === "spend" ? "opacity-100" : "opacity-55 hover:opacity-90"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Amount Spent
            </span>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums">
              {fmtCurrency(totalSpend, currency)}
            </p>
            {metric === "spend" && (
              <span className="mt-1 block h-0.5 w-full rounded-full bg-brand-primary dark:bg-brand-highlight" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMetric("clicks")}
            className={`hover-pill rounded-lg px-1.5 py-0.5 text-left cursor-pointer ${
              metric === "clicks" ? "opacity-100" : "opacity-55 hover:opacity-90"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Clicks
            </span>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums">
              {totalClicks.toLocaleString()}
            </p>
            {metric === "clicks" && (
              <span className="mt-1 block h-0.5 w-full rounded-full bg-brand-primary dark:bg-brand-highlight" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMetric("results")}
            className={`hover-pill rounded-lg px-1.5 py-0.5 text-left cursor-pointer ${
              metric === "results" ? "opacity-100" : "opacity-55 hover:opacity-90"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Results
            </span>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums">
              {totalResults.toLocaleString()}
            </p>
            {metric === "results" && (
              <span className="mt-1 block h-0.5 w-full rounded-full bg-brand-primary dark:bg-brand-highlight" />
            )}
          </button>
        </div>

        <span className="text-xs font-medium text-text-muted">{rangeLabel}</span>
      </div>

      <div className="relative mt-4">
        {activePoint && (
          <div className="pointer-events-none mb-2 flex items-center justify-between rounded-xl border border-border-subtle bg-bg-surface/90 px-3 py-1.5 text-xs">
            <span className="font-medium text-text-muted">{fmtIsoDate(activePoint.date)}</span>
            <span className="font-semibold tabular-nums text-brand-primary dark:text-brand-highlight">
              {fmtValue(activePoint.v)}
            </span>
          </div>
        )}

        {points.length === 0 ? (
          <div className="flex h-44 items-center justify-center text-xs text-text-muted">
            No daily trend data for this window.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-48 w-full overflow-visible sm:h-52"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="metaTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5b59c7" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#5b59c7" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0, 0.5, 1].map((t) => {
              const y = padT + chartH * (1 - t);
              const labelVal = Math.round(maxVal * t);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={padL + chartW}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.08}
                    strokeDasharray={t === 0 ? undefined : "3 4"}
                  />
                  <text
                    x={padL + chartW + 6}
                    y={y + 3}
                    fontSize="10"
                    fill="currentColor"
                    opacity={0.5}
                    className="tabular-nums"
                  >
                    {labelVal >= 1000 ? `${(labelVal / 1000).toFixed(1)}k` : labelVal}
                  </text>
                </g>
              );
            })}

            <path d={areaPath} fill="url(#metaTrendFill)" />
            <path
              d={linePath}
              fill="none"
              stroke="#5b59c7"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map((p, idx) => {
              const showTick =
                points.length <= 7 ||
                idx === 0 ||
                idx === points.length - 1 ||
                idx % Math.ceil(points.length / 6) === 0;
              return (
                <g key={p.date || idx}>
                  {showTick && (
                    <text
                      x={p.x}
                      y={height - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fill="currentColor"
                      opacity={0.5}
                    >
                      {fmtIsoDate(p.date)}
                    </text>
                  )}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoverIdx === idx ? 5 : 2.5}
                    fill={hoverIdx === idx ? "#ffc53a" : "#5b59c7"}
                    stroke="#fff"
                    strokeWidth={hoverIdx === idx ? 2 : 0}
                  />
                  <rect
                    x={p.x - chartW / Math.max(points.length * 2, 2)}
                    y={padT}
                    width={chartW / Math.max(points.length, 1)}
                    height={chartH}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </section>
  );
}
