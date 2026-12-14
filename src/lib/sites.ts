export interface SiteConfig {
  id: string;
  name: string;
  url: string;
  propertyId?: string;
}

const SITE_DEFINITIONS: Omit<SiteConfig, "propertyId">[] = [
  { id: "avgc-hunarho", name: "AVGC Hunarho", url: "https://avgclab.com" },
  { id: "hunarho", name: "Hunarho", url: "https://hunarho.com" },
  { id: "site3", name: "Website 3", url: "https://site3.com" },
  { id: "site4", name: "Website 4", url: "https://site4.com" },
  { id: "site5", name: "Website 5", url: "https://site5.com" },
  { id: "site6", name: "Website 6", url: "https://site6.com" },
  { id: "site7", name: "Website 7", url: "https://site7.com" },
];

export function getConfiguredSites(): SiteConfig[] {
  const rawJson = process.env.GA4_SITES?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as SiteConfig[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((s) => Boolean(s.propertyId?.trim()));
      }
    } catch {
      // Fall back to env vars
    }
  }

  return SITE_DEFINITIONS.map((site, idx) => {
    const envKey = idx === 0 ? "GA4_PROPERTY_ID" : `GA4_PROPERTY_ID_${idx + 1}`;
    return {
      ...site,
      propertyId: process.env[envKey]?.trim() || undefined,
    };
  }).filter((s) => Boolean(s.propertyId));
}

export function getSiteById(siteId?: string): SiteConfig | null {
  const sites = getConfiguredSites();
  if (sites.length === 0) return null;
  if (!siteId) return sites[0];
  return sites.find((s) => s.id === siteId) ?? sites[0];
}
