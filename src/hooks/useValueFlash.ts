"use client";

import { useEffect, useRef, useState } from "react";

export type FlashDirection = "up" | "down" | null;

/**
 * Watches a numeric stat and returns transient green/red flash classes
 * whenever the value changes after initial load.
 */
export function useValueFlash(value: number | undefined) {
  const prevRef = useRef<number | undefined>(undefined);
  const [direction, setDirection] = useState<FlashDirection>(null);

  useEffect(() => {
    if (value === undefined || Number.isNaN(value)) return;

    const prev = prevRef.current;
    prevRef.current = value;

    if (prev === undefined || prev === value) return;

    const nextDir: FlashDirection = value > prev ? "up" : "down";
    let timerId: number | undefined;
    const rafId = window.requestAnimationFrame(() => {
      setDirection(null);
      window.requestAnimationFrame(() => {
        setDirection(nextDir);
        timerId = window.setTimeout(() => setDirection(null), 1250);
      });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [value]);

  const cardFlashClass =
    direction === "up"
      ? "animate-flash-green"
      : direction === "down"
        ? "animate-flash-red"
        : "";

  const textFlashClass =
    direction === "up"
      ? "text-status-live"
      : direction === "down"
        ? "text-red-500"
        : "";

  return { direction, cardFlashClass, textFlashClass };
}
