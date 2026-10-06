/**
 * @file A dependency that only local demo mode may use (see local-demo.ts): the value and
 * the per-request check that allows it.
 */

/** A demo-only dependency and the guard that releases it for one request. */
export interface DemoOnly<T> {
  readonly value: T;
  readonly allows: (request: Request) => boolean;
}

/** The production dependency, else the demo one when this request may use it, else null. */
export function pick<T>(primary: T | null, demo: DemoOnly<T> | undefined, request: Request): T | null {
  if (primary !== null) return primary;
  return demo?.allows(request) === true ? demo.value : null;
}
