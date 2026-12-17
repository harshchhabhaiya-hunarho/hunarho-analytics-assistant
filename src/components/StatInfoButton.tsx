"use client";

import { useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";

interface StatInfoButtonProps {
  title: string;
  description: string;
  formula: string;
  comparison?: string;
  align?: "left" | "right" | "left-to-right" | "right-to-left";
}

/**
 * Compact accessible info trigger for KPI stat cards showing what the metric
 * measures along with the exact GA4 / math formula used to compute it.
 */
export function StatInfoButton({
  title,
  description,
  formula,
  comparison,
  align = "left",
}: StatInfoButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="no-print relative inline-flex shrink-0 items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`${title} formula and details`}
        aria-expanded={open}
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full transition-colors cursor-pointer ${
          open
            ? "bg-brand-primary/15 text-brand-primary dark:bg-brand-highlight/20 dark:text-brand-highlight"
            : "text-text-muted/75 hover:bg-brand-primary/10 hover:text-brand-primary dark:hover:bg-white/10 dark:hover:text-brand-highlight"
        }`}
      >
        <Info className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          role="tooltip"
          className={`animate-fade-up absolute top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-border-subtle bg-bg-surface/95 p-3 text-left shadow-2xl backdrop-blur-xl ${
            align === "right"
              ? "right-0"
              : align === "left-to-right"
                ? "left-0 lg:left-auto lg:right-0"
                : align === "right-to-left"
                  ? "right-0 sm:right-auto sm:left-0"
                  : "left-0"
          }`}
        >
          <p className="text-xs font-semibold text-text-primary">{title}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-text-muted">{description}</p>

          <div className="mt-2.5 rounded-lg border border-border-subtle/80 bg-bg-primary/80 px-2.5 py-2">
            <span className="block text-[9px] font-semibold uppercase tracking-wider text-brand-primary dark:text-brand-highlight">
              Formula
            </span>
            <code className="mt-0.5 block break-words font-mono text-[10.5px] leading-snug text-text-primary">
              {formula}
            </code>
          </div>

          {comparison && (
            <p className="mt-2 text-[10px] leading-snug text-text-muted">
              <span className="font-semibold text-text-primary">Trend:</span> {comparison}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
