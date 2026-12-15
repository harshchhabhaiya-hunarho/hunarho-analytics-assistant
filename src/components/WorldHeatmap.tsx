"use client";

import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import worldAtlas from "world-atlas/countries-110m.json";
import type { CountryMetric } from "@/lib/ga4";

interface WorldHeatMapProps {
  countries: CountryMetric[];
}

const NAME_ALIASES: Record<string, string> = {
  "united states": "united states of america",
  "united kingdom": "united kingdom",
  "south korea": "korea",
  "russia": "russian federation",
  "vietnam": "viet nam",
  "uae": "united arab emirates",
};

export function WorldHeatMap({ countries }: WorldHeatMapProps) {
  const [hovered, setHovered] = useState<{ name: string; count: number } | null>(null);

  const countryMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of countries) {
      const key = c.country.toLowerCase().trim();
      map.set(key, (map.get(key) ?? 0) + c.activeUsers);
      if (NAME_ALIASES[key]) {
        map.set(NAME_ALIASES[key], (map.get(NAME_ALIASES[key]) ?? 0) + c.activeUsers);
      }
    }
    return map;
  }, [countries]);

  const maxUsers = useMemo(
    () => Math.max(...countries.map((c) => c.activeUsers), 1),
    [countries]
  );

  const paths = useMemo(() => {
    const topology = worldAtlas as unknown as Topology<{
      countries: GeometryCollection<{ name: string }>;
    }>;
    const geo = feature(topology, topology.objects.countries);
    const projection = geoNaturalEarth1().fitSize([520, 260], geo);
    const pathGen = geoPath(projection);

    return geo.features.map((f, idx) => {
      const name = f.properties?.name ?? "Unknown";
      const d = pathGen(f) ?? "";
      const count = countryMap.get(name.toLowerCase()) ?? 0;
      return { id: f.id ?? idx, name, d, count };
    });
  }, [countryMap]);

  return (
    <div className="relative w-full select-none">
      <svg viewBox="0 0 520 260" className="h-auto w-full">
        {paths.map((p) => {
          const intensity = p.count > 0 ? 0.35 + 0.65 * (p.count / maxUsers) : 0;
          return (
            <path
              key={p.id}
              d={p.d}
              onMouseEnter={() => setHovered({ name: p.name, count: p.count })}
              onMouseLeave={() => setHovered(null)}
              fill={
                p.count > 0
                  ? `rgba(56, 161, 118, ${intensity.toFixed(2)})`
                  : "currentColor"
              }
              className={
                p.count > 0
                  ? "stroke-bg-surface stroke-[0.5] transition-all duration-200 hover:brightness-110 hover:stroke-[1.1] cursor-pointer"
                  : "text-[#cdd4fb]/85 dark:text-text-muted/15 stroke-bg-surface/70 dark:stroke-bg-surface/40 stroke-[0.45] transition-colors duration-200 hover:text-brand-primary/35 dark:hover:text-text-muted/35"
              }
            />
          );
        })}
      </svg>

      {hovered && (
        <div className="glass-panel animate-fade-up pointer-events-none absolute bottom-2 left-2 rounded-lg border border-border-subtle px-2.5 py-1 text-[11px] font-semibold shadow-md">
          {hovered.name}:{" "}
          <span className="text-status-live tabular-nums">{hovered.count}</span> active
        </div>
      )}
    </div>
  );
}
