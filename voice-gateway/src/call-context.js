export function parseInboundAppArgs(args = []) {
  const [scenario, calledNumber = "inconnu", rawPurpose, rawBusinessId, rawProspectId] = args;
  return {
    scenario,
    calledNumber,
    callPurpose: rawPurpose || "standard",
    businessId: rawBusinessId === "_" ? null : rawBusinessId || null,
    prospectId: rawProspectId || null,
  };
}

export function buildInboundAppArgs({ calledNumber, callPurpose, businessId, prospectId }) {
  return [
    "inbound",
    calledNumber,
    callPurpose || "standard",
    businessId || "_",
    prospectId || "",
  ].join(",");
}
