import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { importVoiceResources } from "@/lib/voice-resources.functions";
export function VoiceResources() {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const upload = useServerFn(importVoiceResources);
  const save = async () => {
    setSaving(true);
    try {
      await upload({ data: JSON.parse(text) });
      toast.success("Données enregistrées pour votre entreprise et disponibles aux outils vocaux.");
      setText("");
    } catch {
      toast.error(
        "Import invalide ou impossible. Vérifiez le format JSON et les champs obligatoires.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <details className="mt-6 rounded-2xl border bg-card p-6">
      <summary className="cursor-pointer text-sm font-semibold">
        Import manuel avancé — sans boutique connectée
      </summary>
      <p className="mt-2 text-sm text-muted-foreground">
        Importez uniquement des données réelles. Stock inconnu : null. Pour une commande, identity
        doit être l'e-mail ou le nom que l'appelant devra confirmer ; seule son empreinte est
        conservée. Aucune donnée bancaire. Cet import n'est pas une synchronisation automatique avec
        votre boutique.
      </p>
      <label htmlFor="voice-resources" className="mt-4 block text-sm">
        Import JSON (500 produits et 500 commandes maximum)
      </label>
      <Textarea
        id="voice-resources"
        className="mt-2 min-h-40"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={500000}
        placeholder={
          '{"products":[{"id":"…","title":"…","price":null,"stock":null}],"orders":[{"reference":"…","identity":"…","status":"…"}]}'
        }
      />
      <Button className="mt-3" disabled={saving || !text.trim()} onClick={() => void save()}>
        {saving ? "Import…" : "Enregistrer les données réelles"}
      </Button>
    </details>
  );
}
