/**
 * @file Guard errors (lowest layer of the scan path): guards fail closed with this.
 */
import { DawaSaathiError } from "../errors";

/** A guard could not decide (for example Redis configured but unreachable): fail closed. */
export class GuardUnavailableError extends DawaSaathiError {}
