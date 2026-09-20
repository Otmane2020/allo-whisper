import { Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { LogOut, ShieldCheck } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

// Espace interne, non lié depuis la navigation publique ni le tableau de
// bord client. Protégé côté serveur par requireSuperAdmin sur chaque appel
// de fonction ; ici on renvoie seulement les visiteurs non connectés vers
// /auth pour éviter d'exposer la page vide.
export const Route = createFileRoute("/superadmin")({
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
  }),
  component: SuperAdminLayout,
});

function SuperAdminLayout() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();

  useEffect(() => {
    if (!loading && !session) void navigate({ to: "/auth" });
  }, [loading, session, navigate]);

  if (loading || !session) {
    return (
      <div className="grid min-h-screen place-items-center bg-secondary/30 text-sm text-muted-foreground">
        Ouverture de l'espace superadmin…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="flex items-center justify-between border-b border-border bg-card px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-ink text-signal">
            <ShieldCheck className="h-4.5 w-4.5" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">
            AlloClient — Superadmin
          </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            await supabase.auth.signOut();
            void navigate({ to: "/auth" });
          }}
        >
          <LogOut className="mr-2 h-4 w-4" /> Se déconnecter
        </Button>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
