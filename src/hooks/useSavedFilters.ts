"use client";

import { useEffect, useState } from "react";
import type { DatePreset } from "@/lib/dateRange";

const FILTERS_STORAGE_KEY = "hunarho-filters";
const META_FILTERS_STORAGE_KEY = "hunarho-meta-filters";

/**
 * Loads saved site/date filters from localStorage before initial data fetches
 * and writes filter updates back so selections stay synced across all pages.
 */
export function useSavedFilters(
  defaultSite = "avgc-hunarho",
  defaultPreset: DatePreset = "last_7_days"
) {
  const [selectedSite, setSelectedSite] = useState(defaultSite);
  const [datePreset, setDatePreset] = useState<DatePreset>(defaultPreset);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [filtersReady, setFiltersReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(FILTERS_STORAGE_KEY);
      if (saved) {
        const f = JSON.parse(saved) as {
          selectedSite?: string;
          datePreset?: DatePreset;
          customStart?: string;
          customEnd?: string;
        };
        if (f.selectedSite) setSelectedSite(f.selectedSite);
        if (f.datePreset) setDatePreset(f.datePreset);
        if (f.customStart) setCustomStart(f.customStart);
        if (f.customEnd) setCustomEnd(f.customEnd);
      }
    } catch {
      // Ignore malformed filter data
    } finally {
      setFiltersReady(true);
    }
  }, []);

  useEffect(() => {
    if (!filtersReady) return;
    try {
      localStorage.setItem(
        FILTERS_STORAGE_KEY,
        JSON.stringify({ selectedSite, datePreset, customStart, customEnd })
      );
    } catch {
      // Ignore storage errors
    }
  }, [filtersReady, selectedSite, datePreset, customStart, customEnd]);

  return {
    selectedSite,
    setSelectedSite,
    datePreset,
    setDatePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    filtersReady,
  };
}

/**
 * Loads saved Meta Ads account/date filters from localStorage so selections
 * stay synced across /ads, /ads/campaigns, and /ads/creatives.
 */
export function useSavedMetaFilters(
  defaultAccount = "all",
  defaultPreset: DatePreset = "last_7_days"
) {
  const [selectedAccount, setSelectedAccount] = useState(defaultAccount);
  const [datePreset, setDatePreset] = useState<DatePreset>(defaultPreset);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [filtersReady, setFiltersReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(META_FILTERS_STORAGE_KEY);
      if (saved) {
        const f = JSON.parse(saved) as {
          selectedAccount?: string;
          datePreset?: DatePreset;
          customStart?: string;
          customEnd?: string;
        };
        if (f.selectedAccount) setSelectedAccount(f.selectedAccount);
        if (f.datePreset) setDatePreset(f.datePreset);
        if (f.customStart) setCustomStart(f.customStart);
        if (f.customEnd) setCustomEnd(f.customEnd);
      }
    } catch {
      // Ignore malformed filter data
    } finally {
      setFiltersReady(true);
    }
  }, []);

  useEffect(() => {
    if (!filtersReady) return;
    try {
      localStorage.setItem(
        META_FILTERS_STORAGE_KEY,
        JSON.stringify({ selectedAccount, datePreset, customStart, customEnd })
      );
    } catch {
      // Ignore storage errors
    }
  }, [filtersReady, selectedAccount, datePreset, customStart, customEnd]);

  return {
    selectedAccount,
    setSelectedAccount,
    datePreset,
    setDatePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    filtersReady,
  };
}
