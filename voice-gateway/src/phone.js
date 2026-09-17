// Normalisation des numéros français : 07XXXXXXXX, 00337XXXXXXXX et
// +337XXXXXXXX donnent tous +337XXXXXXXX (E.164).
export function normalizePhone(value) {
  const digits = String(value).replace(/\D/g, "");
  if (digits.startsWith("0033")) return `+33${digits.slice(4)}`;
  if (digits.startsWith("33") && digits.length === 11) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `+33${digits.slice(1)}`;
  return digits ? `+${digits}` : "";
}

// Clé de comparaison utilisée côté AlloClient : les 9 derniers chiffres.
export function last9(value) {
  const digits = String(value).replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : digits;
}
