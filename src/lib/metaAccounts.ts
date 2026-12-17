export interface MetaAccountConfig {
  id: string;
  name: string;
  accountId: string; // Always normalized with act_ prefix for Graph API calls
  currency: string;
  monthlyBudget?: number;
}

/**
 * Normalizes a Meta Ad Account ID so callers can pass either `123456` or `act_123456`.
 */
export function normalizeAdAccountId(raw?: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  return trimmed.startsWith("act_") ? trimmed : `act_${trimmed}`;
}

export function getMetaApiVersion(): string {
  return process.env.META_API_VERSION?.trim() || "v22.0";
}

export function getMetaAccessToken(): string | null {
  const token = process.env.META_ACCESS_TOKEN?.trim();
  return token || null;
}

const DEFAULT_FALLBACK_ACCOUNTS: MetaAccountConfig[] = [
  {
    id: "hunarho-meta",
    name: "Hunarho Meta Ads",
    accountId: "act_demo_101",
    currency: "INR",
    monthlyBudget: 150000,
  },
  {
    id: "avgc-meta",
    name: "AVGC Lab Ads",
    accountId: "act_demo_102",
    currency: "INR",
    monthlyBudget: 100000,
  },
];

/**
 * Returns configured Meta Ad Accounts from `META_AD_ACCOUNTS` JSON or numbered
 * env variables (`META_AD_ACCOUNT_ID`, `META_AD_ACCOUNT_ID_2`..`7`).
 */
export function getConfiguredMetaAccounts(): MetaAccountConfig[] {
  const rawJson = process.env.META_AD_ACCOUNTS?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Array<{
        id?: string;
        name?: string;
        accountId?: string;
        currency?: string;
        monthlyBudget?: number;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = parsed
          .map((item, idx): MetaAccountConfig | null => {
            const act = normalizeAdAccountId(item.accountId);
            if (!act) return null;
            return {
              id: item.id?.trim() || `meta-account-${idx + 1}`,
              name: item.name?.trim() || `Ad Account ${idx + 1}`,
              accountId: act,
              currency: item.currency?.trim() || "INR",
              monthlyBudget:
                typeof item.monthlyBudget === "number" && item.monthlyBudget > 0
                  ? item.monthlyBudget
                  : undefined,
            };
          })
          .filter((x): x is MetaAccountConfig => x !== null);
        if (valid.length > 0) return valid;
      }
    } catch {
      // Fall back to individual env variables
    }
  }

  const accounts: MetaAccountConfig[] = [];
  for (let idx = 0; idx < 7; idx++) {
    const suffix = idx === 0 ? "" : `_${idx + 1}`;
    const rawId = process.env[`META_AD_ACCOUNT_ID${suffix}`];
    const actId = normalizeAdAccountId(rawId);
    if (!actId) continue;

    const name =
      process.env[`META_AD_ACCOUNT_NAME${suffix}`]?.trim() ||
      (idx === 0 ? "Hunarho Meta Ads" : `Meta Ad Account ${idx + 1}`);
    const currency = process.env[`META_AD_ACCOUNT_CURRENCY${suffix}`]?.trim() || "INR";
    const budgetRaw = Number(
      process.env[`META_MONTHLY_BUDGET${suffix}`] ??
        (idx === 0 ? process.env.META_MONTHLY_BUDGET : undefined)
    );
    accounts.push({
      id: idx === 0 ? "hunarho-meta" : `meta-${idx + 1}`,
      name,
      accountId: actId,
      currency,
      monthlyBudget: Number.isFinite(budgetRaw) && budgetRaw > 0 ? budgetRaw : undefined,
    });
  }

  return accounts;
}

export function isMetaConfigured(): boolean {
  return Boolean(getMetaAccessToken() && getConfiguredMetaAccounts().length > 0);
}

/**
 * Returns configured accounts, or demo account definitions when Meta env vars
 * are not set yet so the UI remains inspectable.
 */
export function getAvailableMetaAccounts(): Array<MetaAccountConfig & { configured: boolean }> {
  const tokenPresent = Boolean(getMetaAccessToken());
  const configured = getConfiguredMetaAccounts();
  if (configured.length > 0 && tokenPresent) {
    return configured.map((a) => ({ ...a, configured: true }));
  }
  if (configured.length > 0) {
    return configured.map((a) => ({ ...a, configured: false }));
  }
  return DEFAULT_FALLBACK_ACCOUNTS.map((a) => ({ ...a, configured: false }));
}

export function getMetaAccountById(
  accountId?: string
): (MetaAccountConfig & { configured: boolean }) | null {
  const accounts = getAvailableMetaAccounts();
  if (accounts.length === 0) return null;
  if (!accountId || accountId === "all") return accounts[0];
  return accounts.find((a) => a.id === accountId || a.accountId === accountId) ?? accounts[0];
}
