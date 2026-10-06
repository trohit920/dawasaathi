/**
 * @file The permission status flag and its messages.
 */
import { expect, test } from "vitest";
import { getMessages } from "../../i18n/t";
import { DATA_PERMISSION_STATUS, permissionMessageKey } from "../permission";

test("the shipped status is 'not requested' until the owner sends the email", () => {
  expect(DATA_PERMISSION_STATUS).toBe("not_requested");
  expect(getMessages("en")[permissionMessageKey(DATA_PERMISSION_STATUS)]).toBe("Permission to reproduce them has not been requested yet.");
});

test.each(["not_requested", "requested", "granted"] as const)("status %s has a message", (status) => {
  expect(getMessages("en")[permissionMessageKey(status)].length).toBeGreaterThan(10);
});
