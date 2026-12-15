"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, Check, ChevronDown } from "lucide-react";
import { DATE_PRESETS, type DatePreset } from "@/lib/dateRange";

interface DateRangePickerProps {
  value: DatePreset;
  onChange: (preset: DatePreset) => void;
  customStart: string;
  customEnd: string;
  onCustomStartChange: (val: string) => void;
  onCustomEndChange: (val: string) => void;
}

export function DateRangePicker({
  value,
  onChange,
  customStart,
  customEnd,
  onCustomStartChange,
  onCustomEndChange,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const activeLabel = DATE_PRESETS.find((p) => p.value === value)?.label ?? "Today";

  return (
    <div ref={containerRef} className="relative flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="glass-panel hover-pill inline-flex items-center gap-2 rounded-xl border border-border-subtle px-3.5 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-primary cursor-pointer"
      >
        <Calendar className="h-3.5 w-3.5 text-brand-primary dark:text-brand-highlight" />
        <span>{activeLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-text-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="animate-fade-up absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xl border border-border-subtle bg-bg-surface/95 p-1.5 shadow-2xl backdrop-blur-xl">
          {DATE_PRESETS.map((preset) => {
            const active = preset.value === value;
            return (
              <button
                key={preset.value}
                type="button"
                onClick={() => {
                  onChange(preset.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-all duration-150 cursor-pointer ${
                  active
                    ? "bg-brand-primary text-white font-semibold"
                    : "text-text-primary hover:bg-bg-accent-soft/50 hover:pl-3.5"
                }`}
              >
                <span>{preset.label}</span>
                {active && <Check className="h-3.5 w-3.5" />}
              </button>
            );
          })}
        </div>
      )}

      {value === "custom" && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={customStart}
            onChange={(e) => onCustomStartChange(e.target.value)}
            className="glass-panel rounded-xl border border-border-subtle px-2.5 py-1 text-xs text-text-primary outline-none focus:border-brand-primary"
          />
          <span className="text-xs text-text-muted">to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => onCustomEndChange(e.target.value)}
            className="glass-panel rounded-xl border border-border-subtle px-2.5 py-1 text-xs text-text-primary outline-none focus:border-brand-primary"
          />
        </div>
      )}
    </div>
  );
}
