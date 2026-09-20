import { Link, Outlet, createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bot,
  CreditCard,
  Boxes,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  PhoneCall,
  Radio,
  Plug,
  TicketCheck,
} from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
  }),
  component: DashboardLayout,
});

const mainNav = [
  { to: "/dashboard", label: "Accueil", icon: LayoutDashboard, exact: true },
  { to: "/dashboard/appels", label: "Appels", icon: PhoneCall, exact: false },
  { to: "/dashboard/commandes", label: "Commandes", icon: Boxes, exact: false },
  {
    to: "/dashboard/tickets",
    label: "Demandes SAV",
    shortLabel: "SAV",
    icon: TicketCheck,
    exact: false,
  },
  { to: "/dashboard/agent", label: "Mon agent", shortLabel: "Léa", icon: Bot, exact: false },
] as const;

const secondaryNav = [
  { to: "/dashboard/telephone", label: "Téléphonie", icon: Radio, exact: false },
  { to: "/dashboard/integrations", label: "Ma boutique et mes outils", icon: Plug, exact: false },
  { to: "/dashboard/abonnement", label: "Forfait et paiement", icon: CreditCard, exact: false },
] as const;

function DashboardLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !session) void navigate({ to: "/auth" });
  }, [loading, session, navigate]);

  if (loading || !session) {
    return (
      <div className="grid min-h-screen place-items-center bg-secondary/30 text-sm text-muted-foreground">
        Ouverture de votre espace…
      </div>
    );
  }

  const isActive = (item: { to: string; exact: boolean }) =>
    item.exact ? pathname === item.to : pathname.startsWith(item.to);

  return (
    <div className="min-h-screen bg-secondary/30 lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col justify-between gap-9 border-r border-sidebar-border bg-sidebar px-5 py-7 text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="px-3 pb-9 pt-1">
          <Link to="/" className="flex items-center gap-3 px-2">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-ink text-signal">
              <PhoneCall className="h-4.5 w-4.5" />
            </span>
            <span className="font-display text-xl font-bold leading-none tracking-tight text-sidebar-foreground">
              AlloClient
            </span>
          </Link>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5" aria-label="Navigation principale">
          {mainNav.map((item) => (
            <NavLink key={item.to} item={item} active={isActive(item)} />
          ))}
          <div className="my-3" />
          <p className="px-4 pb-1 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            Réglages
          </p>
          {secondaryNav.map((item) => (
            <NavLink key={item.to} item={item} active={isActive(item)} />
          ))}
        </nav>

        <div className="rounded-[20px] border border-sidebar-border bg-background p-[18px]">
          <span className="text-[15px] font-semibold text-sidebar-foreground">Mode découverte</span>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {user?.email ?? "Mon compte"}
          </p>
          <Link
            to="/dashboard/abonnement"
            className="mt-3 inline-flex items-center text-xs font-semibold text-primary underline-offset-4 hover:underline"
          >
            Choisir un plan
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3 w-full justify-start rounded-xl px-2 text-muted-foreground hover:bg-secondary"
            onClick={async () => {
              await supabase.auth.signOut();
              void navigate({ to: "/auth" });
            }}
          >
            <LogOut className="mr-2 h-4 w-4" /> Se déconnecter
          </Button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/95 px-4 py-3 backdrop-blur lg:hidden">
          <Link to="/dashboard" className="flex items-center gap-2 font-display font-bold">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <PhoneCall className="h-4 w-4" />
            </span>
            AlloClient
          </Link>
          <Link
            to="/dashboard/integrations"
            className="grid h-9 w-9 place-items-center rounded-xl border bg-card"
            aria-label="Ma boutique et mes outils"
          >
            <Plug className="h-4 w-4" />
          </Link>
        </header>

        <main className="pb-24 lg:pb-0">
          <Outlet />
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background/95 px-1 pb-[max(.35rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_30px_rgba(0,0,0,.06)] backdrop-blur lg:hidden"
        aria-label="Navigation mobile"
      >
        {mainNav.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className={cn("h-5 w-5", active && "stroke-[2.5]")} />
              <span className="max-w-full truncate">
                {("shortLabel" in item && item.shortLabel) || item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function NavLink({
  item,
  active,
}: {
  item: { to: string; label: string; icon: typeof MessageSquareText };
  active: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      className={cn(
        "flex items-center gap-3.5 rounded-[14px] px-4 py-3 text-[15px] font-medium transition-colors",
        active
          ? "bg-sidebar-primary font-semibold text-sidebar-primary-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
      <span>{item.label}</span>
    </Link>
  );
}
