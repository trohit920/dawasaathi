"use client";
/**
 * @file Hook: the catalogue snapshot behind the prices on this page and its age band.
 * Reads the small build report (public/data/build-report.json, a few kB) rather than the
 * catalogue, so the main thread never parses the full list. Null until loaded or when the
 * metadata is unusable (the UI then shows no version line and no banner).
 */
import { useEffect, useState } from "react";
import { type DataVersion, dataVersion, type Freshness, freshnessOrExpired } from "@/lib/data/freshness";

/** Where the snapshot metadata is published. */
const META_URL = "/data/build-report.json";

/** Version and age of the price data. */
export interface DataAge {
  readonly version: DataVersion;
  readonly state: Freshness;
  /** Null when the fetch time is invalid or in the future (treated as expired). */
  readonly ageDays: number | null;
}

/** Load the data version once. */
export function useDataVersion(): DataAge | null {
  const [age, setAge] = useState<DataAge | null>(null);
  useEffect(() => {
    fetch(META_URL)
      .then((r) => r.json() as Promise<unknown>)
      .then((meta) => {
        const version = dataVersion(meta);
        setAge({ version, ...freshnessOrExpired(version.fetchedAtUtc, new Date()) });
      })
      .catch(() => { setAge(null); });
  }, []);
  return age;
}
