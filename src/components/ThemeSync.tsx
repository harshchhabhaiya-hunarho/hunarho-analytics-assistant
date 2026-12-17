"use client";

import { useEffect } from "react";

function applySavedTheme() {
  try {
    const saved = localStorage.getItem("hunarho-theme");
    const prefersDark =
      saved === "dark" ||
      (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", prefersDark);
  } catch {
    // Ignore storage access errors
  }
}

export function ThemeSync() {
  useEffect(() => {
    applySavedTheme();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "hunarho-theme") {
        applySavedTheme();
      }
    };

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      if (!localStorage.getItem("hunarho-theme")) {
        applySavedTheme();
      }
    };

    window.addEventListener("storage", handleStorage);
    media.addEventListener("change", handleMediaChange);
    return () => {
      window.removeEventListener("storage", handleStorage);
      media.removeEventListener("change", handleMediaChange);
    };
  }, []);

  return null;
}
