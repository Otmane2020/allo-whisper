import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  Clock3,
  Headphones,
  MessageSquareText,
  PhoneIncoming,
  PhoneOutgoing,
  UserRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const recentCalls = [
  { name: "Sophie Martin", detail: "Rendez-vous confirmé", time: "10:42", status: "Traité" },
  { name: "Marc D.", detail: "Question livraison", time: "10:28", status: "Résolu" },
  { name: "Julie Bernard", detail: "Transféré à l'équipe", time: "09:56", status: "Transféré" },
];

export function ProductShowcase() {
  return (
    <section className="overflow-hidden bg-card py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#56635C]">
            Des appels aux résultats
          </span>
          <h2 className="mt-4 font-display text-4xl font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-5xl">
            Vos demandes traitées, vos actions et vos exceptions{" "}
            <span className="rounded-2xl bg-accent px-3 py-0.5">dans le même espace.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#56635C] sm:text-lg">
            AlloClient répond, agit selon les intégrations activées et les autorisations, puis rend compte. Vous ne reprenez que les demandes non éligibles et les décisions sensibles.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">Illustration du suivi des appels — noms, chiffres et situations fictifs, pas des données clients réelles.</p>
        </div>

        <div className="mt-12 grid items-center gap-8 lg:grid-cols-[0.78fr_1.22fr]">
          <div className="relative mx-auto w-full max-w-[390px]">
            <div className="absolute -left-10 top-10 h-40 w-40 rounded-full bg-accent/35 blur-3xl" />
            <div className="absolute -right-8 bottom-12 h-36 w-36 rounded-full bg-primary/10 blur-3xl" />

            <div className="relative mx-auto w-[278px] rounded-[42px] border-[8px] border-ink bg-ink p-2 shadow-[0_28px_70px_rgba(14,31,25,0.22)]">
              <div className="overflow-hidden rounded-[30px] bg-background">
                <div className="flex items-center justify-between bg-ink px-5 py-3 text-[10px] text-ink-foreground/70">
                  <span>09:41</span>
                  <span>AlloClient</span>
                  <span>●●●</span>
                </div>

                <div className="px-5 pb-5 pt-7 text-center">
                  <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-accent text-ink shadow-sm">
                    <Headphones className="h-9 w-9" />
                  </div>
                  <p className="mt-4 text-xs font-medium uppercase tracking-[0.12em] text-[#68716C]">
                    Appel en cours
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold">Olivia</h3>
                  <p className="mt-1 text-sm text-[#56635C]">Cliente · commande #1842</p>
                  <p className="mt-4 font-mono text-3xl font-bold">02:18</p>

                  <div className="mt-6 grid grid-cols-3 gap-2">
                    {[
                      { label: "Mute", Icon: MessageSquareText },
                      { label: "Attente", Icon: Clock3 },
                      { label: "Transfert", Icon: UserRound },
                    ].map(({ label, Icon }) => (
                      <div key={label} className="rounded-2xl bg-secondary p-3">
                        <Icon className="mx-auto h-5 w-5" />
                        <p className="mt-1 text-[10px] font-semibold">{label}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 rounded-2xl border border-border bg-card p-3 text-left">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#68716C]">
                      Résumé en direct
                    </p>
                    <p className="mt-2 text-xs leading-relaxed">
                      La cliente demande où se trouve sa commande. Après vérification de son identité, Olivia consulte le statut disponible et lui explique le suivi.
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-2">
                    <span className="flex min-h-11 items-center justify-center rounded-2xl bg-primary px-2 text-xs font-bold text-primary-foreground">Suivi expliqué</span>
                    <span className="flex min-h-11 items-center justify-center rounded-2xl bg-accent px-2 text-xs font-bold text-ink">Compte rendu prêt</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="absolute -left-1 top-24 hidden rounded-2xl border border-border bg-background p-3 shadow-lg sm:block">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent text-ink">
                  <PhoneIncoming className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold">Réception 24/7</p>
                  <p className="text-[10px] text-[#68716C]">Selon configuration · usage normal</p>
                </div>
              </div>
            </div>

            <div className="absolute -right-2 bottom-28 hidden rounded-2xl border border-border bg-background p-3 shadow-lg sm:block">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent text-ink">
                  <CalendarCheck2 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold">RDV confirmé</p>
                  <p className="text-[10px] text-[#68716C]">Si fonction connectée et autorisée</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-[30px] border border-border bg-background p-3 shadow-[0_24px_70px_rgba(14,31,25,0.10)] sm:p-5">
            <div className="overflow-hidden rounded-[22px] border border-border">
              <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3 sm:px-5">
                <div>
                  <p className="font-display text-sm font-bold sm:text-base">Centre d'appels</p>
                  <p className="text-[10px] text-[#68716C] sm:text-xs">Tous vos appels au même endroit</p>
                </div>
                <Badge variant="success" className="gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-current" />
                  Disponible
                </Badge>
              </div>

              <div className="grid min-h-[420px] sm:grid-cols-[150px_1fr]">
                <aside className="hidden border-r border-border bg-ink p-4 text-ink-foreground sm:block">
                  <p className="mb-5 font-display text-sm font-bold text-accent">AlloClient</p>
                  {["Téléphone", "Annuaire", "Historique", "Statistiques", "Paramètres"].map(
                    (item, index) => (
                      <div
                        key={item}
                        className={
                          "mb-1 rounded-xl px-3 py-2.5 text-xs " +
                          (index === 0 ? "bg-accent font-bold text-ink" : "text-ink-foreground/65")
                        }
                      >
                        {item}
                      </div>
                    ),
                  )}
                </aside>

                <div className="p-4 sm:p-5">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-secondary p-4">
                      <PhoneIncoming className="h-5 w-5 text-primary" />
                      <p className="mt-3 font-display text-2xl font-bold">18</p>
                      <p className="text-[11px] text-[#68716C]">appels entrants aujourd'hui</p>
                    </div>
                    <div className="rounded-2xl bg-secondary p-4">
                      <Check className="h-5 w-5 text-primary" />
                      <p className="mt-3 font-display text-2xl font-bold">14</p>
                      <p className="text-[11px] text-[#68716C]">résolus par l'IA</p>
                    </div>
                    <div className="rounded-2xl bg-secondary p-4">
                      <PhoneOutgoing className="h-5 w-5 text-primary" />
                      <p className="mt-3 font-display text-2xl font-bold">3</p>
                      <p className="text-[11px] text-[#68716C]">rappels effectués</p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-2xl border border-border p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#68716C]">
                          Appel actif
                        </p>
                        <p className="mt-1 font-display text-lg font-bold">Sophie Martin</p>
                      </div>
                      <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-ink">
                        Olivia répond
                      </span>
                    </div>
                    <div className="mt-4 flex h-12 items-center gap-1 rounded-xl bg-ink px-4">
                      {[18, 28, 16, 34, 23, 38, 18, 29, 42, 25, 17, 33, 20, 36, 24].map(
                        (height, index) => (
                          <span
                            key={index}
                            className="flex-1 rounded-full bg-accent"
                            style={{ height }}
                          />
                        ),
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold">
                        Livraison
                      </span>
                      <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold">
                        Client identifié
                      </span>
                      <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold">
                        Commande retrouvée
                      </span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="mb-2 text-xs font-semibold">Derniers appels</p>
                    <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
                      {recentCalls.map((call) => (
                        <div key={call.name} className="flex items-center gap-3 bg-card px-3 py-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary">
                            <UserRound className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold">{call.name}</p>
                            <p className="truncate text-[10px] text-[#68716C]">{call.detail}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] text-[#68716C]">{call.time}</p>
                            <p className="text-[10px] font-semibold text-primary">{call.status}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                ["Répond", "L'IA décroche avec votre accueil et vos règles."],
                ["Agit", "Elle exécute les actions accessibles et autorisées."],
                ["Rend compte", "Elle récapitule les actions et remonte les exceptions."],
              ].map(([title, copy], index) => (
                <div key={title} className="rounded-2xl border border-border bg-card p-4">
                  <span className="font-mono text-[10px] text-[#68716C]">0{index + 1}</span>
                  <p className="mt-1 font-display text-base font-bold">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#56635C]">{copy}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg">
            <a href="#test-ia">
              Tester un vrai appel
              <ArrowRight className="ml-2 h-4 w-4" />
            </a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
              Configurer mon agent
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
