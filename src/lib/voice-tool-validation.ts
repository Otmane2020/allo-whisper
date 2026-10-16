import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const SALES_BUSINESS_SENTINEL = "00000000-0000-0000-0000-000000000000";
export const callPurposeSchema = z.enum(["public_prospecting", "cold_prospecting", "standard"]);
export const remoteToolSchema = z.enum([
  "search_pages",
  "search_catalog",
  "get_product",
  "check_stock",
  "get_order_status",
  "find_recent_orders",
  "add_order_note",
  "create_callback_request",
  "create_customer_appointment",
  "get_sales_calendar_availability",
  "request_sales_demo",
  "update_prospect_status",
  "add_prospect_note",
  "schedule_sales_callback",
  "mark_do_not_contact",
]);

const ALLOWED_BY_PURPOSE: Record<z.infer<typeof callPurposeSchema>, Set<string>> = {
  public_prospecting: new Set(["get_sales_calendar_availability", "request_sales_demo"]),
  cold_prospecting: new Set(["get_sales_calendar_availability", "request_sales_demo", "update_prospect_status", "add_prospect_note", "schedule_sales_callback", "mark_do_not_contact"]),
  standard: new Set(["search_pages", "search_catalog", "get_product", "check_stock", "get_order_status", "find_recent_orders", "add_order_note", "create_callback_request", "create_customer_appointment"]),
};

export function validGatewaySecret(token: string, secret?: string) {
  if (!secret) return false;
  const a = Buffer.from(token), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const voiceToolRequest = z
  .object({
    business_id: z.string().uuid(),
    call_id: z.string().min(3).max(128),
    prospect_id: z.string().uuid().nullable().optional(),
    call_purpose: callPurposeSchema,
    tool: remoteToolSchema,
    arguments: z.record(z.string(), z.unknown()),
  })
  .superRefine((value, ctx) => {
    if (!ALLOWED_BY_PURPOSE[value.call_purpose].has(value.tool))
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Outil interdit dans ce contexte", path: ["tool"] });
    if (value.call_purpose === "standard" && value.business_id === SALES_BUSINESS_SENTINEL)
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Entreprise requise", path: ["business_id"] });
    if (value.call_purpose === "cold_prospecting" && !value.prospect_id)
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Prospect requis", path: ["prospect_id"] });
  });

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");
const schemas = {
  search_pages: z.object({ query: z.string().min(1).max(500) }),
  search_catalog: z.object({ query: z.string().min(1).max(500), limit: z.number().int().min(1).max(5).default(5) }),
  get_product: z.object({ product_id: z.string().min(1).max(200) }),
  check_stock: z.object({ product_id: z.string().min(1).max(200) }),
  get_order_status: z.object({ order_number: z.string().min(1).max(100), identity: z.string().min(3).max(200) }),
  find_recent_orders: z.object({ identity: z.string().min(3).max(200) }),
  add_order_note: z.object({
    order_number: z.string().trim().min(1).max(100),
    identity: z.string().trim().email().max(200),
    note: z.string().trim().min(3).max(1000),
    confirmed: z.literal(true),
  }),
  create_callback_request: z.object({ name: z.string().min(1).max(100), phone: z.string().regex(/^\+\d{10,14}$/), reason: z.string().min(1).max(1000) }),
  create_customer_appointment: z.object({ name: z.string().min(1).max(100), phone: z.string().regex(/^\+\d{10,14}$/), email: optionalText(200), preferred_date: z.string().min(3).max(100), reason: z.string().min(1).max(1000) }),
  get_sales_calendar_availability: z.object({ preferred_date: z.string().max(100).optional().default("") }),
  request_sales_demo: z.object({
    name: z.string().trim().min(1).max(100).optional().default("Prospect Allô Client"),
    // Tolérant : le modèle vocal envoie parfois une date sans fuseau ou un numéro formaté.
    email: z.preprocess((v) => typeof v === "string" ? v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+(arobase|at)\s+/g, "@").replace(/\s+(point|dot)\s+/g, ".").replace(/\s+tiret\s+/g, "-").replace(/\s+underscore\s+/g, "_").replace(/\s+/g, "").replace(/\.+$/, "") : v, z.string().email().max(200).catch("")),
    phone: z.string().trim().max(30).optional().default("").transform((v) => v.replace(/[^\d+]/g, "")),
    activity: optionalText(200),
    preferred_date: z.string().trim().min(3).max(100),
    need: z.string().trim().min(1).max(1000).optional().default("Démonstration Allô Client"),
    note: optionalText(1000),
  }),
  update_prospect_status: z.object({ outcome: z.enum(["appointment_booked", "not_interested", "callback_requested", "other"]) }),
  add_prospect_note: z.object({ note: z.string().min(1).max(2000) }),
  schedule_sales_callback: z.object({ callback_at: z.string().trim().min(3).max(100), note: optionalText(1000) }),
  mark_do_not_contact: z.object({ reason: optionalText(1000) }),
} satisfies Record<z.infer<typeof remoteToolSchema>, z.ZodTypeAny>;

export function validateToolArgs(name: z.infer<typeof remoteToolSchema>, args: unknown) {
  const parsed = schemas[name].parse(args) as Record<string, unknown>;
  if (["get_order_status", "find_recent_orders", "add_order_note"].includes(name) && typeof parsed["identity"] === "string") {
    const { identity, ...rest } = parsed;
    return { ...rest, identity_hash: createHash("sha256").update(identity.trim().toLowerCase()).digest("hex") };
  }
  return parsed;
}
