import { Link, Outlet, createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bot,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Package,
  PhoneCall,
  PhoneOutgoing,
  Plug,
  Radio,
  Settings2,
  Ticket,
} from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard")({
  component: DashboardLayout,
});

const nav = [
  { to: "/dashboard", label: "Vue d'ensemble", icon: LayoutDashboard, exact: true },
  { to: "/dashboard/appels", label: "Journal d'appels", icon: PhoneCall, exact: false },
  { to: "/dashboard/telephone", label: "Téléphonie", icon: PhoneOutgoing, exact: false },
  { to: "/dashboard/passerelle", label: "Passerelle vocale", icon: Radio, exact: false },
  { to: "/dashboard/commandes", label: "Commandes", icon: Package, exact: false },
  { to: "/dashboard/tickets", label: "Dossiers SAV", icon: Ticket, exact: false },
  { to: "/dashboard/assistant", label: "Assistant IA", icon: Bot, exact: false },
  { to: "/dashboard/agent", label: "Configuration", icon: Settings2, exact: false },
  { to: "/dashboard/mode-test", label: "Mode test", icon: FlaskConical, exact: false },
  { to: "/dashboard/integrations", label: "Intégrations", icon: Plug, exact: false },
] as const;

function DashboardLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !session) {
      void navigate({ to: "/auth" });
    }
  }, [loading, session, navigate]);

  if (loading || !session) {
    return (
      <div className="grid min-h-screen place-items-center bg-secondary/40 text-sm text-muted-foreground">
        Chargement de votre espace…
      </div>
    );
  }



  return (
    <div className="min-h-screen bg-secondary/40 lg:flex">
      <aside className="bg-sidebar text-sidebar-foreground lg:w-64 lg:shrink-0">
        <div className="flex items-center justify-between px-4 py-4 lg:block">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
              <PhoneCall className="h-5 w-5" />
            </span>
            <span className="font-display text-lg font-bold">AlloClient</span>
          </Link>
          <Link
            to="/"
            className="flex items-center gap-1 text-xs text-sidebar-foreground/70 hover:text-sidebar-foreground lg:mt-4"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour au site
          </Link>
        </div>

        <nav className="flex gap-1 overflow-x-auto border-t border-sidebar-border px-3 py-2 lg:mt-2 lg:flex-col lg:overflow-visible lg:px-3 lg:py-4">
          {nav.map((item) => {
            const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-4 py-4">
          <div className="rounded-2xl bg-sidebar-accent p-4 text-sm">
            <p className="truncate font-display font-semibold text-sidebar-accent-foreground">
              {user?.email ?? "Mon compte"}
            </p>
            <p className="mt-1 text-sidebar-foreground/70">Offre Boutique · 648 / 1 200 min</p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-3 w-full justify-start px-2 text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
              onClick={async () => {
                await supabase.auth.signOut();
                void navigate({ to: "/auth" });
              }}
            >
              <LogOut className="mr-2 h-4 w-4" /> Se déconnecter
            </Button>
          </div>
        </div>

      </aside>

      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
