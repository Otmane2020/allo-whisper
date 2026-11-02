import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Headphones, PhoneCall, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const criteria = [
  { icon: PhoneCall, title: "Volume d'appels", description: "Une configuration dimensionnée selon votre activité et vos pics d'appels." },
  { icon: Settings2, title: "Services et intégrations", description: "Accueil, renseignements, rendez-vous, suivi de commandes, SAV et outils connectés." },
  { icon: Headphones, title: "Accompagnement", description: "Un projet préparé avec votre équipe : configuration, transferts et mise en service." },
];

export function Pricing() {
  return (
    <section id="tarifs" className="scroll-mt-24 bg-card py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-8 lg:px-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#56635C]">Une offre sur mesure</span>
          <h2 className="mt-4 font-display text-4xl font-extrabold leading-tight tracking-[-0.03em] sm:text-5xl">
            Chaque entreprise mérite un standard à sa mesure.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-[#56635C] sm:text-lg">
            Nous étudions votre volume d'appels, vos besoins et vos intégrations pour vous proposer un devis personnalisé.
            Aucun tarif public standard ni engagement avant validation de votre proposition.
          </p>
        </div>
        <div className="mt-10 overflow-hidden rounded-[32px] border border-border bg-background shadow-sm">
          <div className="grid items-center gap-8 p-7 sm:p-10 lg:grid-cols-[0.9fr_1.1fr] lg:p-12">
            <div>
              <span className="inline-flex rounded-full bg-accent px-4 py-2 text-xs font-bold uppercase tracking-wide text-ink">
                Proposition personnalisée
              </span>
              <h3 className="mt-6 font-display text-3xl font-bold tracking-tight">Parlons de vos besoins.</h3>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#56635C]">
                Décrivez votre entreprise, choisissez votre accueil et précisez votre volume d'appels.
                Nous préparerons une proposition adaptée, sans paiement en ligne lors de la demande.
              </p>
              <Button asChild size="lg" className="mt-7 font-bold">
                <Link to="/onboarding">Demander un devis <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </div>
            <div className="space-y-4">
              {criteria.map(({ icon: Icon, title, description }) => (
                <div key={title} className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/75 text-ink"><Icon className="h-5 w-5" /></span>
                  <div><h3 className="font-semibold">{title}</h3><p className="mt-1 text-sm leading-relaxed text-[#56635C]">{description}</p></div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-border bg-card px-7 py-5 text-sm text-[#56635C] sm:px-10">
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Devis détaillé avant engagement</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Configuration adaptée à votre activité</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Accompagnement humain</span>
          </div>
        </div>
      </div>
    </section>
  );
}
