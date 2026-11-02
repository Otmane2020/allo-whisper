import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import {
  Archive, ArchiveRestore, ArrowLeft, Check, ChevronRight, Circle,
  Inbox, LoaderCircle, Mail, MailOpen, PenLine, RefreshCw,
  Reply, Search, Send, X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  listAdminEmails, sendAdminEmail, updateAdminEmail, syncResendReceivedEmails, type AdminEmail,
} from "@/lib/admin-emails.functions";

export const Route = createFileRoute("/superadmin/emails")({
  head: () => ({ meta: [{ title: "Messagerie — AlloClient Superadmin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: AdminEmailsPage,
});

type Folder = "inbox" | "unread" | "sent" | "archived";
type Draft = { to: string; subject: string; body: string; replyToEmailId?: string; requestId: string };

function formatDate(iso: string, short = false) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", short
    ? { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }
    : { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function cleanAddress(value: string) {
  const match = value.match(/<([^<>]+@[^<>]+)>/);
  return (match ? match[1] : value).trim();
}

function displayName(value: string) {
  return value.replace(/<[^<>]+>/g, "").replace(/^"|"$/g, "").trim() || cleanAddress(value);
}

const folders: { id: Folder; title: string; Icon: typeof Inbox }[] = [
  { id: "inbox", title: "Boîte de réception", Icon: Inbox },
  { id: "unread", title: "Non lus", Icon: Mail },
  { id: "sent", title: "Envoyés", Icon: Send },
  { id: "archived", title: "Archives", Icon: Archive },
];

function AdminEmailsPage() {
  const load = useServerFn(listAdminEmails);
  const change = useServerFn(updateAdminEmail);
  const send = useServerFn(sendAdminEmail);
  const sync = useServerFn(syncResendReceivedEmails);
  const [syncing, setSyncing] = useState(false);
  const mailbox = useQuery({
    queryKey: ["superadmin-emails"],
    queryFn: () => load({}),
    retry: 1,
    refetchInterval: 20000,
  });

  const [folder, setFolder] = useState<Folder>("inbox");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compose, setCompose] = useState<Draft | null>(null);
  const [sending, setSending] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [mobileReading, setMobileReading] = useState(false);

  const emails: AdminEmail[] = mailbox.data?.ok ? mailbox.data.emails : [];
  const inboxCount = emails.filter((mail) => mail.direction === "inbound" && !mail.is_archived).length;
  const unreadCount = emails.filter((mail) => mail.direction === "inbound" && !mail.is_archived && !mail.is_read).length;
  const sentCount = emails.filter((mail) => mail.direction === "outbound" && !mail.is_archived).length;
  const archivedCount = emails.filter((mail) => mail.is_archived).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("fr-FR");
    return emails.filter((mail) => {
      const inFolder = folder === "inbox" ? mail.direction === "inbound" && !mail.is_archived
        : folder === "unread" ? mail.direction === "inbound" && !mail.is_read && !mail.is_archived
        : folder === "sent" ? mail.direction === "outbound" && !mail.is_archived
        : mail.is_archived;
      return inFolder && (!q || [mail.sender_address, mail.recipient_addresses.join(" "),
        mail.subject, mail.body_text].some((part) => part.toLocaleLowerCase("fr-FR").includes(q)));
    });
  }, [emails, folder, search]);

  const selected = filtered.find((mail) => mail.id === selectedId) ?? (selectedId ? null : filtered[0] ?? null);
  const activeId = selected?.id ?? null;

  async function modify(mail: AdminEmail, action: "read" | "unread" | "archive" | "restore") {
    if (updating) return;
    setUpdating(true);
    try {
      const result = await change({ data: { id: mail.id, action } });
      if (!result.ok) toast.error(result.message);
      else {
        if (action === "archive" || action === "restore") setSelectedId(null);
        await mailbox.refetch();
      }
    } catch {
      toast.error("Impossible de modifier ce message.");
    } finally {
      setUpdating(false);
    }
  }

  function selectMail(mail: AdminEmail) {
    setSelectedId(mail.id);
    setMobileReading(true);
    if (!mail.is_read) void modify(mail, "read");
  }

  function openNewMail() {
    setCompose({ to: "", subject: "", body: "", requestId: crypto.randomUUID() });
  }

  function replyTo(mail: AdminEmail) {
    const recipient = mail.direction === "inbound" ? cleanAddress(mail.sender_address)
      : mail.recipient_addresses[0] || "";
    setCompose({
      to: recipient,
      subject: /^re:/i.test(mail.subject.trim()) ? mail.subject : "Re: " + mail.subject,
      body: "",
      replyToEmailId: mail.id,
      requestId: crypto.randomUUID(),
    });
  }

  async function submitDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!compose || sending) return;
    setSending(true);
    try {
      const response = await send({
        data: {
          to: compose.to.trim(),
          subject: compose.subject.trim(),
          body: compose.body.trim(),
          ...(compose.replyToEmailId ? { replyToEmailId: compose.replyToEmailId } : {}),
          clientRequestId: compose.requestId,
        },
      });
      if (!response.ok) {
        toast.error(response.message);
      } else {
        toast.success(response.message);
        setCompose(null);
        setFolder("sent");
        setSelectedId(null);
        setMobileReading(false);
        await mailbox.refetch();
      }
    } catch {
      toast.error("Envoi impossible : vérifiez les champs et réessayez.");
    } finally {
      setSending(false);
    }
  }

  const counts: Record<Folder, number> = { inbox: inboxCount, unread: unreadCount, sent: sentCount, archived: archivedCount };

  return (
    <div className="-mx-4 -my-6 sm:-mx-6 sm:-my-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-5 py-5 sm:px-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Mail className="h-5 w-5" /></div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Messagerie</h1>
            <p className="text-xs text-muted-foreground">Emails reçus et envoyés avec Resend · Accès superadmin</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={syncing} onClick={async () => {
            setSyncing(true);
            try {
              const result = await sync({});
              result.ok ? toast.success(result.message + (result.hasMore ? " (30 derniers seulement)" : "")) : toast.error(result.message);
              if (result.ok) await mailbox.refetch();
            } catch { toast.error("Synchronisation impossible."); }
            finally { setSyncing(false); }
          }}>
            {syncing ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Inbox className="mr-2 h-4 w-4" />}
            Importer Resend
          </Button>
          <Button variant="outline" size="sm" onClick={() => void mailbox.refetch()} disabled={mailbox.isFetching}>
            <RefreshCw className={"mr-2 h-4 w-4 " + (mailbox.isFetching ? "animate-spin" : "")} /> Actualiser
          </Button>
          <Button size="sm" onClick={openNewMail}><PenLine className="mr-2 h-4 w-4" /> Nouveau message</Button>
        </div>
      </header>

      <div className="grid min-h-[650px] bg-card lg:grid-cols-[196px_305px_minmax(0,1fr)] xl:grid-cols-[206px_350px_minmax(0,1fr)]">
        <aside className="border-b bg-secondary/15 p-3 lg:border-b-0 lg:border-r">
          <p className="hidden px-3 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground lg:block">Dossiers</p>
          <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Dossiers de messagerie">
            {folders.map(({ id, title, Icon }) => (
              <button
                key={id}
                onClick={() => { setFolder(id); setSelectedId(null); setMobileReading(false); }}
                className={"flex min-w-max items-center gap-2 rounded-xl px-3 py-3 text-left text-sm transition-colors lg:w-full " +
                  (folder === id ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}
                aria-current={folder === id ? "page" : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{title}</span>
                <span className={"rounded-md px-1.5 text-xs tabular-nums " + (folder === id ? "bg-primary/15" : "bg-secondary")}>{counts[id]}</span>
              </button>
            ))}
          </nav>
          <div className="mt-6 hidden rounded-xl border bg-card p-4 text-xs leading-relaxed text-muted-foreground lg:block">
            <div className="mb-2 flex items-center gap-2 font-semibold text-foreground"><Circle className="h-2.5 w-2.5 fill-emerald-500 text-emerald-500" /> Réception active</div>
            Les messages arrivant sur ton domaine Resend s'affichent ici après traitement du webhook.
          </div>
        </aside>

        <section className={(mobileReading && selected ? "hidden " : "flex ") + "min-w-0 flex-col border-r lg:flex"} aria-label="Liste des emails">
          <div className="border-b px-4 py-4">
            <h2 className="mb-3 text-sm font-bold">{folders.find((item) => item.id === folder)?.title} <span className="font-normal text-muted-foreground">({filtered.length})</span></h2>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input aria-label="Rechercher des emails" placeholder="Rechercher un message…" className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
          </div>
          <div className="max-h-[650px] flex-1 overflow-y-auto">
            {mailbox.isLoading ? (
              <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" /> Chargement…</div>
            ) : !mailbox.data?.ok ? (
              <div className="p-6 text-center text-sm text-destructive">Impossible de charger les emails.
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void mailbox.refetch()}>Réessayer</Button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-14 text-center">
                <Inbox className="mb-3 h-8 w-8 text-muted-foreground/40" />
                <p className="text-sm font-medium">Aucun message dans ce dossier</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{search ? "Essayez une autre recherche." : "Les emails reçus apparaîtront ici automatiquement."}</p>
              </div>
            ) : filtered.map((mail) => (
              <button
                type="button" key={mail.id} onClick={() => selectMail(mail)}
                className={"block w-full border-b px-4 py-4 text-left transition-colors hover:bg-secondary/45 " +
                  (activeId === mail.id ? "border-l-[3px] border-l-primary bg-primary/5" : "border-l-[3px] border-l-transparent")}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className={"truncate text-sm " + (!mail.is_read ? "font-bold text-foreground" : "font-medium")}>
                    {displayName(mail.direction === "inbound" ? mail.sender_address : mail.recipient_addresses[0] || mail.sender_address)}
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{formatDate(mail.received_at, true)}</span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  {!mail.is_read && <span aria-label="Non lu" className="h-2 w-2 shrink-0 rounded-full bg-primary" />}
                  <p className={"truncate text-[13px] " + (!mail.is_read ? "font-semibold" : "")}>{mail.subject}</p>
                  <ChevronRight className="ml-auto h-3 w-3 shrink-0 text-muted-foreground/50" />
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">{mail.body_text || "Aucun aperçu"}</p>
              </button>
            ))}
          </div>
        </section>

        <section className={(mobileReading && selected ? "flex " : "hidden ") + "min-w-0 flex-col lg:flex"} aria-label="Lecture du message">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
                <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileReading(false)} aria-label="Revenir à la liste"><ArrowLeft className="h-4 w-4" /></Button>
                {selected.direction === "inbound" && <Button variant="outline" size="sm" onClick={() => replyTo(selected)}><Reply className="mr-1.5 h-4 w-4" /> Répondre</Button>}
                <Button variant="ghost" size="sm" disabled={updating} onClick={() => void modify(selected, selected.is_read ? "unread" : "read")}>
                  {selected.is_read ? <Mail className="mr-1.5 h-4 w-4" /> : <MailOpen className="mr-1.5 h-4 w-4" />}
                  {selected.is_read ? "Non lu" : "Marquer lu"}
                </Button>
                <Button variant="ghost" size="sm" disabled={updating} onClick={() => void modify(selected, selected.is_archived ? "restore" : "archive")}>
                  {selected.is_archived ? <ArchiveRestore className="mr-1.5 h-4 w-4" /> : <Archive className="mr-1.5 h-4 w-4" />}
                  {selected.is_archived ? "Restaurer" : "Archiver"}
                </Button>
              </div>

              <div className="min-w-0 flex-1 overflow-auto px-5 py-7 sm:px-7">
                <h2 className="break-words font-display text-xl font-bold leading-snug">{selected.subject}</h2>
                <div className="mt-6 flex items-start gap-3 border-b pb-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
                    {displayName(selected.sender_address).slice(0, 1).toUpperCase() || "@"}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="break-words font-semibold">{displayName(selected.sender_address)}</div>
                    <div className="mt-0.5 break-all text-xs text-muted-foreground">De : {selected.sender_address}</div>
                    <div className="mt-0.5 break-all text-xs text-muted-foreground">À : {selected.recipient_addresses.join(", ")}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{formatDate(selected.received_at)}</div>
                  </div>
                  {selected.direction === "outbound" && <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-700"><Check className="h-3 w-3" /> Envoyé</span>}
                </div>
                <div className="whitespace-pre-wrap break-words py-7 text-sm leading-7 text-foreground">
                  {selected.body_text || "(Aucun contenu texte)"}
                </div>
                {selected.attachments?.length > 0 && (
                  <div className="border-t pt-5">
                    <p className="mb-2 text-sm font-semibold">{selected.attachments.length} pièce(s) jointe(s)</p>
                    <div className="flex flex-wrap gap-2">
                      {selected.attachments.map((attachment, index) => (
                        <span key={attachment.id ?? index} className="rounded-lg border bg-secondary/30 px-3 py-2 text-xs">
                          {attachment.filename || "Pièce jointe"}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">Fichiers disponibles depuis le tableau de bord Resend.</p>
                  </div>
                )}
                {selected.direction === "inbound" && (
                  <Button onClick={() => replyTo(selected)} variant="outline" className="mt-8"><Reply className="mr-2 h-4 w-4" /> Répondre</Button>
                )}
              </div>
            </>
          ) : (
            <div className="hidden h-full min-h-[590px] flex-col items-center justify-center px-8 text-center lg:flex">
              <div className="mb-5 rounded-3xl bg-primary/5 p-6"><MailOpen className="h-11 w-11 text-primary/50" /></div>
              <p className="font-display text-xl font-semibold">Votre messagerie AlloClient</p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
                Sélectionnez un message pour le consulter, ou rédigez un nouvel email.
              </p>
              <Button variant="outline" className="mt-5" onClick={openNewMail}><PenLine className="mr-2 h-4 w-4" /> Nouveau message</Button>
            </div>
          )}
        </section>
      </div>

      {compose && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-label="Rédiger un email">
          <form onSubmit={(event) => void submitDraft(event)} className="flex h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border bg-card shadow-2xl sm:h-auto sm:max-h-[90vh] sm:rounded-2xl">
            <div className="flex items-center justify-between bg-primary px-5 py-4 text-primary-foreground">
              <div className="flex items-center gap-2 font-display font-semibold"><PenLine className="h-4 w-4" /> {compose.replyToEmailId ? "Répondre au message" : "Nouveau message"}</div>
              <button type="button" onClick={() => setCompose(null)} className="rounded p-1 hover:bg-white/15" aria-label="Fermer"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-4 overflow-y-auto px-5 py-5">
              <label className="block text-xs font-semibold text-muted-foreground" htmlFor="admin-email-to">Destinataire</label>
              <Input id="admin-email-to" type="email" autoComplete="email" required placeholder="nom@entreprise.fr" value={compose.to} onChange={(e) => setCompose({ ...compose, to: e.target.value })} />
              <label className="block text-xs font-semibold text-muted-foreground" htmlFor="admin-email-subject">Objet</label>
              <Input id="admin-email-subject" required maxLength={240} placeholder="Objet du message" value={compose.subject} onChange={(e) => setCompose({ ...compose, subject: e.target.value })} />
              <label className="block text-xs font-semibold text-muted-foreground" htmlFor="admin-email-body">Message</label>
              <Textarea id="admin-email-body" required rows={12} className="min-h-48 resize-y" placeholder="Rédigez votre email…" value={compose.body} onChange={(e) => setCompose({ ...compose, body: e.target.value })} />
            </div>
            <div className="flex items-center justify-between gap-3 border-t bg-secondary/20 px-5 py-4">
              <span className="hidden text-xs text-muted-foreground sm:block">Envoi sécurisé par Resend</span>
              <div className="ml-auto flex gap-2">
                <Button type="button" variant="outline" disabled={sending} onClick={() => setCompose(null)}>Annuler</Button>
                <Button type="submit" disabled={sending || !compose.to.trim() || !compose.subject.trim() || !compose.body.trim()}>
                  {sending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  {sending ? "Envoi…" : "Envoyer"}
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
