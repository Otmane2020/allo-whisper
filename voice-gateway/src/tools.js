import { isToolAllowed, OPENAI_VOICE_TOOLS } from "./tool-definitions.js";
import { normalizeCallPurpose } from "./agent-settings.js";

export const VOICE_TOOLS = OPENAI_VOICE_TOOLS;
export const SALES_BUSINESS_SENTINEL = "00000000-0000-0000-0000-000000000000";

export async function executeVoiceTool(
  cfg,
  {
    businessId,
    callId,
    prospectId = null,
    contactNumber = null,
    contactEmail = null,
    callPurpose = "standard",
  },
  name,
  args,
  signal,
) {
  const purpose = normalizeCallPurpose(callPurpose);
  if (!isToolAllowed(purpose, name) || ["transfer_to_human", "end_call"].includes(name)) {
    return { error: "Outil indisponible dans ce contexte" };
  }
  if (purpose === "standard" && !businessId) return { error: "Entreprise indisponible" };
  if (purpose === "cold_prospecting" && !prospectId)
    return { error: "Prospect indisponible" };

  const toolArgs = { ...(args ?? {}) };
  if (contactNumber && !toolArgs.phone) {
    if (["public_prospecting", "cold_prospecting"].includes(purpose) && name === "request_sales_demo") {
      toolArgs.phone = contactNumber;
    }
    if (purpose === "standard" && ["create_callback_request", "create_customer_appointment"].includes(name)) {
      toolArgs.phone = contactNumber;
    }
  }

  if (
    ["public_prospecting", "cold_prospecting"].includes(purpose) &&
    name === "request_sales_demo" &&
    contactEmail &&
    !Object.prototype.hasOwnProperty.call(toolArgs, "email")
  ) {
    toolArgs.email = contactEmail;
  }

  if (
    purpose === "standard" &&
    ["create_callback_request", "create_customer_appointment"].includes(name) &&
    !toolArgs.phone
  ) {
    return {
      success: false,
      missing_phone: true,
      message: "Numéro de téléphone requis pour cette action.",
    };
  }

  const timeout = AbortSignal.timeout(name === "add_order_note" ? 22000 : 7000);
  const response = await fetch(`${cfg.alloClientUrl}/api/public/telephony/tools`, {
    method: "POST",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: { Authorization: `Bearer ${cfg.gatewaySecret}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      business_id: businessId ?? SALES_BUSINESS_SENTINEL,
      call_id: callId,
      prospect_id: prospectId,
      call_purpose: purpose,
      tool: name,
      arguments: toolArgs,
    }),
  });
  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();
      detail = String(body?.error ?? "");
    } catch {}
    return {
      success: false,
      retryable: response.status >= 500,
      message: detail || `Action calendrier indisponible (${response.status})`,
    };
  }
  cfg.onServiceStatus?.("alloclient", true);
  const payload = await response.json();
  return payload.result;
}
