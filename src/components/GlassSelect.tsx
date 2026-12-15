"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface GlassSelectOption {
  value: string;
  label: string;
}

interface GlassSelectProps {
  value: string;
  options: GlassSelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  align?: "left" | "right";
}

export function GlassSelect({
  value,
  options,
  onChange,
  ariaLabel,
  align = "right",
}: GlassSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const activeLabel = options.find((o) => o.value === value)?.label ?? value;

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        className="glass-panel hover-pill inline-flex items-center gap-2 rounded-xl border border-border-subtle px-3 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-primary cursor-pointer"
      >
        <span>{activeLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-text-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          className={`animate-fade-up absolute ${
            align === "left" ? "left-0" : "right-0"
          } top-full z-40 mt-1.5 min-w-36 overflow-hidden rounded-xl border border-border-subtle bg-bg-surface/95 p-1 shadow-2xl backdrop-blur-xl`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-xs transition-all duration-150 cursor-pointer ${
                  active
                    ? "bg-brand-primary text-white font-semibold"
                    : "text-text-primary hover:bg-bg-accent-soft/50 hover:pl-3"
                }`}
              >
                <span className="whitespace-nowrap">{opt.label}</span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
