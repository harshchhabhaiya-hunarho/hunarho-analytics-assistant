"use client";

import { useMemo, useState } from "react";
import { Check, Copy, FileText, RefreshCw } from "lucide-react";
import type { MetaAdsSnapshot } from "@/lib/metaAds";
import { buildDeterministicMetaBrief } from "@/lib/executiveSummary";
import { StatInfoButton } from "@/components/StatInfoButton";

interface MetaExecutiveBriefCardProps {
  snapshot: MetaAdsSnapshot | null;
  selectedAccount: string;
  datePreset: string;
  rangeLabel: string;
  customStart: string;
  customEnd: string;
}

export function MetaExecutiveBriefCard({
  snapshot,
  selectedAccount,
  datePreset,
  rangeLabel,
  customStart,
  customEnd,
}: MetaExecutiveBriefCardProps) {
  const instantBullets = useMemo(
    () => (snapshot ? buildDeterministicMetaBrief(snapshot, rangeLabel) : []),
    [snapshot, rangeLabel]
  );

  const activeKey = `${selectedAccount}|${datePreset}|${customStart}|${customEnd}`;
  const [aiState, setAiState] = useState<{ key: string; bullets: string[] } | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [copied, setCopied] = useState(false);

  const aiBullets = aiState?.key === activeKey ? aiState.bullets : null;
  const bullets = aiBullets ?? instantBullets;

  const generateAiBrief = async () => {
    if (!snapshot) return;
    setLoadingAi(true);
    try {
      const res = await fetch("/api/meta-ads/executive-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account: selectedAccount,
          preset: datePreset,
          startDate: customStart || undefined,
          endDate: customEnd || undefined,
          snapshot,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { bullets?: string[] };
        if (data.bullets && data.bullets.length > 0) {
          setAiState({ key: activeKey, bullets: data.bullets });
        }
      }
    } catch {
      // Keep deterministic bullets on failure
    } finally {
      setLoadingAi(false);
    }
  };

  const handleCopy = () => {
    if (bullets.length === 0) return;
    const text = [
      `*Hunarho Meta Ads Brief (${snapshot?.accountName ?? "Meta Ads"} • ${rangeLabel})*`,
      ...bullets.map((b) => `• ${b}`),
    ].join("\n");
    void navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="glass-panel hover-card relative rounded-2xl border border-brand-primary/25 border-t-2 border-t-brand-primary bg-gradient-to-br from-[#cdd4fb]/[0.25] via-transparent to-[#ffc53a]/[0.10] hover:z-30 focus-within:z-30 dark:border-t-brand-primary/25 dark:from-transparent dark:to-transparent p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-primary/15 text-brand-primary dark:text-brand-highlight">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold">Meta Ads Executive Brief</h3>
              <StatInfoButton
                title="Meta Ads Executive Brief"
                description="Generates a 3-bullet leadership summary of ad spend, campaign efficiency, platform split, and fatigue diagnostics."
                formula="Groq → Gemini → buildDeterministicMetaBrief(snapshot)"
                comparison="Compares Spend, Clicks, and Results against previous matching window"
              />
            </div>
            <p className="text-[11px] text-text-muted">
              {snapshot?.accountName ?? "Meta Ads"} • {rangeLabel}
              {aiBullets ? " • AI Summary" : " • Live Summary"}
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void generateAiBrief()}
            disabled={!snapshot || loadingAi}
            className="hover-pill inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingAi ? "animate-spin" : ""}`} />
            {loadingAi ? "Summarizing..." : aiBullets ? "Regenerate Summary" : "AI Summary"}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={bullets.length === 0}
            className="hover-pill inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/80 px-3 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-primary disabled:opacity-40 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-status-live" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Summary
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {bullets.length === 0 ? (
          <div className="h-14 animate-pulse rounded-xl bg-border-subtle/50" />
        ) : (
          bullets.map((bullet, idx) => (
            <div
              key={idx}
              className="hover-row flex items-start gap-2.5 px-2 py-1.5 text-xs leading-relaxed text-text-primary sm:text-[13px]"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-highlight" />
              <span>{bullet}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
