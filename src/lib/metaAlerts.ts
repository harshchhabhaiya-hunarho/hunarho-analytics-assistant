export type MetaAlertSeverity = "critical" | "warning" | "info";

export interface MetaAdAlert {
  id: string;
  severity: MetaAlertSeverity;
  category: "fatigue" | "waste" | "learning" | "pacing" | "efficiency";
  title: string;
  detail: string;
  entityName?: string;
}

export interface MetaAlertInput {
  spend: number;
  prevSpend?: number;
  results: number;
  ctr: number;
  cpc: number;
  prevCpc?: number;
  frequency: number;
  currency: string;
  monthlyBudget?: number;
  mtdSpend?: number;
  paceDeltaPct?: number;
  campaigns: Array<{
    id: string;
    name: string;
    status: string;
    spend: number;
    results: number;
    ctr: number;
    frequency: number;
  }>;
  adSets: Array<{
    id: string;
    name: string;
    effectiveStatus: string;
    spend: number;
  }>;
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

/**
 * Generates deterministic, industry-standard diagnostic alerts for ad fatigue,
 * zero-result budget burn, Learning Limited ad sets, and monthly pacing.
 */
export function evaluateMetaAlerts(input: MetaAlertInput): MetaAdAlert[] {
  const alerts: MetaAdAlert[] = [];
  const avgCpl = input.results > 0 ? input.spend / input.results : 0;

  // 1. Account-level Ad Fatigue (high frequency + soft CTR or rising CPC)
  const cpcSpikePct =
    input.prevCpc && input.prevCpc > 0
      ? ((input.cpc - input.prevCpc) / input.prevCpc) * 100
      : 0;
  if (input.frequency >= 3.0 && (input.ctr < 0.9 || cpcSpikePct >= 20)) {
    alerts.push({
      id: "acct-fatigue",
      severity: "warning",
      category: "fatigue",
      title: "Account Ad Fatigue Detected",
      detail: `Average frequency is ${input.frequency.toFixed(2)} with ${input.ctr.toFixed(2)}% CTR${
        cpcSpikePct >= 20 ? ` and CPC up ${Math.round(cpcSpikePct)}%` : ""
      }. Rotate fresh creatives or broaden audiences.`,
    });
  }

  // 2. Campaign-level Fatigue
  for (const camp of input.campaigns) {
    if (camp.status === "ACTIVE" && camp.frequency >= 3.2 && camp.ctr < 0.85 && camp.spend > 0) {
      alerts.push({
        id: `fatigue-${camp.id}`,
        severity: "warning",
        category: "fatigue",
        entityName: camp.name,
        title: `Creative Fatigue: ${camp.name}`,
        detail: `Frequency reached ${camp.frequency.toFixed(2)} while CTR slipped to ${camp.ctr.toFixed(2)}%.`,
      });
    }
  }

  // 3. Zero-Result Spend Burn
  const wasteThreshold = avgCpl > 0 ? Math.max(avgCpl * 2, 500) : Math.max(input.spend * 0.15, 500);
  for (const camp of input.campaigns) {
    if (camp.spend >= wasteThreshold && camp.results === 0) {
      alerts.push({
        id: `waste-${camp.id}`,
        severity: "critical",
        category: "waste",
        entityName: camp.name,
        title: `Zero Results on High Spend: ${camp.name}`,
        detail: `Spent ${fmtCurrency(camp.spend, input.currency)} with 0 recorded conversions/leads in this window.`,
      });
    }
  }

  // 4. Learning Limited Ad Sets
  const learningLimited = input.adSets.filter(
    (a) => a.effectiveStatus.toUpperCase() === "LEARNING_LIMITED"
  );
  if (learningLimited.length > 0) {
    alerts.push({
      id: "learning-limited",
      severity: "info",
      category: "learning",
      title: `${learningLimited.length} Ad Set${learningLimited.length > 1 ? "s" : ""} Learning Limited`,
      detail: `${learningLimited
        .slice(0, 2)
        .map((a) => a.name)
        .join(", ")} ${
        learningLimited.length > 2 ? `and ${learningLimited.length - 2} more` : ""
      } lack sufficient weekly conversion volume. Consider consolidating ad sets.`,
    });
  }

  // 5. Monthly Budget Pacing Check (using true MTD spend when available)
  const trackedMtd = input.mtdSpend ?? input.spend;
  if (input.monthlyBudget && input.monthlyBudget > 0 && trackedMtd > 0) {
    const utilPct = Math.round((trackedMtd / input.monthlyBudget) * 100);
    if (utilPct >= 95) {
      alerts.push({
        id: "budget-cap",
        severity: "critical",
        category: "pacing",
        title: "Monthly Budget Nearly Exhausted",
        detail: `MTD spend (${fmtCurrency(trackedMtd, input.currency)}) is ${utilPct}% of your ${fmtCurrency(input.monthlyBudget, input.currency)} monthly budget.`,
      });
    } else if (input.paceDeltaPct !== undefined && input.paceDeltaPct >= 15) {
      alerts.push({
        id: "budget-overpace",
        severity: "warning",
        category: "pacing",
        title: `Over-Pacing Monthly Budget (+${Math.round(input.paceDeltaPct)}%)`,
        detail: `MTD spend is ${fmtCurrency(trackedMtd, input.currency)} (${utilPct}% used), running ahead of linear monthly pace.`,
      });
    }
  }

  return alerts.slice(0, 6);
}
