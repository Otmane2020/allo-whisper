import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Inbox, LayoutDashboard, LogOut, Users } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/logo-mark";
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
          <LogoMark className="h-9 w-9" />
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
      <nav className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 pt-5 sm:px-6"><Link to="/superadmin" className="inline-flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm font-medium"><LayoutDashboard className="h-4 w-4"/>Opérations</Link><Link to="/superadmin/prospects" className="inline-flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm font-medium"><Users className="h-4 w-4"/>Prospects</Link><Link to="/superadmin/support" className="inline-flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm font-medium"><Inbox className="h-4 w-4"/>Support & messagerie</Link></nav>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
