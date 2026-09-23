export function parseInboundAppArgs(args = []) {
  const [
    scenario,
    calledNumber = "inconnu",
    rawPurpose,
    rawBusinessId,
    rawProspectId,
    rawContactNumber,
    rawCallbackJobId,
  ] = args;
  return {
    scenario,
    calledNumber,
    callPurpose: rawPurpose || "standard",
    businessId: rawBusinessId === "_" ? null : rawBusinessId || null,
    prospectId: rawProspectId || null,
    contactNumber: rawContactNumber || null,
    callbackJobId: rawCallbackJobId || null,
  };
}

export function buildInboundAppArgs({
  calledNumber,
  callPurpose,
  businessId,
  prospectId,
  contactNumber,
  callbackJobId,
}) {
  return [
    "inbound",
    calledNumber,
    callPurpose || "standard",
    businessId || "_",
    prospectId || "",
    contactNumber || "",
    callbackJobId || "",
  ].join(",");
}
