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
  { to: "/dashboard/tickets", label: "Demandes SAV", shortLabel: "SAV", icon: TicketCheck, exact: false },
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
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="border-b border-sidebar-border px-5 py-5">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
              <PhoneCall className="h-5 w-5" />
            </span>
            <div>
              <span className="block font-display text-lg font-bold leading-none">AlloClient</span>
              <span className="mt-1 block text-xs text-sidebar-foreground/55">Espace client</span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Navigation principale">
          {mainNav.map((item) => (
            <NavLink key={item.to} item={item} active={isActive(item)} />
          ))}
          <div className="my-4 border-t border-sidebar-border" />
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/45">
            Réglages
          </p>
          {secondaryNav.map((item) => (
            <NavLink key={item.to} item={item} active={isActive(item)} />
          ))}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <div className="rounded-2xl bg-sidebar-accent p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-sidebar-accent-foreground">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              Léa est prête
            </div>
            <p className="mt-1 truncate text-xs text-sidebar-foreground/55">{user?.email ?? "Mon compte"}</p>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-sidebar-background/25 px-3 py-2 text-xs"><span>Mode découverte</span><Link to="/dashboard/abonnement" className="font-semibold text-sidebar-primary">Choisir un plan</Link></div>
            <Button
              variant="ghost"
              size="sm"
              className="mt-3 w-full justify-start px-2 text-sidebar-foreground/70 hover:bg-sidebar-background/40"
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
              <span className="max-w-full truncate">{("shortLabel" in item && item.shortLabel) || item.label}</span>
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
        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
        active
          ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
          : "text-sidebar-foreground/68 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" />
      <span>{item.label}</span>
    </Link>
  );
}
