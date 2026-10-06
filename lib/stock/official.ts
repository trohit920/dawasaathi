/**
 * @file Official PMBI stock feed (contract stock-availability.md section 1). Dormant: the
 * shipped default NoOfficialStock returns nothing. The HTTP adapter is enabled only when
 * OFFICIAL_STOCK_URL is set and DATA_PERMISSION_GRANTED=true (docs/stock.md); entries older
 * than OFFICIAL_STOCK_MAX_AGE_HOURS are ignored, and any feed failure gives no data (never
 * a guess).
 */
import "../match/zod-config";
import { z } from "zod";

/** One official stock entry. */
export interface OfficialStock {
  readonly storeCode: string;
  readonly drugCode: number;
  readonly inStock: boolean;
  readonly asOfUtc: string;
  readonly source: "PMBI";
}

/** Source of official stock entries. */
export interface OfficialStockSource {
  lookup(storeCodes: readonly string[], drugCodes: readonly number[]): Promise<readonly OfficialStock[]>;
}

/** Official entries older than this are ignored (hours). */
export const OFFICIAL_STOCK_MAX_AGE_HOURS = 48;
const MS_PER_HOUR = 3_600_000;

/** The shipped default: no official data. */
export const NoOfficialStock: OfficialStockSource = { lookup: () => Promise.resolve([]) };

const feedSchema = z.array(z.object({
  storeCode: z.string().regex(/^[A-Za-z0-9-]{1,32}$/u),
  drugCode: z.int().min(1),
  inStock: z.boolean(),
  asOfUtc: z.iso.datetime(),
}));

/** Keep entries for the asked stores and drugs that are recent enough (pure). */
export function freshOfficial(entries: readonly OfficialStock[], storeCodes: readonly string[], drugCodes: readonly number[], nowMs: number): OfficialStock[] {
  const stores = new Set(storeCodes);
  const drugs = new Set(drugCodes);
  return entries.filter((e) => stores.has(e.storeCode) && drugs.has(e.drugCode) && nowMs - Date.parse(e.asOfUtc) <= OFFICIAL_STOCK_MAX_AGE_HOURS * MS_PER_HOUR && Date.parse(e.asOfUtc) <= nowMs);
}

/** HTTP adapter: GET <url>?stores=A,B&drugs=1,2 with a bearer token; JSON array of entries. */
export class HttpOfficialStock implements OfficialStockSource {
  /**
   * Create an adapter.
   * @param url - Feed URL.
   * @param token - Bearer token ("" for none).
   * @param fetchFn - Fetch implementation (injectable for tests).
   * @param now - Clock in epoch ms.
   */
  public constructor(private readonly url: string, private readonly token: string, private readonly fetchFn: typeof fetch = fetch, private readonly now: () => number = Date.now) {}

  /** Entries for the stores and drugs; [] on any failure. */
  public async lookup(storeCodes: readonly string[], drugCodes: readonly number[]): Promise<readonly OfficialStock[]> {
    try {
      const query = `?stores=${encodeURIComponent(storeCodes.join(","))}&drugs=${encodeURIComponent(drugCodes.join(","))}`;
      const response = await this.fetchFn(`${this.url}${query}`, { headers: this.token === "" ? {} : { authorization: `Bearer ${this.token}` } });
      if (!response.ok) return [];
      const parsed = feedSchema.safeParse(await response.json());
      return parsed.success ? freshOfficial(parsed.data.map((e) => ({ ...e, source: "PMBI" as const })), storeCodes, drugCodes, this.now()) : [];
    } catch {
      return [];
    }
  }
}

/** The configured source: HTTP only with a URL and recorded permission, else none. */
export function officialStockFromEnv(env: Readonly<Record<string, string | undefined>>): OfficialStockSource {
  const url = (env.OFFICIAL_STOCK_URL ?? "").trim();
  return url !== "" && env.DATA_PERMISSION_GRANTED === "true" ? new HttpOfficialStock(url, env.OFFICIAL_STOCK_TOKEN ?? "") : NoOfficialStock;
}
