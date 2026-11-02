import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { BrainCircuit, CalendarDays, Inbox, LayoutDashboard, LogOut, Menu, MessageSquareText, Users, X, BookOpen, Mail } from "lucide-react";
import { useEffect, useState } from "react";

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
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
        <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen((v) => !v)} aria-label="Ouvrir le menu"><Menu className="h-5 w-5" /></Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            await supabase.auth.signOut();
            void navigate({ to: "/auth" });
          }}
        >
          <LogOut className="mr-2 h-4 w-4" /> Se déconnecter
        </Button></div>
      </header>
      <div className="mx-auto flex max-w-7xl">
        <aside className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-[73px] left-0 z-30 w-72 border-r bg-card p-4 shadow-xl transition-transform lg:static lg:inset-auto lg:min-h-[calc(100vh-73px)] lg:translate-x-0 lg:shadow-none`}>
          <div className="mb-4 flex items-center justify-between lg:hidden"><span className="font-semibold">Menu Superadmin</span><Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)}><X className="h-4 w-4" /></Button></div>
          <nav className="grid gap-2">
            <Link onClick={() => setSidebarOpen(false)} to="/superadmin" className="inline-flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-secondary"><LayoutDashboard className="h-4 w-4"/>Opérations</Link>
            <Link onClick={() => setSidebarOpen(false)} to="/superadmin/prospects" className="inline-flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-secondary"><Users className="h-4 w-4"/>Prospects</Link>
            <Link onClick={() => setSidebarOpen(false)} to="/superadmin/olivia" className="inline-flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-secondary"><BookOpen className="h-4 w-4"/>Contexte Olivia</Link>
            <Link onClick={() => setSidebarOpen(false)} to="/superadmin/agenda" className="inline-flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-secondary"><CalendarDays className="h-4 w-4"/>Agenda</Link>
            <Link onClick={() => setSidebarOpen(false)} to="/superadmin/learning" className="inline-flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-secondary"><BrainCircuit className="h-4 w-4"/>Learning Olivia</Link>
            <Link onClick={() => setSidebarOpen(false)} to="/superadmin/history" className="inline-flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-secondary"><MessageSquareText className="h-4 w-4"/>Historique conversations</Link>
            <Link onClick={() => setSidebarOpen(false)} to="/superadmin/emails" className="inline-flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-secondary"><Mail className="h-4 w-4"/>Emails</Link>
            <Link onClick={() => setSidebarOpen(false)} to="/superadmin/devis" className="inline-flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-secondary"><Inbox className="h-4 w-4" />Demandes de devis</Link>
            <Link onClick={() => setSidebarOpen(false)} to="/superadmin/support" className="inline-flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-secondary"><Inbox className="h-4 w-4"/>Tickets support</Link>
          </nav>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6"><Outlet /></main>
      </div>
    </div>
  );
}
