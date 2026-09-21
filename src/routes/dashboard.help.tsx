import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { LifeBuoy, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSupportTicket } from "@/lib/support.functions";

export const Route = createFileRoute("/dashboard/help")({ component: HelpPage });

function HelpPage() {
  const submitTicket = useServerFn(createSupportTicket);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ name: "", subject: "", message: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSending(true);
    try {
      const result = await submitTicket({ data: form });
      if (!result.ok) { toast.error(result.message); return; }
      toast.success("Demande envoyée. Un email de confirmation vous a été envoyé.");
      setForm({ name: "", subject: "", message: "" });
    } catch { toast.error("Envoi impossible. Réessayez."); }
    finally { setSending(false); }
  }

  return <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
    <div className="flex items-center gap-3"><LifeBuoy className="h-6 w-6 text-primary"/><h1 className="text-3xl font-bold">Aide & contact</h1></div>
    <p className="mt-2 text-muted-foreground">Une question ou un problème ? Envoyez-nous un message. Il sera automatiquement créé comme ticket support.</p>
    <form onSubmit={submit} className="mt-8 space-y-5 rounded-3xl border bg-card p-6 shadow-sm">
      <div><label className="mb-2 block text-sm font-medium">Nom</label><Input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Votre nom ou entreprise"/></div>
      <div><label className="mb-2 block text-sm font-medium">Sujet</label><Input required minLength={3} value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} placeholder="Comment pouvons-nous vous aider ?"/></div>
      <div><label className="mb-2 block text-sm font-medium">Message</label><textarea required minLength={10} rows={8} value={form.message} onChange={e=>setForm({...form,message:e.target.value})} className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" placeholder="Décrivez votre demande…"/></div>
      <Button type="submit" disabled={sending}><Send className="mr-2 h-4 w-4"/>{sending ? "Envoi…" : "Envoyer au support"}</Button>
    </form>
  </div>;
}
