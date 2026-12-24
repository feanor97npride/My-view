import assert from "node:assert/strict";
import { isAllowedEmail, primaryAllowedEmail, readableOwners } from "../src/lib/allowed-email.ts";

assert.equal(isAllowedEmail({ email: "a@gmail.com", email_verified: true }, "a@gmail.com"), true);
assert.equal(isAllowedEmail({ email: "b@empresa.com", email_verified: true }, "a@gmail.com, b@empresa.com"), true);
assert.equal(isAllowedEmail({ email: "c@gmail.com", email_verified: true }, "a@gmail.com, b@empresa.com"), false);
assert.equal(isAllowedEmail({ email: "qualquer@gmail.com", email_verified: true }, "*"), true);
assert.equal(isAllowedEmail({ email: "a@gmail.com", email_verified: false }, "*"), false);
assert.equal(isAllowedEmail({ email: "b@empresa.com", email_verified: true }, '"a@gmail.com, b@empresa.com"'), true);
assert.equal(isAllowedEmail({ email: "a@gmail.com", email_verified: true }, undefined), false);

// Rows saved before accounts were separated (user_email = '') are visible to the primary account only.
assert.equal(primaryAllowedEmail("*, A@gmail.com, b@empresa.com"), "a@gmail.com");
assert.equal(primaryAllowedEmail("*"), null);
assert.deepEqual(readableOwners("a@gmail.com", "a@gmail.com"), ["a@gmail.com", ""]);
assert.deepEqual(readableOwners("b@empresa.com", "a@gmail.com"), ["b@empresa.com"]);
assert.deepEqual(readableOwners("b@empresa.com", null), ["b@empresa.com"]);

console.log("allowed-email: ok");
