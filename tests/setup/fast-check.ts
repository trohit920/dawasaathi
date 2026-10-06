/**
 * @file Global fast-check configuration shared by every property test.
 * A fixed seed and run count keep property tests deterministic across machines.
 */
import fc from "fast-check";

/** Seed for all property-based tests (global rule: SEED = 42). */
export const PROPERTY_SEED = 42;
/** Number of generated cases per property. */
export const PROPERTY_RUNS = 500;

fc.configureGlobal({ seed: PROPERTY_SEED, numRuns: PROPERTY_RUNS });
