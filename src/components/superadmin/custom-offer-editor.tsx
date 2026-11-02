import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, ClipboardCopy, CreditCard, Loader2, Send, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  createCustomQuoteCheckout, cancelCustomQuoteOffer, type CustomOffer,
} from "@/lib/custom-quote.functions";

const money = (cents: number) => (cents / 100).toLocaleString("fr-FR", {
  style: "currency", currency: "EUR",
});
const periods: Record<string,string> = { month: "/mois", year: "/an", one_time: "en une fois" };
type Props = {
  module: "standard" | "prospection";
  userId: string; companyName: string; status: string;
  offer?: CustomOffer; refresh: () => Promise<unknown>;
};

export function CustomOfferEditor({ module, userId, companyName, status, offer, refresh }: Props) {
  const create = useServerFn(createCustomQuoteCheckout);
  const cancel = useServerFn(cancelCustomQuoteOffer);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "Offre AlloClient personnalisée — " + companyName,
    description: module === "standard"
      ? "Accueil téléphonique, configuration du conseiller et accompagnement."
      : "Prospection téléphonique, qualification et gestion de campagnes.",
    amount: "", setupFee: "0", billingMode: "month", includedMinutes: "0", unlimitedOutgoing: false,
  });

  if (offer?.status === "paid") return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
      <Check className="h-4 w-4" />
      <strong>Checkout réglé :</strong> {money(offer.amount_cents)}
      {periods[offer.billing_mode] ? " " + periods[offer.billing_mode] : ""}
      {offer.paid_at && <span>· {new Date(offer.paid_at).toLocaleString("fr-FR")}</span>}
    </div>
  );

  if (offer?.status === "sent") return (
    <div className="mt-4 rounded-xl border bg-primary/5 p-4">
      <p className="text-sm font-semibold">Proposition Stripe envoyée</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {offer.title} · {money(offer.amount_cents)} {periods[offer.billing_mode]}
        {offer.setup_fee_cents > 0 ? " + " + money(offer.setup_fee_cents) + " de mise en service" : ""}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        {offer.notified_at ? "Email d'offre envoyé au client." : "Email non confirmé : partagez le lien manuellement."}
        {" "}L'accès complet reste verrouillé tant que Stripe n'a pas confirmé le paiement.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {offer.checkout_url && <Button variant="outline" size="sm" onClick={() =>
          void navigator.clipboard.writeText(offer.checkout_url!).then(() => toast.success("Lien Stripe copié")).catch(() => toast.error("Copie impossible"))
        }><ClipboardCopy className="mr-2 h-4 w-4" /> Copier le lien</Button>}
        {offer.checkout_url && <Button asChild variant="outline" size="sm"><a href={offer.checkout_url} target="_blank" rel="noreferrer"><CreditCard className="mr-2 h-4 w-4" /> Vérifier l'offre</a></Button>}
        <Button size="sm" variant="destructive" disabled={saving} onClick={async () => {
          if (!window.confirm("Annuler ce Checkout Stripe ? Le lien ne sera plus utilisable.")) return;
          setSaving(true);
          try {
            const result = await cancel({ data: { offerId: offer.id } });
            if (result.ok) { toast.success(result.message); await refresh(); }
            else toast.error(result.message);
          } catch { toast.error("Annulation impossible."); }
          finally { setSaving(false); }
        }}><XCircle className="mr-2 h-4 w-4" /> Annuler l'offre</Button>
      </div>
    </div>
  );

  if (status !== "approved") return (
    <p className="mt-3 text-xs text-muted-foreground">
      {status === "accepted" ? "Dossier déjà accepté." :
        status === "quoted" ? "Offre envoyée. Le client doit terminer le Checkout." :
        "Passez ce dossier au statut « Approuvé » pour établir une offre Stripe personnalisée."}
    </p>
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const euros = Number(form.amount.replace(",", "."));
    const setup = Number(form.setupFee.replace(",", "."));
    const cents = Math.round(euros * 100);
    const setupCents = Math.round(setup * 100);
    if (!Number.isFinite(euros) || !Number.isFinite(setup) || cents < 50 || setupCents < 0) {
      toast.error("Indiquez un montant valide (minimum 0,50 €).");
      return;
    }
    setSaving(true);
    try {
      const result = await create({ data: {
        userId, module, title: form.title, description: form.description,
        amountCents: cents, setupFeeCents: setupCents,
        billingMode: form.billingMode as "month" | "year" | "one_time",
        includedMinutes: Number(form.includedMinutes),
        unlimitedOutgoing: form.unlimitedOutgoing,
      } });
      if (result.ok) {
        toast.success(result.message);
        await refresh();
      } else toast.error(result.message);
    } catch {
      toast.error("Création impossible. Vérifiez les montants et la connexion Stripe.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="mt-4 space-y-3 rounded-2xl border bg-secondary/30 p-4" onSubmit={(e) => void submit(e)}>
      <div className="flex items-center gap-2 text-sm font-bold"><CreditCard className="h-4 w-4 text-primary" /> Offre personnalisée Stripe</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium">Nom de l'offre
          <Input className="mt-1 bg-background" required minLength={4} maxLength={140} value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })} />
        </label>
        <label className="text-xs font-medium">Fréquence
          <select className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm"
            value={form.billingMode} onChange={e => setForm({ ...form, billingMode: e.target.value, setupFee: e.target.value === "one_time" ? "0" : form.setupFee })}>
            <option value="month">Abonnement mensuel</option>
            <option value="year">Abonnement annuel</option>
            <option value="one_time">Paiement unique</option>
          </select>
        </label>
        <label className="text-xs font-medium">Montant EUR ({form.billingMode === "one_time" ? "unique" : "par période"})
          <Input className="mt-1 bg-background" type="number" min="0.50" max="100000" step="0.01" required placeholder="Ex. 149.00"
            value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
        </label>
        {form.billingMode !== "one_time" && <label className="text-xs font-medium">Frais de mise en service EUR (une fois)
          <Input className="mt-1 bg-background" type="number" min="0" max="100000" step="0.01"
            value={form.setupFee} onChange={e => setForm({ ...form, setupFee: e.target.value })} />
        </label>}
        <label className="text-xs font-medium">Minutes sortantes incluses
          <Input className="mt-1 bg-background" type="number" min="0" max="100000" step="1"
            value={form.includedMinutes} onChange={e => setForm({ ...form, includedMinutes: e.target.value })} />
        </label>
        {module === "standard" && <label className="flex items-center gap-2 self-end pb-3 text-xs font-medium">
          <input type="checkbox" checked={form.unlimitedOutgoing} onChange={e => setForm({ ...form, unlimitedOutgoing: e.target.checked })} />
          Appels sortants illimités
        </label>}
      </div>
      <label className="block text-xs font-medium">Prestations incluses et conditions
        <Textarea className="mt-1 bg-background" minLength={5} maxLength={2000} required rows={3} value={form.description}
          onChange={e => setForm({ ...form, description: e.target.value })} />
      </label>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Le montant doit correspondre aux conditions convenues, avec les taxes applicables configurées dans Stripe.
        Le Checkout ne sera envoyé qu'au client de ce dossier. L'accès est activé après paiement confirmé.
      </p>
      <Button type="submit" disabled={saving}>
        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
        {saving ? "Création Stripe…" : "Créer et envoyer le Checkout"}
      </Button>
    </form>
  );
}
