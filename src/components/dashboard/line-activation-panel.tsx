import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock3, PhoneCall, PhoneForwarded, WalletCards } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  requestLineActivation,
  type LineActivationState,
  type LineNumberMode,
} from "@/lib/telephony.functions";
import { cn } from "@/lib/utils";

const AREAS = [
  { value: "01", label: "01 · Île-de-France" },
  { value: "02", label: "02 · Nord-Ouest" },
  { value: "03", label: "03 · Nord-Est" },
  { value: "04", label: "04 · Sud-Est" },
  { value: "05", label: "05 · Sud-Ouest" },
  { value: "09", label: "09 · Numéro national" },
] as const;

function statusCopy(status: LineActivationState["provisioningStatus"]) {
  if (status === "provisioning") {
    return {
      title: "Votre ligne est en préparation",
      description:
        "Votre demande a été prise en charge. Nous configurons le numéro et le raccordement avant d'ouvrir les tests.",
    };
  }
  if (status === "action_required") {
    return {
      title: "Une action est nécessaire pour terminer le raccordement",
      description:
        "La préparation est en pause car une information ou une validation complémentaire est nécessaire.",
    };
  }
  return {
    title: "Votre demande d'activation a bien été reçue",
    description:
      "Aucun test téléphonique n'est nécessaire pour le moment. La page Téléphonie s'ouvrira automatiquement dès qu'une ligne sera réellement active.",
  };
}

export function LineActivationPanel({
  state,
  loading,
  justPaid,
  onChanged,
}: {
  state: LineActivationState | undefined;
  loading: boolean;
  justPaid: boolean;
  onChanged: () => void | Promise<void>;
}) {
  const submitRequest = useServerFn(requestLineActivation);
  const [numberMode, setNumberMode] = useState<LineNumberMode>("new");
  const [prefix, setPrefix] = useState<(typeof AREAS)[number]["value"]>("01");
  const [existingNumber, setExistingNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <section className="rounded-3xl border bg-card p-7 shadow-sm">
        <p className="text-sm text-muted-foreground">Vérification de votre ligne et de votre forfait…</p>
      </section>
    );
  }

  if (!state?.subscriptionEligible) {
    return (
      <section className="overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="border-b bg-amber-50 p-6 text-amber-950">
          <Badge variant="outline" className="border-amber-300 bg-white/70 text-amber-900">
            Ligne non activée
          </Badge>
          <h2 className="mt-4 font-display text-2xl font-bold">
            Activez votre forfait avant de demander une ligne
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6">
            Tant qu'aucun forfait n'est actif, AlloClient ne commande pas de numéro et ne lance
            aucun raccordement. Vous pouvez continuer à configurer votre agent en mode découverte.
          </p>
        </div>
        <div className="p-6">
          <Button asChild>
            <Link to="/dashboard/abonnement">
              <WalletCards className="mr-2 h-4 w-4" />
              Activer mon forfait
            </Link>
          </Button>
        </div>
      </section>
    );
  }

  if (
    state.provisioningStatus === "requested" ||
    state.provisioningStatus === "provisioning" ||
    state.provisioningStatus === "action_required"
  ) {
    const copy = statusCopy(state.provisioningStatus);
    return (
      <section className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Clock3 className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <Badge variant={state.provisioningStatus === "action_required" ? "destructive" : "secondary"}>
              {state.provisioningStatus === "provisioning"
                ? "En préparation"
                : state.provisioningStatus === "action_required"
                  ? "Action requise"
                  : "Demande reçue"}
            </Badge>
            <h2 className="mt-3 font-display text-2xl font-bold">{copy.title}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              {copy.description}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-secondary/50 p-4">
            <dt className="text-muted-foreground">Choix</dt>
            <dd className="mt-1 font-semibold">
              {state.numberMode === "keep" ? "Je garde mon numéro actuel" : "Nouveau numéro AlloClient"}
            </dd>
          </div>
          <div className="rounded-xl bg-secondary/50 p-4">
            <dt className="text-muted-foreground">Raccordement</dt>
            <dd className="mt-1 font-semibold">
              {state.numberMode === "new"
                ? state.requestedPrefix
                  ? `Préfixe souhaité ${state.requestedPrefix}`
                  : "Nouveau numéro"
                : "Renvoi vers la ligne AlloClient"}
            </dd>
          </div>
          {state.existingNumber ? (
            <div className="rounded-xl bg-secondary/50 p-4 sm:col-span-2">
              <dt className="text-muted-foreground">Numéro actuel à conserver</dt>
              <dd className="mt-1 font-semibold">{state.existingNumber}</dd>
            </div>
          ) : null}
        </dl>

        {state.provisioningStatus === "action_required" ? (
          <Button asChild className="mt-6">
            <Link to="/dashboard/tickets">Contacter le support</Link>
          </Button>
        ) : null}
      </section>
    );
  }

  const submit = async () => {
    setSubmitting(true);
    try {
      const result =
        numberMode === "new"
          ? await submitRequest({
              data: {
                numberMode: "new",
                requestedPrefix: prefix,
                connectionMode: "new_number",
                existingNumber: "",
              },
            })
          : await submitRequest({
              data: {
                numberMode: "keep",
                requestedPrefix: "",
                existingNumber,
                connectionMode: "forward_all",
              },
            });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      await onChanged();
    } catch {
      toast.error("La demande d'activation n'a pas pu être envoyée.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-3xl border bg-card shadow-sm">
      <div className={cn("border-b p-6 sm:p-8", justPaid ? "bg-emerald-50" : "bg-primary/5")}>
        <Badge variant="secondary">{justPaid ? "Paiement confirmé" : "Dernière étape"}</Badge>
        <h2 className="mt-4 font-display text-2xl font-bold sm:text-3xl">
          Activez maintenant votre ligne AlloClient
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Choisissez comment vos clients doivent vous appeler. La demande de ligne n'est lancée
          qu'après activation du forfait ; tant qu'elle n'est pas prête, les boutons de test restent
          volontairement masqués.
        </p>
      </div>

      <div className="space-y-7 p-6 sm:p-8">
        <div>
          <p className="text-sm font-semibold">1. Quel numéro voulez-vous utiliser ?</p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <button
              type="button"
              onClick={() => setNumberMode("new")}
              className={cn(
                "rounded-2xl border p-5 text-left transition",
                numberMode === "new" && "border-primary bg-primary/5 ring-2 ring-primary/10",
              )}
            >
              <PhoneCall className="h-5 w-5 text-primary" />
              <p className="mt-3 font-semibold">Je prends un nouveau numéro</p>
              <p className="mt-1 text-sm text-muted-foreground">
                AlloClient vous attribue un numéro français dédié.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setNumberMode("keep")}
              className={cn(
                "rounded-2xl border p-5 text-left transition",
                numberMode === "keep" && "border-primary bg-primary/5 ring-2 ring-primary/10",
              )}
            >
              <PhoneForwarded className="h-5 w-5 text-primary" />
              <p className="mt-3 font-semibold">Je garde mon numéro actuel</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Vos clients continuent d'appeler le numéro qu'ils connaissent déjà.
              </p>
            </button>
          </div>
        </div>

        {numberMode === "new" ? (
          <div>
            <p className="text-sm font-semibold">2. Choisissez le préfixe souhaité</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Le préfixe est une préférence ; le numéro exact dépend de la disponibilité au moment
              de l'activation.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {AREAS.map((area) => (
                <button
                  key={area.value}
                  type="button"
                  onClick={() => setPrefix(area.value)}
                  className={cn(
                    "rounded-xl border bg-background px-4 py-3 text-left text-sm",
                    prefix === area.value && "border-primary ring-2 ring-primary/15",
                  )}
                >
                  <span className="font-semibold">{area.label}</span>
                  {prefix === area.value ? (
                    <Check className="float-right h-4 w-4 text-primary" />
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="existing-line" className="text-sm font-semibold">
                2. Votre numéro actuel
              </label>
              <Input
                id="existing-line"
                type="tel"
                value={existingNumber}
                onChange={(event) => setExistingNumber(event.target.value)}
                placeholder="01 23 45 67 89"
                className="mt-3 max-w-md"
              />
              <p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">
                Ce numéro reste celui que vos clients connaissent et continuent d'appeler.
              </p>
            </div>

            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-start gap-3">
                <PhoneForwarded className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold">Le raccordement se fait par renvoi d'appel</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    AlloClient prépare d'abord votre ligne dédiée. Dès qu'elle est active, nous vous
                    affichons le numéro de destination. Vous configurez ensuite un renvoi depuis
                    votre standard ou votre opérateur vers ce numéro AlloClient.
                  </p>
                </div>
              </div>
            </div>
          </>
        )}

        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <p className="text-sm font-semibold">Ce qui se passe ensuite</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {numberMode === "keep"
              ? "AlloClient prépare votre ligne dédiée. Une fois active, le numéro à utiliser pour votre renvoi d'appel sera affiché ici. Votre numéro actuel reste public."
              : "AlloClient enregistre votre demande, prépare votre nouveau numéro puis vous indique dès que la ligne est prête."}
          </p>
        </div>

        <Button
          size="lg"
          onClick={() => void submit()}
          disabled={submitting || (numberMode === "keep" && existingNumber.trim().length < 10)}
        >
          {submitting
            ? "Envoi de la demande…"
            : numberMode === "keep"
              ? "Préparer ma ligne AlloClient"
              : "Demander l'activation de ma ligne"}
        </Button>
      </div>
    </section>
  );
}
