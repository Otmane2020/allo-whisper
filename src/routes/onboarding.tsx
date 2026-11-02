import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Building2, Check, ClipboardList,
  Globe, Headphones, Loader2, Send, ShieldCheck, Store, WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LogoMark } from "@/components/logo-mark";
import { useAuth } from "@/hooks/use-auth";
import { useAgentConfig } from "@/hooks/use-agent-config";
import { createDefaultAgentConfig, intentTemplates } from "@/lib/demo-data";
import {
  type SiteProfile, analyzeWebsite, cleanCompanyName, professionalGreeting,
  getOnboardingProgress, saveOnboardingProgress,
} from "@/lib/onboarding.functions";
import { submitOnboardingQuote, getMyOnboardingQuote } from "@/lib/quote.functions";

export const Route = createFileRoute("/onboarding")({
  validateSearch: (search: Record<string, unknown>): { session_id?: string } => ({
    ...(typeof search["session_id"] === "string" ? { session_id: search["session_id"] } : {}),
  }),
  head: () => ({
    meta: [{ title: "Demander un devis — AlloClient" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: OnboardingPage,
});

type Step = "boutique" | "analyse" | "lea" | "devis" | "envoye";
const steps: Array<{ title: string; Icon: LucideIcon }> = [
  { title: "Votre entreprise", Icon: Store },
  { title: "Votre accueil", Icon: Headphones },
  { title: "Votre devis", Icon: ClipboardList },
];

function normalizeProfile(profile: SiteProfile): SiteProfile {
  let host = "";
  try { host = new URL(profile.url).hostname; } catch { /* Site facultatif. */ }
  const companyName = cleanCompanyName(profile.companyName, host);
  const oldGreeting = profile.greeting?.trim() ?? "";
  const outdated = !oldGreeting || /assistante virtuelle|assistant virtuel|(?:vous êtes bien chez).+comment puis-je/i.test(oldGreeting);
  return {
    ...profile,
    companyName,
    greeting: !profile.customGreeting && outdated
      ? professionalGreeting(companyName, profile.agentName, profile.sector)
      : oldGreeting,
  };
}

function StepCard({ icon: Icon, eyebrow, title, description, children }: {
  icon: LucideIcon; eyebrow: string; title: string; description: string; children: ReactNode;
}) {
  return (
    <section className="mx-auto mt-7 max-w-3xl rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
      <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-6 w-6" /></div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-primary">{eyebrow}</p>
      <h1 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
      {children}
    </section>
  );
}

function OnboardingPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !session) void navigate({ to: "/auth", search: { next: "/onboarding" }, replace: true });
  }, [session, loading, navigate]);
  if (loading || !session) return <div className="grid min-h-screen place-items-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  return <OnboardingForm userEmail={session.user.email ?? ""} />;
}

function OnboardingForm({ userEmail }: { userEmail: string }) {
  const navigate = useNavigate();
  const { replace, loaded: agentLoaded } = useAgentConfig();
  const analyze = useServerFn(analyzeWebsite);
  const loadProgress = useServerFn(getOnboardingProgress);
  const persist = useServerFn(saveOnboardingProgress);
  const submit = useServerFn(submitOnboardingQuote);
  const loadQuote = useServerFn(getMyOnboardingQuote);
  const [step, setStep] = useState<Step>("boutique");
  const [restoring, setRestoring] = useState(true);
  const [busy, setBusy] = useState(false);
  const [lockedQuote, setLockedQuote] = useState(false);
  const [url, setUrl] = useState("");
  const [noSite, setNoSite] = useState(false);
  const [company, setCompany] = useState("");
  const [activity, setActivity] = useState("");
  const [profile, setProfile] = useState<SiteProfile | null>(null);
  const [quote, setQuote] = useState({
    contactName: "", contactEmail: userEmail, contactPhone: "",
    callVolume: "inconnu", linePreference: "a-definir",
    needs: "Accueil des appels et renseignements clients", comments: "",
  });

  useEffect(() => {
    let active = true;
    void Promise.all([loadProgress({}), loadQuote({})])
      .then(([progress, quoteState]) => {
        if (!active) return;
        setUrl(progress.siteUrl ?? "");
        if (progress.siteProfile) setProfile(normalizeProfile(progress.siteProfile));
        if (quoteState.ok && quoteState.quote) {
          const q = quoteState.quote;
          setLockedQuote(["quoted", "accepted"].includes(q.status));
          setQuote({
            contactName: q.contact_name ?? "",
            contactEmail: q.contact_email ?? userEmail,
            contactPhone: q.contact_phone ?? "",
            callVolume: q.call_volume ?? "inconnu",
            linePreference: q.line_preference ?? "a-definir",
            needs: q.needs ?? "",
            comments: q.comments ?? "",
          });
        }
        const saved = progress.stage;
        if (saved === "ligne") {
          void navigate({ to: "/dashboard/telephone", search: { activation: "1" }, replace: true });
          return;
        }
        if (saved === "completed") {
          void navigate({ to: "/dashboard", replace: true });
          return;
        }
        if (saved === "devis_envoye" || quoteState.quote) setStep("envoye");
        else if (saved === "devis" || saved === "forfait" || saved === "paiement") setStep("devis");
        else if (saved === "lea" && progress.siteProfile) setStep("lea");
        else setStep("boutique");
      })
      .catch(() => toast.error("Impossible de restaurer la demande. Vous pouvez réessayer."))
      .finally(() => { if (active) setRestoring(false); });
    return () => { active = false; };
  }, [loadProgress, loadQuote, navigate, userEmail]);

  async function record(stage: "boutique" | "lea" | "devis", nextProfile?: SiteProfile) {
    const result = await persist({ data: {
      stage, siteUrl: nextProfile?.url || url || null,
      ...(nextProfile ? { siteProfile: nextProfile } : {}),
    } });
    if (!result.ok) throw new Error(result.message);
  }

  async function continueFromWebsite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      if (noSite) {
        if (company.trim().length < 2) { toast.error("Renseignez le nom de l'entreprise."); return; }
        const manual: SiteProfile = {
          url: "", companyName: company.trim(), agentName: "Nathalie", sector: activity || "Commerce",
          tagline: activity, greeting: professionalGreeting(company, "Nathalie", activity),
          returnPolicy: "", phone: "", email: userEmail, capabilities: [
            "Répondre aux demandes clients", "Prendre des messages", "Orienter les appels",
          ], intents: [], knowledge: activity
            ? [{ question: "Quelle est votre activité ?", answer: activity }] : [],
        };
        await record("lea", manual);
        setProfile(manual);
      } else {
        if (!url.trim()) { toast.error("Renseignez l'adresse de votre site."); return; }
        setStep("analyse");
        const result = await analyze({ data: { url: url.trim() } });
        if (!result.ok || !result.profile) throw new Error(result.message || "Analyse indisponible.");
        const draft = normalizeProfile({
          ...result.profile, agentName: "Nathalie",
          greeting: professionalGreeting(result.profile.companyName, "Nathalie", result.profile.sector),
        });
        await record("lea", draft);
        setProfile(draft);
      }
      setStep("lea");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de poursuivre.");
      setStep("boutique");
    } finally { setBusy(false); }
  }

  async function continueToQuote() {
    if (!profile || busy) return;
    if (!profile.agentName.trim()) { toast.error("Indiquez le prénom du conseiller."); return; }
    setBusy(true);
    try {
      const next = normalizeProfile(profile);
      await record("devis", next);
      setProfile(next);
      setStep("devis");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible.");
    } finally { setBusy(false); }
  }

  async function sendQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || busy) return;
    setBusy(true);
    try {
      // La configuration est enregistrée sans provisionner de ligne ni lancer Stripe.
      // Le conseiller peut ensuite finaliser la mise en service après le devis.
      if (!agentLoaded) throw new Error("Chargement du conseiller en cours. Réessayez.");
      const base = createDefaultAgentConfig();
      await replace({
        ...base,
        agentName: profile.agentName, companyName: profile.companyName,
        greeting: profile.greeting,
        ...(profile.faviconUrl ? { brandFaviconUrl: profile.faviconUrl } : {}),
        returnPolicy: profile.returnPolicy,
        knowledge: profile.knowledge.map((item, index) => ({ id: "onb-" + index, ...item })),
        intents: profile.intents.length
          ? profile.intents.map((item, index) => ({
              id: "onb-" + index, kind: "personnalise" as const, enabled: true, ...item,
            }))
          : intentTemplates.map((item) => ({ ...item, keywords: [...item.keywords] })),
      });
      const result = await submit({ data: {
        companyName: profile.companyName,
        website: profile.url,
        agentName: profile.agentName,
        contactEmail: quote.contactEmail,
        contactPhone: quote.contactPhone,
        contactName: quote.contactName,
        callVolume: quote.callVolume as "moins-de-20" | "20-100" | "100-500" | "plus-de-500" | "inconnu",
        linePreference: quote.linePreference as "existant" | "nouveau" | "a-definir",
        needs: quote.needs,
        comments: quote.comments,
      } });
      if (!result.ok) throw new Error(result.message);
      toast.success(result.message);
      setStep("envoye");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "La demande n'a pas pu être envoyée.");
    } finally { setBusy(false); }
  }

  const current = step === "boutique" || step === "analyse" ? 0 : step === "lea" ? 1 : 2;
  if (restoring) return <div className="grid min-h-screen place-items-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold"><LogoMark className="h-9 w-9" /> AlloClient</Link>
          <span className="text-xs text-muted-foreground">Étude personnalisée · Sans paiement</span>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-6 pb-14 sm:px-6 sm:py-10">
        <nav className="grid grid-cols-3 gap-3" aria-label="Étapes de mise en place">
          {steps.map(({ title, Icon }, index) => (
            <div key={title}>
              <div className={"h-1 rounded-full " + (index <= current ? "bg-primary" : "bg-border")} />
              <div className={"mt-3 flex items-center gap-2 text-xs " + (index === current ? "font-bold" : "text-muted-foreground")}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border bg-card"><Icon className="h-4 w-4" /></span>
                <span>{title}</span>
              </div>
            </div>
          ))}
        </nav>

        {step === "boutique" && (
          <StepCard icon={Building2} eyebrow="Étape 1 sur 3" title="Parlons de votre entreprise"
            description="Décrivez votre activité. Si vous possédez un site, nous pouvons récupérer ses informations publiques pour préparer votre accueil téléphonique.">
            <form className="mt-7 space-y-5" onSubmit={(event) => void continueFromWebsite(event)}>
              {!noSite ? (
                <label className="block text-sm font-semibold">Site de votre entreprise (facultatif)
                  <div className="mt-2 flex items-center gap-2 rounded-xl border bg-background px-3">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <Input className="border-0 shadow-none focus-visible:ring-0" value={url}
                      onChange={(e) => setUrl(e.target.value)} placeholder="www.maboutique.fr" />
                  </div>
                </label>
              ) : (
                <>
                  <label className="block text-sm font-semibold">Nom de votre entreprise
                    <Input className="mt-2" required minLength={2} maxLength={150} value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Ex. Grossiste de Meubles en France" />
                  </label>
                  <label className="block text-sm font-semibold">Votre activité
                    <Textarea className="mt-2" rows={3} value={activity} onChange={(e) => setActivity(e.target.value)} placeholder="Commerce, service, secteur…" />
                  </label>
                </>
              )}
              <button type="button" className="text-sm text-primary underline-offset-2 hover:underline"
                onClick={() => setNoSite((value) => !value)}>
                {noSite ? "J'ai un site à analyser" : "Je préfère renseigner mon entreprise manuellement"}
              </button>
              <Button className="w-full" size="lg" disabled={busy}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowRight className="mr-2 h-4 w-4" />}
                Préparer mon accueil
              </Button>
            </form>
            <p className="mt-4 text-xs text-muted-foreground">Nous ne modifions pas votre site. Aucune carte bancaire demandée.</p>
          </StepCard>
        )}

        {step === "analyse" && <div className="mx-auto mt-9 max-w-xl rounded-3xl border bg-card p-10 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="mt-4 font-semibold">Analyse de votre site et préparation de votre accueil…</p>
        </div>}

        {step === "lea" && profile && (
          <StepCard icon={WandSparkles} eyebrow="Étape 2 sur 3" title="Personnalisez votre accueil"
            description="Choisissez le prénom de votre conseiller et relisez le message qui sera utilisé au téléphone.">
            <div className="mt-6 rounded-2xl border bg-secondary/30 p-5">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary"><Headphones className="h-5 w-5" /></div>
                <div><p className="font-bold">{profile.companyName}</p><p className="text-xs text-muted-foreground">Votre service client téléphonique</p></div>
                <BadgeCheck className="ml-auto h-5 w-5 text-primary" />
              </div>
              <label className="mt-6 block text-sm font-medium">Prénom du conseiller
                <Input className="mt-2" maxLength={100} value={profile.agentName}
                  onChange={(e) => {
                    const agentName = e.target.value;
                    setProfile({ ...profile, agentName,
                      greeting: profile.customGreeting ? profile.greeting
                        : professionalGreeting(profile.companyName, agentName, profile.sector) });
                  }} />
              </label>
              <label className="mt-5 block text-sm font-medium">Message d'accueil téléphonique
                <Textarea className="mt-2" rows={4} maxLength={500} value={profile.greeting}
                  onChange={(e) => setProfile({ ...profile, greeting: e.target.value, customGreeting: true })} />
              </label>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                L'accueil doit informer clairement l'appelant lorsqu'il échange avec un système d'IA,
                conformément aux règles de transparence applicables.
              </p>
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-3">
              {["Accueil des appels", "Questions fréquentes", "Transfert à l'équipe"].map((value) =>
                <div key={value} className="flex items-center gap-2 rounded-xl border p-3 text-xs"><Check className="h-4 w-4 text-primary" /> {value}</div>)}
            </div>
            <div className="mt-7 flex justify-between gap-3">
              <Button variant="outline" onClick={() => setStep("boutique")}><ArrowLeft className="mr-2 h-4 w-4" /> Retour</Button>
              <Button disabled={busy} onClick={() => void continueToQuote()}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Continuer <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </StepCard>
        )}

        {step === "devis" && profile && (
          <StepCard icon={ClipboardList} eyebrow="Étape 3 sur 3" title="Recevez une proposition sur mesure"
            description="Nous étudions votre volume d'appels, les intégrations et la configuration souhaitée. Aucun tarif standard, aucun paiement avant l'établissement d'un devis.">
            <form onSubmit={(event) => void sendQuote(event)} className="mt-6 space-y-5">
              <div className="rounded-2xl border bg-secondary/30 p-4 text-sm">
                <p className="font-semibold">{profile.companyName} · {profile.agentName}</p>
                <p className="mt-1 text-xs text-muted-foreground">Configuration préparée. Vous pourrez la compléter après validation du devis.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">Nom du contact
                  <Input className="mt-2" maxLength={120} value={quote.contactName} onChange={(e) => setQuote({ ...quote, contactName: e.target.value })} placeholder="Votre nom" />
                </label>
                <label className="block text-sm font-medium">Téléphone de contact
                  <Input className="mt-2" required minLength={8} maxLength={40} type="tel" value={quote.contactPhone} onChange={(e) => setQuote({ ...quote, contactPhone: e.target.value })} placeholder="06 00 00 00 00" />
                </label>
              </div>
              <label className="block text-sm font-medium">Adresse email
                <Input className="mt-2" type="email" required maxLength={200} value={quote.contactEmail} onChange={(e) => setQuote({ ...quote, contactEmail: e.target.value })} />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">Nombre d'appels estimé par mois
                  <select className="mt-2 h-11 w-full rounded-xl border bg-background px-3 text-sm" value={quote.callVolume}
                    onChange={(e) => setQuote({ ...quote, callVolume: e.target.value })}>
                    <option value="inconnu">Je ne sais pas encore</option>
                    <option value="moins-de-20">Moins de 20</option>
                    <option value="20-100">20 à 100</option>
                    <option value="100-500">100 à 500</option>
                    <option value="plus-de-500">Plus de 500</option>
                  </select>
                </label>
                <label className="block text-sm font-medium">Numéro de téléphone
                  <select className="mt-2 h-11 w-full rounded-xl border bg-background px-3 text-sm"
                    value={quote.linePreference} onChange={(e) => setQuote({ ...quote, linePreference: e.target.value })}>
                    <option value="a-definir">À définir ensemble</option>
                    <option value="existant">Conserver mon numéro</option>
                    <option value="nouveau">Créer un nouveau numéro</option>
                  </select>
                </label>
              </div>
              <label className="block text-sm font-medium">Quels services souhaitez-vous automatiser ?
                <Textarea className="mt-2" rows={3} required minLength={4} maxLength={1500}
                  value={quote.needs} onChange={(e) => setQuote({ ...quote, needs: e.target.value })}
                  placeholder="Accueil, rendez-vous, SAV, suivi de commande, transferts…" />
              </label>
              <label className="block text-sm font-medium">Informations complémentaires (facultatif)
                <Textarea className="mt-2" rows={3} maxLength={2500} value={quote.comments}
                  onChange={(e) => setQuote({ ...quote, comments: e.target.value })}
                  placeholder="Horaires, intégrations, langues, particularités…" />
              </label>
              <div className="rounded-xl bg-primary/5 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck className="mr-2 inline h-4 w-4 align-middle text-primary" />
                Demande sans engagement. Une proposition personnalisée sera établie avant toute mise en service facturée.
              </div>
              <div className="flex items-center justify-between gap-3">
                <Button type="button" variant="outline" onClick={() => setStep("lea")}><ArrowLeft className="mr-2 h-4 w-4" /> Retour</Button>
                <Button size="lg" disabled={busy || !agentLoaded}>
                  {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  Demander mon devis
                </Button>
              </div>
            </form>
          </StepCard>
        )}

        {step === "envoye" && (
          <div className="mx-auto mt-8 max-w-2xl rounded-3xl border bg-card p-8 text-center shadow-sm sm:p-12">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary"><Check className="h-8 w-8" /></div>
            <h1 className="mt-6 font-display text-3xl font-bold">Votre demande de devis est reçue</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Notre équipe va étudier votre configuration et vous contacter avec une proposition adaptée. Aucun paiement n'a été effectué.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {!lockedQuote && <Button onClick={() => setStep("devis")} variant="outline"><ClipboardList className="mr-2 h-4 w-4" /> Modifier ma demande</Button>}
              <Button asChild><Link to="/dashboard"><ArrowRight className="mr-2 h-4 w-4" /> Mon espace</Link></Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
