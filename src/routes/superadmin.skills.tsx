import { createFileRoute, redirect } from "@tanstack/react-router";

// Le catalogue passif a été supprimé : les skills s'exécutent dans les actions
// de Prospects (préparation, appels, comptes rendus) et dans les parcours vocaux.
export const Route = createFileRoute("/superadmin/skills")({
  beforeLoad: () => {
    throw redirect({ to: "/superadmin/prospects" });
  },
  component: () => null,
});
