// Never return the provider body: it may echo credentials or customer data.
export function shopifyAuthError(status: number, payload: unknown): string {
  const value = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const diagnostic = [value["error"], value["error_description"], value["errors"]]
    .filter((x) => typeof x === "string")
    .join(" ")
    .toLowerCase();
  if (diagnostic.includes("shop_not_permitted"))
    return "Shopify : cette boutique ne permet pas la connexion Client ID / Client Secret (shop_not_permitted). Une installation OAuth est nécessaire pour une boutique hors de l'organisation de l'app. Ce parcours n'est pas encore configuré dans AlloClient.";
  if (
    diagnostic.includes("invalid_client") ||
    diagnostic.includes("invalid_client_secret") ||
    diagnostic.includes("invalid api key")
  )
    return "Shopify : identifiants d'app refusés. Recopiez le Client ID et le Client Secret de la même app depuis Dev Dashboard → Settings, uniquement dans le formulaire sécurisé.";
  if (diagnostic.includes("not installed") || diagnostic.includes("app_not_installed"))
    return "Shopify : installez d'abord cette app sur la boutique, puis réessayez la connexion.";
  if (diagnostic.includes("unsupported_grant_type"))
    return "Shopify : ce mode d'authentification n'est pas accepté pour cette app. Une installation OAuth doit être configurée.";
  return `Shopify : connexion refusée (HTTP ${status}), cause non identifiée. Vérifiez l'installation de l'app et ses identifiants. Aucun jeton n'a été enregistré comme valide.`;
}
