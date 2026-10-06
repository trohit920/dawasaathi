/**
 * @file Server-only read of the grievance officer contact (DPDP grievance redressal).
 * NEXT_PUBLIC_GRIEVANCE_CONTACT is the build-time public copy of GRIEVANCE_CONTACT;
 * either may be set. Null when neither is set (the page then says it is not configured).
 */

/** The grievance contact, trimmed, or null when not configured. */
export function grievanceContact(env: NodeJS.ProcessEnv = process.env): string | null {
  const value = (env.NEXT_PUBLIC_GRIEVANCE_CONTACT ?? env.GRIEVANCE_CONTACT ?? "").trim();
  return value === "" ? null : value;
}
