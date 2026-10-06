/**
 * @file Tests for the base typed error.
 */
import { describe, expect, test } from "vitest";
import { DawaSaathiError, isDawaSaathiError } from "@/lib/errors";

/** Minimal subclass used to check that the subclass name is kept. */
class ProbeError extends DawaSaathiError {}

describe("DawaSaathiError", () => {
  test("keeps code, message and subclass name", () => {
    const error = new ProbeError("PROBE_CODE", "probe message");
    expect(error.code).toBe("PROBE_CODE");
    expect(error.message).toBe("probe message");
    expect(error.name).toBe("ProbeError");
    expect(error).toBeInstanceOf(Error);
  });

  test("carries the cause when given", () => {
    const cause = new ProbeError("INNER", "inner");
    const error = new DawaSaathiError("OUTER", "outer", { cause });
    expect(error.cause).toBe(cause);
  });

  test.each([
    [new DawaSaathiError("X", "x"), true],
    [new ProbeError("Y", "y"), true],
    [new TypeError("t"), false],
    ["string", false],
    [null, false],
  ])("isDawaSaathiError(%s) is %s", (value, expected) => {
    expect(isDawaSaathiError(value)).toBe(expected);
  });
});
