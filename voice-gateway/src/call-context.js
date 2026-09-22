export function parseInboundAppArgs(args = []) {
  const [scenario, calledNumber = "inconnu", rawPurpose, rawBusinessId, rawProspectId, rawContactNumber] = args;
  return {
    scenario,
    calledNumber,
    callPurpose: rawPurpose || "standard",
    businessId: rawBusinessId === "_" ? null : rawBusinessId || null,
    prospectId: rawProspectId || null,
    contactNumber: rawContactNumber || null,
  };
}

export function buildInboundAppArgs({ calledNumber, callPurpose, businessId, prospectId, contactNumber }) {
  return [
    "inbound",
    calledNumber,
    callPurpose || "standard",
    businessId || "_",
    prospectId || "",
    contactNumber || "",
  ].join(",");
}
