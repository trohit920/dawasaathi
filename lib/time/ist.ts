/**
 * @file Display formatting of UTC timestamps in India Standard Time (pure).
 * Data stores UTC (ISO-8601 with Z); people see IST.
 */

const IST_ZONE = "Asia/Kolkata";

/** Format a UTC ISO timestamp as a date and time in IST for a BCP-47 locale tag. */
export function formatIst(utcIso: string, tag = "en-IN"): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat(tag, { timeZone: IST_ZONE, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

/** Format only the IST date. */
export function formatIstDate(utcIso: string, tag = "en-IN"): string {
  const date = new Date(utcIso);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(tag, { timeZone: IST_ZONE, day: "numeric", month: "short", year: "numeric" }).format(date);
}
