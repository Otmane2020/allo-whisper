import { test } from "node:test";
import assert from "node:assert/strict";
import { productRows, plainPage, SYNC_QUERIES, SYNC_PRODUCTS_SAFE_QUERY } from "../src/lib/store-sync-data.ts";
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
test("un stock suivi et une référence SKU sont exploitables, sinon la quantité reste inconnue", () => {
  const rows = productRows([
    { id: "v1", sku: "CHAIR-BLUE", inventoryQuantity: 9, inventoryItem: { tracked: true }, product: { title: "Chaise", status: "ACTIVE" } },
    { id: "v2", sku: "CHAIR-WHITE", inventoryQuantity: 2, inventoryItem: { tracked: false }, product: { title: "Chaise", status: "ACTIVE" } },
    { id: "v3", inventoryQuantity: 0, inventoryItem: { tracked: true }, inventoryPolicy: "CONTINUE", product: { title: "Chaise", status: "ACTIVE" } },
  ], "shop", "EUR");
  assert.equal(rows[0].stock, 9);
  assert.equal(rows[0].attributes["Référence SKU"], "CHAIR-BLUE");
  assert.equal(rows[1].stock, null);
  assert.equal(rows[2].stock, 0);
  assert.match(rows[2].attributes["Commande sans stock"], /possible/);
  assert.match(SYNC_QUERIES.products, /inventoryItem \{ tracked \}/);
  assert.doesNotMatch(SYNC_PRODUCTS_SAFE_QUERY, /inventoryItem/);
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
