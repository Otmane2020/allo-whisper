import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock3, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listSalesAgenda, updateSalesMeetingStatus, createSalesDemoFromAdmin, getSalesProspectForDemo, saveSalesDemoEmail } from "@/lib/sales-agenda.functions";

export const Route = createFileRoute("/superadmin/agenda")({ component: AgendaPage });

const DEMO_TIMES = [
  "10:00", "10:30", "11:00", "11:30", "12:00", "12:30",
  "13:00", "13:30", "14:00", "14:30", "15:00",
];

const parisDateFormatter = new Intl.DateTimeFormat("fr-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const parisTimeFormatter = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const parisLongFormatter = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function parisDateKey(value: Date | string) {
  return parisDateFormatter.format(new Date(value));
}

function getParisWeekDays() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const map = Object.fromEntries(parts.filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
  const y = Number(map["year"]);
  const m = Number(map["month"]);
  const d = Number(map["day"]);
  const localDate = new Date(Date.UTC(y, m - 1, d));
  const weekday = localDate.getUTCDay() || 7;
  localDate.setUTCDate(localDate.getUTCDate() - (weekday - 1));

  return ["Lun", "Mar", "Mer", "Jeu", "Ven"].map((label, index) => {
    const date = new Date(localDate);
    date.setUTCDate(localDate.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    const display = new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      timeZone: "UTC",
    }).format(date);
    return { label, key, display };
  });
}

function AgendaPage() {
  const query = useQuery({ queryKey: ["superadmin-sales-agenda"], queryFn: () => listSalesAgenda() });
  const createMeeting = useServerFn(createSalesDemoFromAdmin);
  const loadProspect = useServerFn(getSalesProspectForDemo);
  const updateEmail = useServerFn(saveSalesDemoEmail);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [correctedEmail, setCorrectedEmail] = useState("");
  const [form, setForm] = useState({
    prospectId: "", name: "", email: "", emailVerified: false, phone: "", activity: "",
    need: "Démonstration Allô Client", parisSlot: "",
  });
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("prospectId");
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return;
    void loadProspect({ data: { id } }).then(p => {
      setForm(prev => ({
        ...prev, prospectId: p.id,
        name: p.contact_name || p.company_name || "",
        email: p.email || "", phone: p.phone || "", activity: p.activity || "",
      }));
      setShowForm(true);
    }).catch(err => setErrorMessage(err instanceof Error ? err.message : "Prospect introuvable"));
  }, []);
  const createDemo = async () => {
    if (!form.parisSlot) { setErrorMessage("Sélectionnez une date et une heure de Paris"); return; }
    setSaving(true); setErrorMessage(""); setSuccessMessage("");
    try {
      const result = await createMeeting({ data: {
        ...form, prospectId: form.prospectId || undefined,
        email: form.email.trim().toLowerCase(),
      } });
      setShowForm(false);
      setForm({ prospectId: "", name: "", email: "", emailVerified: false, phone: "", activity: "", need: "Démonstration Allô Client", parisSlot: "" });
      setSuccessMessage(result.emailSent ? "Démo enregistrée et confirmation envoyée." : result.confirmed ? "Démo confirmée, mais e-mail non envoyé." : "Demande créée : e-mail à compléter pour la confirmer.");
      await query.refetch();
    } catch (err) { setErrorMessage(err instanceof Error ? err.message : "Création impossible"); }
    finally { setSaving(false); }
  };
  const confirmEmail = async (id: string) => {
    setSaving(true); setErrorMessage(""); setSuccessMessage("");
    try {
      const result = await updateEmail({ data: { id, email: correctedEmail.trim().toLowerCase() } });
      setEditingEmailId(null);
      setCorrectedEmail("");
      setSuccessMessage(result.emailSent ? "Adresse corrigée et e-mail envoyé." : "Adresse enregistrée et démo confirmée ; l'envoi d'e-mail a échoué.");
      await query.refetch();
    } catch (err) { setErrorMessage(err instanceof Error ? err.message : "Mise à jour impossible"); }
    finally { setSaving(false); }
  };
  const meetings = query.data?.meetings ?? [];
  const weekDays = getParisWeekDays();
  const activeMeetings = meetings.filter(
    (meeting: any) =>
      (meeting.scheduled_at || meeting.preferred_date) &&
      ["requested", "confirmed"].includes(meeting.status || "requested"),
  );

  const meetingFor = (dayKey: string, time: string) =>
    activeMeetings.find((meeting: any) => {
      const slot = meeting.scheduled_at || meeting.preferred_date;
      return (
        slot &&
        parisDateKey(slot) === dayKey &&
        parisTimeFormatter.format(new Date(slot)) === time
      );
    });

  const change = async (id: string, status: "requested"|"confirmed"|"completed"|"cancelled") => {
    const result = await updateSalesMeetingStatus({ data: { id, status } });
    if (!result.ok) { setErrorMessage(result.message); return; }
    await query.refetch();
  };

  return <div className="space-y-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <CalendarDays className="h-6 w-6"/>Agenda démo AlloClient
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Planning réel des démonstrations proposées par Olivia depuis la landing page et les appels prospects.
        </p>
      </div>
      <div className="rounded-xl border bg-card px-4 py-3 text-sm">
        <p className="flex items-center gap-2 font-semibold"><UserRound className="h-4 w-4"/>Ben · Expert AlloClient</p>
        <p className="mt-1 flex items-center gap-2 text-muted-foreground"><Clock3 className="h-4 w-4"/>Lun–Ven · 10:00–15:30 · créneaux 30 min</p>
      </div>
    </div>


    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={() => { setShowForm(v => !v); setErrorMessage(""); }}>+ Créer une demande de démo</Button>
      <span className="text-xs text-muted-foreground">Un e-mail vérifié confirme le rendez-vous ; sinon demande en attente.</span>
    </div>
    {errorMessage && <p role="alert" className="rounded-lg border border-red-300 p-3 text-sm text-red-700">{errorMessage}</p>}
    {successMessage && <p role="status" className="rounded-lg border p-3 text-sm">{successMessage}</p>}
    {showForm && (
      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">Nouvelle demande de démonstration</h2>
        <p className="mt-1 text-xs text-muted-foreground">Expert Ben · Heure de Paris · Lundi à vendredi, de 10 h à 15 h (dernier départ).</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Nom du contact
            <Input className="mt-1" value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} placeholder="Prénom et nom" /></label>
          <label className="text-sm">E-mail (à vérifier)
            <Input className="mt-1" type="email" value={form.email} onChange={e => setForm(v => ({ ...v, email: e.target.value }))} placeholder="contact@entreprise.fr" /></label>
          <label className="text-sm">Téléphone
            <Input className="mt-1" type="tel" value={form.phone} onChange={e => setForm(v => ({ ...v, phone: e.target.value }))} placeholder="+33..." /></label>
          <label className="text-sm">Activité
            <Input className="mt-1" value={form.activity} onChange={e => setForm(v => ({ ...v, activity: e.target.value }))} placeholder="Entreprise / métier" /></label>
          <label className="text-sm">Date et heure (Europe/Paris)
            <Input className="mt-1" type="datetime-local" step={1800} value={form.parisSlot} onChange={e => setForm(v => ({ ...v, parisSlot: e.target.value }))} /></label>
          <label className="text-sm">Besoin
            <Input className="mt-1" value={form.need} onChange={e => setForm(v => ({ ...v, need: e.target.value }))} /></label>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.emailVerified} onChange={e => setForm(v => ({ ...v, emailVerified: e.target.checked }))} disabled={!form.email.trim()} />
          Adresse e-mail relue et confirmée par le prospect (sinon demande en attente)
        </label>
        <div className="mt-4 flex gap-2">
          <Button disabled={saving || !form.name.trim() || !form.parisSlot || (!form.phone.trim() && !form.email.trim())} onClick={() => void createDemo()}>{saving ? "Enregistrement…" : "Enregistrer la demande"}</Button>
          <Button variant="outline" onClick={() => setShowForm(false)}>Fermer</Button>
        </div>
      </section>
    )}

    <section className="overflow-hidden rounded-2xl border bg-card">
      <div className="border-b px-5 py-4">
        <h2 className="font-semibold">Planning de la semaine · heure de Paris</h2>
        <p className="mt-1 text-xs text-muted-foreground">Dernier démarrage à 15:00 pour une démo se terminant à 15:30.</p>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[820px]">
          <div className="grid grid-cols-[90px_repeat(5,minmax(140px,1fr))] border-b bg-muted/30">
            <div className="p-3 text-xs font-semibold text-muted-foreground">Heure</div>
            {weekDays.map((day) => (
              <div key={day.key} className="border-l p-3 text-center">
                <p className="font-semibold">{day.label}</p>
                <p className="text-xs text-muted-foreground">{day.display}</p>
              </div>
            ))}
          </div>
          {DEMO_TIMES.map((time) => (
            <div key={time} className="grid grid-cols-[90px_repeat(5,minmax(140px,1fr))] border-b last:border-b-0">
              <div className="p-3 text-sm font-medium">{time}</div>
              {weekDays.map((day) => {
                const meeting: any = meetingFor(day.key, time);
                return (
                  <div key={day.key} className="min-h-20 border-l p-2">
                    {meeting ? (
                      <div className="h-full rounded-xl border border-primary/25 bg-primary/5 p-2.5">
                        <p className="truncate text-sm font-semibold">{meeting.name || "Démo"}</p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">{meeting.activity || "Prospect AlloClient"}</p>
                        <span className="mt-2 inline-flex rounded-full border px-2 py-0.5 text-[10px]">
                          {meeting.status || "confirmed"}
                        </span>
                      </div>
                    ) : (
                      <div className="grid h-full min-h-14 place-items-center rounded-xl border border-dashed text-xs text-muted-foreground">
                        Disponible
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>

    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Rendez-vous et demandes</h2>
        <p className="text-sm text-muted-foreground">Historique complet et actions de suivi commercial.</p>
      </div>
      <div className="grid gap-4">
        {meetings.length === 0 && <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Aucun rendez-vous pour le moment.</div>}
        {meetings.map((m:any) => <article key={m.id} className="rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">{m.name || "Prospect"}{m.activity ? ` · ${m.activity}` : ""}</h3>
              <p className="text-sm text-muted-foreground">{[m.email, m.phone].filter(Boolean).join(" · ")}</p>
            </div>
            <span className="rounded-full border px-3 py-1 text-xs">{m.status || "requested"}</span>
          </div>
          <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <p><b>Expert :</b> Ben</p>
            <p><b>Source :</b> {m.source === "superadmin" ? "Création manuelle" : m.source === "cold_prospecting" || m.source === "cold_call" ? "Prospection Olivia" : "Landing page"}</p>
            <p className="sm:col-span-2"><b>Démo :</b> {(m.scheduled_at || m.preferred_date) ? parisLongFormatter.format(new Date(m.scheduled_at || m.preferred_date)) : "À planifier"}</p>
            {m.need && <p className="sm:col-span-2"><b>Besoin :</b> {m.need}</p>}
            {m.note && <p className="sm:col-span-2"><b>Note :</b> {m.note}</p>}
          </div>
          {editingEmailId === m.id && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Input type="email" aria-label="Adresse e-mail vérifiée" value={correctedEmail} onChange={e => setCorrectedEmail(e.target.value)}
                placeholder="E-mail vérifié, épelé au téléphone" className="max-w-sm" />
              <Button size="sm" disabled={saving || !correctedEmail.includes("@") || !correctedEmail.includes(".")}
                onClick={() => void confirmEmail(m.id)}>Enregistrer et confirmer</Button>
              <Button size="sm" variant="outline" onClick={() => setEditingEmailId(null)}>Annuler</Button>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={m.status === "completed" || m.status === "cancelled"} onClick={() => { setEditingEmailId(m.id); setCorrectedEmail(m.email || ""); }}>Corriger l'e-mail</Button>
            <Button size="sm" disabled={!m.email || m.status === "confirmed" || m.status === "completed" || m.status === "cancelled"} onClick={() => void change(m.id,"confirmed")}>Confirmer</Button>
            <Button size="sm" variant="outline" onClick={() => void change(m.id,"completed")}>Terminé</Button>
            <Button size="sm" variant="ghost" onClick={() => void change(m.id,"cancelled")}>Annuler</Button>
          </div>
        </article>)}
      </div>
    </section>
  </div>;
}
