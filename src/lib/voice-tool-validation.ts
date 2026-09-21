import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
export function validGatewaySecret(token: string, secret?: string) {
  if (!secret) return false;
  const a = Buffer.from(token),
    b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const voiceToolRequest = z.object({
  business_id: z.string().uuid(),
  call_id: z.string().min(3).max(128),
  prospect_id: z.string().uuid().optional(),
  call_purpose: z.enum(["public_prospecting", "cold_prospecting", "onboarding_courtesy", "standard"]).optional(),
  name: z.enum([
    "search_catalog",
    "search_pages",
    "get_product",
    "check_stock",
    "get_order_status",
    "create_callback_request",
    "request_sales_demo",
    "update_prospect_status",
    "add_prospect_note",
    "schedule_sales_callback",
    "mark_do_not_contact",
    "get_sales_calendar_availability",
    "create_customer_appointment",
  ]),
  args: z.record(z.string(), z.unknown()),
});
export function validateToolArgs(name: string, args: unknown) {
  const schemas = {
    search_pages: z.object({ query: z.string().min(1).max(500) }),
    search_catalog: z.object({
      query: z.string().min(1).max(500),
      limit: z.number().int().min(1).max(5).default(5),
    }),
    get_product: z.object({ product_id: z.string().min(1).max(200) }),
    check_stock: z.object({ product_id: z.string().min(1).max(200) }),
    get_order_status: z.object({
      order_number: z.string().min(1).max(100),
      identity: z.string().min(3).max(200),
    }),
    create_callback_request: z.object({
      name: z.string().min(1).max(100),
      phone: z.string().regex(/^\+\d{10,14}$/),
      reason: z.string().min(1).max(1000),
    }),
    request_sales_demo: z.object({
      name: z.string().min(1).max(100),
      email: z.string().email().max(200),
      phone: z.string().regex(/^\+\d{10,14}$/),
      activity: z.string().min(2).max(300),
      preferred_date: z.string().min(3).max(120),
      need: z.string().max(1000).optional(),
      note: z.string().max(2000).optional(),
    }),
    update_prospect_status: z.object({ status: z.enum(["contacte", "interested", "qualified", "appointment_booked", "not_interested", "callback_requested"]) }),
    add_prospect_note: z.object({ note: z.string().min(1).max(2000) }),
    schedule_sales_callback: z.object({ requested_at: z.string().min(3).max(120), note: z.string().max(1000).optional() }),
    mark_do_not_contact: z.object({ reason: z.string().max(1000).optional() }),
    get_sales_calendar_availability: z.object({ preferred_period: z.string().max(120).optional() }),
    create_customer_appointment: z.object({ name: z.string().min(1).max(100), phone: z.string().regex(/^\+\d{10,14}$/), requested_at: z.string().min(3).max(120), reason: z.string().min(1).max(1000) }),
  };
  const key = name as keyof typeof schemas;
  if (!schemas[key]) throw new Error("Outil non autorisé");
  const parsed = schemas[key].parse(args);
  if (key === "get_order_status" && "identity" in parsed) {
    return {
      order_number: parsed.order_number,
      identity_hash: createHash("sha256")
        .update(parsed.identity.trim().toLowerCase())
        .digest("hex"),
    };
  }
  return parsed;
}
