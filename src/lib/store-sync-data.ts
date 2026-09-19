export const SYNC_QUERIES = {
  products: `query SyncProducts($after: String) {
    shop { currencyCode }
    productVariants(first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { id title price inventoryQuantity selectedOptions { name value }
        product { title productType description status } }
    }
  }`,
  orders: `query SyncOrders($after: String) {
    orders(first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { name email displayFulfillmentStatus displayFinancialStatus }
    }
  }`,
  pages: `query SyncPages($after: String) {
    pages(first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { id title body }
    }
  }`,
};
export type SyncResource = keyof typeof SYNC_QUERIES;
export function plainPage(value: unknown) {
  return String(value ?? "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 12000);
}
type ProductVariantNode = {
  id: string; title?: string; price?: string | number | null;
  selectedOptions?: { name: string; value: string }[];
  product?: { title: string; productType?: string; description?: string; status?: string };
};
export function productRows(nodes: ProductVariantNode[], storeId: string, currency: string) {
  return nodes
    .filter((v): v is ProductVariantNode & { product: NonNullable<ProductVariantNode["product"]> } => v.product?.status === "ACTIVE")
    .map((v) => ({
      id: `${storeId}:${v.id}`,
      title:
        `${v.product.title}${v.title && v.title !== "Default Title" ? ` — ${v.title}` : ""}`.slice(
          0,
          200,
        ),
      category: String(v.product.productType ?? "").slice(0, 100),
      description: plainPage(v.product.description).slice(0, 4000),
      attributes: Object.fromEntries(
        (v.selectedOptions ?? []).map((o) => [
          String(o.name).slice(0, 60),
          String(o.value).slice(0, 200),
        ]),
      ),
      price:
        v.price !== null &&
        v.price !== undefined &&
        v.price !== "" &&
        Number.isFinite(Number(v.price))
          ? Number(v.price)
          : null,
      currency,
      // A quantity alone is not proof that inventory tracking is enabled. Do not invent stock.
      stock: null,
    }));
}
