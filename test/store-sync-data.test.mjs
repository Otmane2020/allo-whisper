import { test } from "node:test";
import assert from "node:assert/strict";
import { productRows, plainPage, SYNC_QUERIES } from "../src/lib/store-sync-data.ts";
test("real variant prices and options are retained; unknown stock stays null", () => {
  const rows = productRows(
    [
      {
        id: "v1",
        title: "Bleu",
        price: "12.50",
        inventoryQuantity: 42,
        selectedOptions: [{ name: "Couleur", value: "Bleu" }],
        product: { title: "Chaise", status: "ACTIVE", description: "<p>Bois</p>" },
      },
    ],
    "store-a",
    "EUR",
  );
  assert.equal(rows[0].id, "store-a:v1");
  assert.equal(rows[0].price, 12.5);
  assert.equal(rows[0].stock, null);
  assert.equal(rows[0].attributes.Couleur, "Bleu");
});
test("no invented prices, no draft or archived products", () => {
  assert.equal(
    productRows(
      [{ id: "1", price: null, product: { title: "A", status: "ACTIVE" } }],
      "s",
      "EUR",
    )[0].price,
    null,
  );
  assert.deepEqual(productRows([{ product: { status: "DRAFT" } }], "s", "EUR"), []);
});
test("pages strip executable content and stay bounded", () => {
  assert.equal(
    plainPage("<script>private()</script><p>Livraison &amp; retours</p>"),
    "Livraison & retours",
  );
  assert.equal(plainPage("a".repeat(15000)).length, 12000);
});
test("all resources are paginated in bounded batches", () => {
  for (const query of Object.values(SYNC_QUERIES)) {
    assert.match(query, /first: 100, after: \$after/);
    assert.match(query, /hasNextPage endCursor/);
  }
});
