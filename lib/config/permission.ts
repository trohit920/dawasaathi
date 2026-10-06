/**
 * @file The single switch for the data-permission status shown on the About page.
 * The owner changes it only after sending the PMBI email (see docs/permission-email.md),
 * and again when an answer arrives. Until then the app says the request has not been made.
 */

/** Where the request to reproduce the official lists stands. */
export type PermissionStatus = "not_requested" | "requested" | "granted";

/** Current status (owner action: update after sending the email). */
export const DATA_PERMISSION_STATUS: PermissionStatus = "not_requested";

/** Message key for a status. */
export function permissionMessageKey(status: PermissionStatus): "about.data.permission.notRequested" | "about.data.permission.requested" | "about.data.permission.granted" {
  switch (status) {
    case "not_requested":
      return "about.data.permission.notRequested";
    case "requested":
      return "about.data.permission.requested";
    case "granted":
      return "about.data.permission.granted";
  }
}
