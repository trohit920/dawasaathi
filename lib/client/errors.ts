/**
 * @file Typed errors for browser-side data loading.
 */
import { DawaSaathiError } from "../errors";

/** A data file could not be fetched or parsed. */
export class DataLoadError extends DawaSaathiError {}
