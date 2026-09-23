const decodeArg = (value) => {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

export function parseInboundAppArgs(args = []) {
  const [
    scenario,
    calledNumber = "inconnu",
    rawPurpose,
    rawBusinessId,
    rawProspectId,
    rawContactNumber,
    rawCallbackJobId,
    rawLeadName,
    rawLeadActivity,
  ] = args;
  return {
    scenario,
    calledNumber,
    callPurpose: rawPurpose || "standard",
    businessId: rawBusinessId === "_" ? null : rawBusinessId || null,
    prospectId: rawProspectId || null,
    contactNumber: rawContactNumber || null,
    callbackJobId: rawCallbackJobId || null,
    leadName: decodeArg(rawLeadName),
    leadActivity: decodeArg(rawLeadActivity),
  };
}

export function buildInboundAppArgs({
  calledNumber,
  callPurpose,
  businessId,
  prospectId,
  contactNumber,
  callbackJobId,
  leadName,
  leadActivity,
}) {
  return [
    "inbound",
    calledNumber,
    callPurpose || "standard",
    businessId || "_",
    prospectId || "",
    contactNumber || "",
    callbackJobId || "",
    leadName ? encodeURIComponent(leadName) : "",
    leadActivity ? encodeURIComponent(leadActivity) : "",
  ].join(",");
}
