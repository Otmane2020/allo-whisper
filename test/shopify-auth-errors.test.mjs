import { test } from "node:test";
import assert from "node:assert/strict";
import { shopifyAuthError } from "../src/lib/shopify-auth-errors.ts";
test("organization mismatch requires OAuth, not repeated password entry", () =>
  assert.match(shopifyAuthError(400, { error: "shop_not_permitted" }), /installation OAuth/));
test("invalid credentials and missing installation differentiated", () => {
  assert.match(shopifyAuthError(400, { error: "invalid_client" }), /identifiants/i);
  assert.match(shopifyAuthError(400, { error_description: "App not installed" }), /installez/i);
});
test("untrusted provider response never echoed", () => {
  const result = shopifyAuthError(400, {
    error: "secret-client-123",
    error_description: "private-customer@example.com",
  });
  assert.ok(!result.includes("secret-client-123"));
  assert.ok(!result.includes("private-customer"));
  assert.match(result, /non identifiée/);
});
