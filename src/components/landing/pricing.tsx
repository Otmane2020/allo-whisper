import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Headphones, PhoneCall, Settings2 } from "lucide-react";

import { Button } from "@/components/ui/button";

const quoteCriteria = [
  {
    icon: PhoneCall,
    title: "Votre volume",
    description: "Quelques appels par semaine ou plusieurs centaines par jour : le dimensionnement suit votre activité.",
  },
  {
    icon: Settings2,
    title: "Vos fonctionnalités",
    description: "Réponses aux questions, réservations, suivi de commande, actions métier et intégrations réellement nécessaires.",
  },
  {
    icon: Headphones,
    title: "Votre organisation",
    description: "Horaires, langues, transfert à un humain, suivi des appels et niveau d'accompagnement souhaité.",
  },
] as const;

export function Pricing() {
  return (
    <section id="tarifs" className="scroll-mt-24 bg-card py-16 sm:py-20 lg:py-24">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 sm:px-8 lg:px-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#56635C]">
            Tarification sur mesure
          </span>
          <h2 className="mt-4 font-display text-4xl font-extrabold leading-tight tracking-[-0.03em] sm:text-5xl">
            Le bon standard IA, au prix adapté à vos besoins.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-[#56635C] sm:text-lg">
            Un commerce avec quelques appels ne doit pas payer comme une entreprise avec un volume important.
            Chaque configuration fait l'objet d'une proposition personnalisée.
          </p>
        </div>

        <div className="overflow-hidden rounded-[32px] border border-border bg-background shadow-sm">
          <div className="grid items-center gap-8 p-7 sm:p-10 lg:grid-cols-[0.9fr_1.1fr] lg:p-12">
            <div>
              <span className="inline-flex rounded-full bg-accent px-4 py-2 text-xs font-bold uppercase tracking-wide text-ink">
                Prix d'appel
              </span>
              <div className="mt-6 flex flex-wrap items-baseline gap-2">
                <span className="text-base font-medium text-[#56635C]">À partir de</span>
                <strong className="font-display text-6xl font-extrabold tracking-tight sm:text-7xl">9,99 €</strong>
                <span className="text-base text-[#56635C]">/ mois</span>
              </div>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#56635C]">
                Ce montant est un prix de départ, pas un tarif garanti pour toutes les configurations.
                Les fonctionnalités, les volumes, les éventuels frais de mise en service et la ligne téléphonique
                sont précisés dans le devis avant tout engagement.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg" className="font-bold">
                  <Link to="/demo">
                    Découvrir la démo <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
              <p className="mt-3 text-xs text-[#56635C]">
                Pour obtenir un devis, échangez sur votre besoin avec notre équipe après la démonstration.
              </p>
            </div>
            <div className="space-y-4">
              {quoteCriteria.map(({ icon: Icon, title, description }) => (
                <div key={title} className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/75 text-ink">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#56635C]">{description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-border bg-card px-7 py-5 text-sm text-[#56635C] sm:px-10">
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Devis adapté à votre activité</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Périmètre et coûts clarifiés à l'avance</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Une solution évolutive</span>
          </div>
        </div>
      </div>
    </section>
  );
}
