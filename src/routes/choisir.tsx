import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Headphones, PhoneOutgoing, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/logo-mark";

export const Route = createFileRoute("/choisir")({
  head: () => ({
    meta: [
      { title: "Choisir mon agent IA | AlloClient" },
      { name: "description", content: "Choisissez entre le Standard téléphonique IA AlloClient et l'espace Prospection commerciale IA." },
    ],
  }),
  component: ChoicePage,
});

function ChoicePage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Link to="/" className="inline-flex items-center gap-3"><LogoMark className="h-10 w-10" /><span className="font-display text-xl font-bold">AlloClient</span></Link>
        <div className="mx-auto max-w-3xl py-14 text-center sm:py-20">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/70"><Sparkles className="h-4 w-4" /> Deux produits, un seul compte</div>
          <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">Que voulez-vous automatiser ?</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-white/55">Le Standard et la Prospection restent séparés : onboarding, données téléphoniques et facturation indépendants.</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-[30px] bg-white p-6 text-slate-950 sm:p-8">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100"><Headphones className="h-6 w-6" /></div>
            <p className="mt-6 text-xs font-bold uppercase tracking-[.16em] text-slate-400">Standard téléphonique</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold">Répondre aux appels entrants</h2>
            <p className="mt-4 leading-relaxed text-slate-600">Accueil, qualification, SAV, transfert humain, commandes et disponibilité 24/7 selon vos règles.</p>
            <ul className="mt-6 space-y-2 text-sm text-slate-600"><li>✓ Numéro ou redirection de votre ligne actuelle</li><li>✓ Assistant de réception IA</li><li>✓ Historique d'appels et intégrations boutique</li></ul>
            <Button asChild className="mt-8 w-full"><Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>Créer mon Standard <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </section>
          <section className="rounded-[30px] border border-emerald-300/30 bg-emerald-300 p-6 text-slate-950 shadow-[0_0_80px_rgba(110,231,183,.12)] sm:p-8">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-950 text-white"><PhoneOutgoing className="h-6 w-6" /></div>
            <p className="mt-6 text-xs font-bold uppercase tracking-[.16em] text-slate-700">Prospection commerciale</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold">Appeler et qualifier vos prospects</h2>
            <p className="mt-4 leading-relaxed text-slate-700">Importez vos listes, lancez des campagnes IA, gérez les objections, qualifiez les leads et suivez chaque appel.</p>
            <ul className="mt-6 space-y-2 text-sm text-slate-700"><li>✓ Import CSV et pipeline prospects</li><li>✓ Campagnes sortantes et scripts IA</li><li>✓ Numéro/raccordement téléphonique et facturation dédiée</li></ul>
            <Button asChild className="mt-8 w-full bg-slate-950 text-white hover:bg-slate-800"><Link to="/auth" search={{ mode: "signup", next: "/prospection" }}>Créer mon espace Prospection <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </section>
        </div>
        <p className="py-10 text-center text-sm text-white/40">Vous pourrez utiliser les deux produits avec le même compte sans mélanger leurs configurations.</p>
      </div>
    </main>
  );
}
