/**
 * @file Tool find_kendras: nearest Jan Aushadhi Kendras to a PIN code or a point.
 * Stock is never guaranteed; scrubbed addresses fall back to district and PIN.
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { displayAddress } from "../../../lib/kendra/data";
import { nearest } from "../../../lib/kendra/geo";
import { lookupPin } from "../../../lib/kendra/pin";
import type { ServerData } from "../data";
import { footer, provenance, READ_ONLY } from "./common";

const MAX_LAT = 90;
const MAX_LNG = 180;

const MAX_RESULTS = 20;
const DEFAULT_LIMIT = 5;
const KM_DECIMALS = 1;
/** Shown with every Kendra list. */
export const STOCK_NOTE = "Stock not guaranteed. Please check with the Kendra before you travel.";

const kendra = z.object({ storeCode: z.string(), address: z.string(), district: z.string(), state: z.string(), pin: z.string(), distanceKm: z.number() });
const unverifiedKendra = z.object({ storeCode: z.string(), address: z.string(), district: z.string(), state: z.string(), pin: z.string(), status: z.enum(["unverified", "weak-address"]) });
/** Shown with Kendras whose map position looks wrong. */
export const UNVERIFIED_NOTE = "Not ranked: these Kendras in this PIN code have a map position that looks wrong in the source list (status unverified) or too little address to find them (status weak-address), so no distance is given. Check the address.";

/** Nearest Kendras to a point. */
export function findKendras(data: ServerData, lat: number, lng: number, limit: number): z.infer<typeof kendra>[] {
  const points = data.kendras.rows.map((row) => ({ lat: row[0], lng: row[1], row }));
  return nearest({ lat, lng }, points, limit).flatMap((p) => {
    const [, , stateId, local] = p.row;
    const detail = data.states.get(stateId)?.[local];
    return detail === undefined ? [] : [{ storeCode: detail.code, address: displayAddress(detail), district: detail.district, state: detail.state, pin: detail.pin, distanceKm: Number(p.distanceKm.toFixed(KM_DECIMALS)) }];
  });
}

/** Register the tool. */
export function registerFindKendras(server: McpServer, data: ServerData): void {
  server.registerTool("find_kendras", {
    title: "Find nearby Jan Aushadhi Kendras",
    description: "Nearest Kendras to a 6-digit Indian PIN code, or to a latitude and longitude. Distances are straight-line (not road) distances from the PIN's India Post location, else the centroid of its Kendras, else a flagged prefix centroid (approximate). Stock is not guaranteed.",
    inputSchema: { pin: z.string().optional(), lat: z.number().min(-MAX_LAT).max(MAX_LAT).optional(), lng: z.number().min(-MAX_LNG).max(MAX_LNG).optional(), limit: z.number().int().min(1).max(MAX_RESULTS).optional() },
    outputSchema: { kendras: z.array(kendra), unverified: z.array(unverifiedKendra), unverifiedNote: z.string(), approximate: z.boolean(), precision: z.enum(["pin", "kendra-centroid", "prefix", "point"]), stockNote: z.string(), safety: z.string(), attribution: z.string(), fetchedAtUtc: z.string() },
    annotations: READ_ONLY,
  }, ({ pin, lat, lng, limit }) => {
    const hit = pin === undefined ? null : lookupPin(data.pins, pin);
    const origin = hit ?? (lat !== undefined && lng !== undefined ? { lat, lng, approximate: false, precision: "point" as const } : null);
    const p = provenance(data);
    if (origin === null) {
      return { content: [{ type: "text", text: `Give a known 6-digit PIN code, or both lat and lng.${footer(p)}` }], structuredContent: { kendras: [], unverified: [], unverifiedNote: UNVERIFIED_NOTE, approximate: false, precision: "point", stockNote: STOCK_NOTE, ...p }, isError: pin === undefined };
    }
    const kendras = findKendras(data, origin.lat, origin.lng, limit ?? DEFAULT_LIMIT);
    const unverified = (pin === undefined ? [] : (data.unverified[pin.trim()] ?? [])).map((d) => ({ storeCode: d.code, address: displayAddress(d), district: d.district, state: d.state, pin: d.pin, status: d.status }));
    const text = kendras.map((k) => `${k.address}, ${k.district}, ${k.state} ${k.pin}: about ${String(k.distanceKm)} km (straight line)`).join("\n");
    const extra = unverified.length === 0 ? "" : `\n${UNVERIFIED_NOTE}\n${unverified.map((k) => `${k.address}, ${k.district} ${k.pin}`).join("\n")}`;
    return { content: [{ type: "text", text: `${STOCK_NOTE}\n${text}${extra}${footer(p)}` }], structuredContent: { kendras, unverified, unverifiedNote: UNVERIFIED_NOTE, approximate: origin.approximate, precision: origin.precision, stockNote: STOCK_NOTE, ...p } };
  });
}
