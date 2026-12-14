"use client";

export function ShareCell({
  value,
  total,
  accentClass = "bg-brand-primary",
}: {
  value: number;
  total: number;
  accentClass?: string;
}) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="inline-flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5 tabular-nums">
        <span className="font-semibold text-text-primary">{value.toLocaleString()}</span>
        <span className="rounded-md bg-bg-primary/80 px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
          {pct.toFixed(1)}%
        </span>
      </div>
      <div className="h-1 w-16 overflow-hidden rounded-full bg-bg-primary">
        <div
          className={`h-full rounded-full ${accentClass}`}
          style={{ width: `${Math.min(100, Math.round(pct))}%` }}
        />
      </div>
    </div>
  );
}

export function EngagementBadge({ rate }: { rate: number }) {
  const pct = rate * 100;
  const tone =
    pct >= 40
      ? "bg-status-live/15 text-status-live"
      : pct > 0
      ? "bg-brand-primary/15 text-brand-primary dark:text-brand-highlight"
      : "bg-bg-primary/60 text-text-muted";

  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${tone}`}
    >
      {pct.toFixed(2)}%
    </span>
  );
}
