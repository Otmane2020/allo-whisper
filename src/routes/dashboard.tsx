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
  LifeBuoy,
  Headset,
} from "lucide-react";
import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ClipboardCheck, Loader2, ShieldCheck } from "lucide-react";
import { getCustomerAccess } from "@/lib/customer-access.functions";
import { PendingOfferPanel } from "@/components/dashboard/pending-offer-panel";

import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/logo-mark";
import { LineActivationBanner } from "@/components/dashboard/line-activation-banner";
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
  { to: "/dashboard/centre-appels", label: "Centre d’appels", shortLabel: "Centre", icon: Headset, exact: false },
  { to: "/dashboard/commandes", label: "Commandes", icon: Boxes, exact: false },
  {
    to: "/dashboard/tickets",
    label: "Demandes SAV",
    shortLabel: "SAV",
    icon: TicketCheck,
    exact: false,
  },
  { to: "/dashboard/agent", label: "Mon agent", shortLabel: "Agent", icon: Bot, exact: false },
] as const;

const secondaryNav = [
  { to: "/dashboard/telephone", label: "Téléphonie", icon: Radio, exact: false },
  { to: "/dashboard/integrations", label: "Ma boutique et mes outils", icon: Plug, exact: false },
  { to: "/dashboard/abonnement", label: "Offre et devis", icon: CreditCard, exact: false },
  { to: "/dashboard/help", label: "Aide & contact", icon: LifeBuoy, exact: false },
] as const;

function DashboardLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();
  const loadAccess = useServerFn(getCustomerAccess);
  const access = useQuery({
    queryKey: ["customer-access", user?.id],
    queryFn: () => loadAccess({}),
    enabled: Boolean(session),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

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

  // Fail closed: unapproved clients must never mount operational dashboard children.
  if (access.isPending) return <div className="grid min-h-screen place-items-center bg-secondary/30 text-sm text-muted-foreground"><Loader2 className="mr-3 h-5 w-5 animate-spin" /> Vérification de votre dossier…</div>;
  if (access.isError || !access.data) return (
    <div className="grid min-h-screen place-items-center bg-secondary/30 p-6"><div className="max-w-lg rounded-2xl border bg-card p-7 text-center">
      <h1 className="font-display text-xl font-bold">Impossible de vérifier votre accès</h1>
      <p className="mt-3 text-sm text-muted-foreground">Par sécurité, l’espace opérationnel reste fermé pendant cette vérification.</p>
      <Button onClick={() => void access.refetch()} className="mt-5">Réessayer</Button>
    </div></div>
  );
  if (!access.data.standardEnabled) return <QuotePendingDashboard status={access.data.standardStatus} userEmail={user?.email ?? ""} onSignOut={async () => { await supabase.auth.signOut(); void navigate({ to: "/auth" }); }} />;

  const isActive = (item: { to: string; exact: boolean }) =>
    item.exact ? pathname === item.to : pathname.startsWith(item.to);

  return (
    <div className="min-h-screen bg-secondary/30 lg:flex">
      <aside className="hidden w-60 shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar px-3 py-4 text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:h-dvh xl:w-64 xl:px-5 xl:py-5">
        <div className="shrink-0 px-3 pb-5 pt-1">
          <Link to="/" className="flex items-center gap-3 px-2">
            <LogoMark className="h-9 w-9" />
            <span className="font-display text-xl font-bold leading-none tracking-tight text-sidebar-foreground">
              AlloClient
            </span>
          </Link>
        </div>

        <nav
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3 pr-1 [scrollbar-width:thin]"
          aria-label="Navigation principale"
        >
          {mainNav.map((item) => (
            <NavLink key={item.to} item={item} active={isActive(item)} />
          ))}
          <div className="my-2" />
          <p className="px-4 pb-1 pt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            Réglages
          </p>
          {secondaryNav.map((item) => (
            <NavLink key={item.to} item={item} active={isActive(item)} />
          ))}
        </nav>

        <div className="mt-2 shrink-0 rounded-[18px] border border-sidebar-border bg-background p-3.5 shadow-sm xl:p-4">
          <span className="text-sm font-semibold text-sidebar-foreground">Compte activé</span>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {user?.email ?? "Mon compte"}
          </p>
          <Link
            to="/dashboard/abonnement"
            className="mt-2 inline-flex items-center text-xs font-semibold text-primary underline-offset-4 hover:underline"
          >
            Mon devis
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 h-8 w-full justify-start rounded-xl px-2 text-xs text-muted-foreground hover:bg-secondary"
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
            <LogoMark className="h-9 w-9" />
            AlloClient
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/dashboard/abonnement"
              className="grid h-9 w-9 place-items-center rounded-xl border bg-card"
              aria-label="Offre et devis"
            >
              <CreditCard className="h-4 w-4" />
            </Link>
            <Link
              to="/dashboard/integrations"
              className="grid h-9 w-9 place-items-center rounded-xl border bg-card"
              aria-label="Ma boutique et mes outils"
            >
              <Plug className="h-4 w-4" />
            </Link>
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-xl border bg-card"
              aria-label="Se déconnecter"
              onClick={async () => {
                await supabase.auth.signOut();
                void navigate({ to: "/auth" });
              }}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="pb-24 lg:pb-0">
          <LineActivationBanner />
          {!pathname.startsWith("/dashboard/centre-appels") ? (
            <div className="sticky top-[65px] z-20 border-b border-slate-200 bg-background/95 px-4 py-3 shadow-sm backdrop-blur sm:px-6 lg:top-0 lg:px-8">
              <div className="mx-auto flex max-w-6xl flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-950 px-4 py-3 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10">
                    <Headset className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold sm:text-base">
                      Centre d’appels
                    </p>
                    <p className="truncate text-xs text-white/65 sm:text-sm">
                      Votre poste opérateur : appels entrants, sortants, contacts et suivi en direct.
                    </p>
                  </div>
                </div>
                <Button
                  asChild
                  size="sm"
                  className="h-10 shrink-0 rounded-xl bg-white px-4 font-semibold text-slate-950 hover:bg-white/90"
                >
                  <Link to="/dashboard/centre-appels">
                    <Headset className="mr-2 h-4 w-4" />
                    Ouvrir le centre d’appels
                  </Link>
                </Button>
              </div>
            </div>
          ) : null}
          <Outlet />
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t bg-background/95 px-1 pb-[max(.35rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_30px_rgba(0,0,0,.06)] backdrop-blur lg:hidden"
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
        "mb-1 flex items-center gap-3 rounded-[13px] px-3.5 py-2.5 text-sm font-medium transition-colors xl:px-4",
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

const quoteStatusText: Record<string, { title: string; message: string }> = {
  new: { title: "Votre demande de devis est reçue", message: "Notre équipe étudie votre besoin. Vous recevrez une proposition personnalisée après qualification." },
  reviewing: { title: "Votre demande est à l’étude", message: "Nous préparons votre proposition en tenant compte de votre activité et des services souhaités." },
  approved: { title: "Votre dossier a été approuvé", message: "Notre équipe prépare votre offre Stripe personnalisée. Aucun paiement ne vous est demandé tant qu'elle n'est pas disponible." },
  quoted: { title: "Votre offre personnalisée est disponible", message: "Retrouvez ci-dessous les conditions de votre proposition, puis réglez-la sur Stripe si vous souhaitez activer votre espace." },
  quoted: { title: "Votre proposition est en cours de validation", message: "Votre projet est à l’étape du devis. L’espace opérationnel sera ouvert après acceptation par notre équipe." },
  closed: { title: "Votre dossier est clôturé", message: "Vous pouvez nous transmettre une nouvelle demande ou modifier les informations de votre entreprise." },
};

function QuotePendingDashboard({ status, userEmail, onSignOut }: {
  status: string | null; userEmail: string; onSignOut: () => Promise<void>;
}) {
  const content = status ? quoteStatusText[status] ?? quoteStatusText["new"]! : null;
  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-3 font-display text-lg font-bold">
            <LogoMark className="h-9 w-9" /> AlloClient
          </Link>
          <Button variant="ghost" size="sm" onClick={() => void onSignOut()}>
            <LogOut className="mr-2 h-4 w-4" /> Déconnexion
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
        <div className="rounded-3xl border bg-card p-7 shadow-sm sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">
            <ClipboardCheck className="h-4 w-4" /> {status ? "Dossier commercial" : "Première étape"}
          </span>
          <h1 className="mt-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {content?.title ?? "Bienvenue chez AlloClient"}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
            {content?.message ?? "Pour démarrer, décrivez votre entreprise et personnalisez votre accueil téléphonique. Nous vous préparerons un devis sans engagement."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/onboarding">
              {status ? "Voir ou modifier ma demande" : "Demander mon devis"} <ArrowRight className="ml-2 h-4 w-4" />
            </Link></Button>
          </div>
          <PendingOfferPanel module="standard" />
          <div className="mt-8 flex items-start gap-3 rounded-2xl border bg-secondary/30 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">Votre espace est réservé jusqu’à validation</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Après validation du devis, vous accéderez au tableau de bord complet : appels,
                configuration du conseiller, ligne téléphonique, intégrations et suivi. Aucun
                service n’est présenté comme actif avant sa mise en service réelle.
              </p>
            </div>
          </div>
        </div>
        <p className="mt-5 text-center text-xs text-muted-foreground">{userEmail}</p>
      </main>
    </div>
  );
}
