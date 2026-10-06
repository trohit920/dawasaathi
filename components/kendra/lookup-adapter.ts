/**
 * @file Single import point for the Kendra lookup used by the S6 components, with the
 * types of .dev/contracts/kendra-lookup.md. Re-exports the builder's lib/kendra/lookup.
 */
export { lookupByCoords, lookupByPin, MAX_RADIUS_KM, NEAREST_COUNT } from "@/lib/kendra/lookup";
export type { KendraResult, LocationStatus, LookupOutcome, LookupPoint, LookupPrecision, LookupProgress } from "@/lib/kendra/lookup";
