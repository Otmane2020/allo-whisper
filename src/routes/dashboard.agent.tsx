import { createFileRoute } from "@tanstack/react-router";
import { Music, Plus, RotateCcw, Save, Trash2, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAgentConfig } from "@/hooks/use-agent-config";
import {
  type AfterHoursMode,
  type AgentIntent,
  type AgentPoliteness,
  type AgentTone,
  afterHoursModes,
  agentPoliteness,
  agentTemplates,
  agentTones,
  intentKindLabels,
  intentTemplates,
} from "@/lib/demo-data";
import { holdMusicLibrary } from "@/lib/telephony.functions";

export const Route = createFileRoute("/dashboard/agent")({
  head: () => ({
    meta: [
      { title: "Personnaliser mon agent — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Choisissez comment votre agent accueille vos clients, ce qu’il sait et quand il doit vous transférer un appel.",
      },
      { property: "og:title", content: "Personnaliser mon agent — Espace client AlloClient" },
      {
        property: "og:description",
        content: "Horaires, FAQ, numéros de transfert et paramètres de voix.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AgentPage,
});

function AgentPage() {
  const { config, update, save, reset, loaded, saving } = useAgentConfig();

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">Personnaliser mon agent</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {config.agentName ? `${config.agentName} · ` : ""}{config.companyName}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!loaded || saving}
            onClick={() =>
              void reset()
                .then(() => toast.success("Réglages réinitialisés."))
                .catch((error) => toast.error(String(error.message)))
            }
          >
            <RotateCcw className="mr-2 h-4 w-4" /> Réinitialiser
          </Button>
          <Button
            size="sm"
            disabled={!loaded || saving}
            onClick={() =>
              void save()
                .then(() =>
                  toast.success("Les modifications seront utilisées dès le prochain appel."),
                )
                .catch((error) => toast.error(String(error.message)))
            }
          >
            <Save className="mr-2 h-4 w-4" /> Enregistrer
          </Button>
        </div>
      </header>

      <Tabs defaultValue="accueil" className="mt-6">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5">
          <TabsTrigger value="accueil">Identité</TabsTrigger>
          <TabsTrigger value="intentions">Missions</TabsTrigger>
          <TabsTrigger value="horaires">Horaires</TabsTrigger>
          <TabsTrigger value="faq">Réponses</TabsTrigger>
          <TabsTrigger value="transferts">Transferts</TabsTrigger>
        </TabsList>

        <TabsContent value="accueil" className="mt-5 space-y-5">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Identité</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Nom de l'agent" id="agentName">
                <Input
                  id="agentName"
                  value={config.agentName}
                  onChange={(e) => update("agentName", e.target.value)}
                />
              </Field>
              <Field label="Nom de l'entreprise" id="companyName">
                <Input
                  id="companyName"
                  value={config.companyName}
                  onChange={(e) => update("companyName", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Type de boutique" id="template" className="mt-4">
              <Select value={config.template} onValueChange={(v) => update("template", v)}>
                <SelectTrigger id="template">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {agentTemplates.map((template) => (
                    <SelectItem key={template} value={template}>
                      {template}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Le modèle pré-remplit le vocabulaire, les questions fréquentes et les règles de
                transfert du métier.
              </p>
            </Field>
            <Field
              label="Conditions de retour annoncées au client"
              id="returnPolicy"
              className="mt-4"
            >
              <Textarea
                id="returnPolicy"
                rows={3}
                value={config.returnPolicy}
                onChange={(e) => update("returnPolicy", e.target.value)}
              />
            </Field>
          </div>

          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Personnalité et conversation</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Ces réglages sont transmis au prompt réel du standard dès le prochain appel.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Ton de l'agent" id="tone">
                <Select value={config.tone} onValueChange={(v) => update("tone", v as AgentTone)}>
                  <SelectTrigger id="tone">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {agentTones.map((tone) => (
                      <SelectItem key={tone} value={tone}>
                        {tone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Style de conversation" id="politeness">
                <Select
                  value={config.politeness}
                  onValueChange={(v) => update("politeness", v as AgentPoliteness)}
                >
                  <SelectTrigger id="politeness">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {agentPoliteness
                      .filter((item) => item !== "Tutoiement")
                      .map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="mt-5 space-y-3">
              <p className="text-sm text-muted-foreground">
                Les envois automatiques et dossiers SAV ci-dessous ne sont pas encore raccordés à un
                service. Ils sont désactivés ; aucun envoi ni création n'est promis par l'agent.
              </p>
              <ToggleRow
                label="Récapitulatif par SMS"
                description="Le client reçoit le statut de sa commande et la suite donnée juste après l'appel."
                checked={config.recapSms}
                onChange={(v) => update("recapSms", v)}
              />
              <ToggleRow
                label="Récapitulatif par e-mail"
                description="Même résumé envoyé par e-mail, avec le lien de suivi transporteur."
                checked={config.recapEmail}
                onChange={(v) => update("recapEmail", v)}
              />
              <ToggleRow
                label="Récapitulatif par WhatsApp"
                description="Pour les clients qui préfèrent la messagerie instantanée."
                checked={config.recapWhatsapp}
                onChange={(v) => update("recapWhatsapp", v)}
              />
              <ToggleRow
                label="Création automatique d'un dossier SAV"
                description="Avarie, retour ou réclamation : l'agent ouvre le dossier pendant l'appel."
                checked={config.autoTicket}
                onChange={(v) => update("autoTicket", v)}
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="horaires" className="mt-5">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Horaires du standard téléphonique</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Ces horaires sont utilisés réellement par le standard, en heure de Paris. En dehors des plages, le comportement d’absence ci-dessous s’applique.
            </p>
            <ul className="mt-4 divide-y">
              {config.hours.map((hour, index) => (
                <li
                  key={hour.day}
                  className="grid gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={hour.open}
                      aria-label={`Ouvert le ${hour.day}`}
                      onCheckedChange={(open) =>
                        update(
                          "hours",
                          config.hours.map((h, i) => (i === index ? { ...h, open } : h)),
                        )
                      }
                    />
                    <span className="text-sm font-medium">{hour.day}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="time"
                      value={hour.from}
                      disabled={!hour.open}
                      aria-label={`Ouverture ${hour.day}`}
                      className="w-32"
                      onChange={(e) =>
                        update(
                          "hours",
                          config.hours.map((h, i) =>
                            i === index ? { ...h, from: e.target.value } : h,
                          ),
                        )
                      }
                    />
                    <span className="text-muted-foreground">→</span>
                    <Input
                      type="time"
                      value={hour.to}
                      disabled={!hour.open}
                      aria-label={`Fermeture ${hour.day}`}
                      className="w-32"
                      onChange={(e) =>
                        update(
                          "hours",
                          config.hours.map((h, i) =>
                            i === index ? { ...h, to: e.target.value } : h,
                          ),
                        )
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Comportement hors horaires</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choisissez ce que fait l'agent lorsqu'un client appelle en dehors des plages
              ci-dessus.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {afterHoursModes.map((mode) => {
                const active = config.afterHoursMode === mode.value;
                return (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => update("afterHoursMode", mode.value as AfterHoursMode)}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      active ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                    }`}
                    aria-pressed={active}
                  >
                    <p className="text-sm font-semibold">{mode.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{mode.description}</p>
                  </button>
                );
              })}
            </div>

            <Field label="Message annoncé hors horaires" id="afterHoursMessage" className="mt-4">
              <Textarea
                id="afterHoursMessage"
                rows={3}
                value={config.afterHoursMessage}
                onChange={(e) => update("afterHoursMessage", e.target.value)}
              />
            </Field>

            {config.afterHoursMode === "transfert" ? (
              <Field label="Numéro d'astreinte" id="afterHoursNumber" className="mt-4">
                <Input
                  id="afterHoursNumber"
                  value={config.afterHoursNumber}
                  onChange={(e) => update("afterHoursNumber", e.target.value)}
                />
              </Field>
            ) : null}

            <div className="mt-5 rounded-2xl border bg-muted/30 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Music className="h-4 w-4 text-primary" />
                    <p className="text-sm font-semibold">Musique pendant le message d’absence</p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Facultatif. La musique reste en fond pendant l’annonce hors horaires.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    {config.afterHoursMusicEnabled ? "Activée" : "Désactivée"}
                  </span>
                  <Switch
                    checked={config.afterHoursMusicEnabled}
                    onCheckedChange={(value) => update("afterHoursMusicEnabled", value)}
                    aria-label="Activer la musique du message d'absence"
                  />
                </div>
              </div>

              {config.afterHoursMusicEnabled ? (
                <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
                  <Field label="Musique" id="afterHoursMusic">
                    <Select
                      value={config.afterHoursMusicLibraryId}
                      onValueChange={(value) => update("afterHoursMusicLibraryId", value)}
                    >
                      <SelectTrigger id="afterHoursMusic">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {holdMusicLibrary.map((track) => (
                          <SelectItem key={track.id} value={track.id}>
                            {track.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Volume</span>
                      <span className="text-xs font-semibold text-muted-foreground">
                        {Math.round(config.afterHoursMusicVolume * 100)}%
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <Volume2 className="h-4 w-4 text-muted-foreground" />
                      <Slider
                        value={[config.afterHoursMusicVolume]}
                        min={0.05}
                        max={0.45}
                        step={0.01}
                        onValueChange={([value]) =>
                          update("afterHoursMusicVolume", value ?? 0.18)
                        }
                        aria-label="Volume de la musique hors horaires"
                      />
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="intentions" className="mt-5 space-y-5">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-semibold">
                  Intentions reconnues
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Chaque intention se déclenche sur des mots-clés et définit la réponse puis
                  l'action de l'agent.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() =>
                  update("intents", [
                    ...config.intents,
                    {
                      id: `int-${Date.now()}`,
                      kind: "personnalise",
                      name: "Nouvelle intention",
                      enabled: true,
                      keywords: [],
                      reply: "Réponse de l'agent…",
                      action: "Action déclenchée",
                    },
                  ])
                }
              >
                <Plus className="mr-2 h-4 w-4" /> Ajouter
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {intentTemplates.map((template) => {
                const already = config.intents.some((i) => i.kind === template.kind);
                return (
                  <Button
                    key={template.id}
                    size="sm"
                    variant="secondary"
                    disabled={already}
                    onClick={() =>
                      update("intents", [
                        ...config.intents,
                        {
                          ...template,
                          id: `${template.id}-${Date.now()}`,
                          keywords: [...template.keywords],
                        },
                      ])
                    }
                  >
                    <Plus className="mr-2 h-4 w-4" /> {template.name}
                  </Button>
                );
              })}
            </div>

            <div className="mt-5 space-y-4">
              {config.intents.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aucune intention active. Ajoutez un modèle pré-rempli ci-dessus pour démarrer.
                </p>
              ) : (
                config.intents.map((intent, index) => {
                  const patch = (values: Partial<AgentIntent>) =>
                    update(
                      "intents",
                      config.intents.map((item, i) =>
                        i === index ? { ...item, ...values } : item,
                      ),
                    );
                  return (
                    <div key={intent.id} className="rounded-xl border p-4">
                      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                        <Switch
                          checked={intent.enabled}
                          aria-label={`Activer ${intent.name}`}
                          onCheckedChange={(enabled) => patch({ enabled })}
                        />
                        <Input
                          value={intent.name}
                          aria-label="Nom de l'intention"
                          onChange={(e) => patch({ name: e.target.value })}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Supprimer l'intention"
                          onClick={() =>
                            update(
                              "intents",
                              config.intents.filter((_, i) => i !== index),
                            )
                          }
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                      <p className="mt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {intentKindLabels[intent.kind]}
                      </p>
                      <Field
                        label="Mots-clés de bascule (séparés par des virgules)"
                        id={`kw-${intent.id}`}
                        className="mt-3"
                      >
                        <Input
                          id={`kw-${intent.id}`}
                          value={intent.keywords.join(", ")}
                          onChange={(e) =>
                            patch({
                              keywords: e.target.value
                                .split(",")
                                .map((k) => k.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      </Field>
                      <Field label="Réponse de l'agent" id={`reply-${intent.id}`} className="mt-3">
                        <Textarea
                          id={`reply-${intent.id}`}
                          rows={2}
                          value={intent.reply}
                          onChange={(e) => patch({ reply: e.target.value })}
                        />
                      </Field>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <Field label="Action déclenchée" id={`action-${intent.id}`}>
                          <Input
                            id={`action-${intent.id}`}
                            value={intent.action}
                            onChange={(e) => patch({ action: e.target.value })}
                          />
                        </Field>
                        {intent.kind === "urgence" || intent.transferNumber !== undefined ? (
                          <Field label="Numéro cible du transfert" id={`num-${intent.id}`}>
                            <Input
                              id={`num-${intent.id}`}
                              value={intent.transferNumber ?? ""}
                              onChange={(e) => patch({ transferNumber: e.target.value })}
                            />
                          </Field>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="faq" className="mt-5">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <h2 className="truncate font-display text-lg font-semibold">Base de connaissances</h2>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() =>
                  update("knowledge", [
                    ...config.knowledge,
                    {
                      id: `k-${Date.now()}`,
                      question: "Nouvelle question",
                      answer: "Réponse de l'agent…",
                    },
                  ])
                }
              >
                <Plus className="mr-2 h-4 w-4" /> Ajouter
              </Button>
            </div>
            <div className="mt-4 space-y-4">
              {config.knowledge.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aucune question enregistrée. Ajoutez-en une pour guider l'agent.
                </p>
              ) : (
                config.knowledge.map((entry, index) => (
                  <div key={entry.id} className="rounded-xl border p-4">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                      <Input
                        value={entry.question}
                        aria-label="Question"
                        onChange={(e) =>
                          update(
                            "knowledge",
                            config.knowledge.map((k, i) =>
                              i === index ? { ...k, question: e.target.value } : k,
                            ),
                          )
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Supprimer la question"
                        onClick={() =>
                          update(
                            "knowledge",
                            config.knowledge.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    <Textarea
                      className="mt-2"
                      rows={2}
                      value={entry.answer}
                      aria-label="Réponse"
                      onChange={(e) =>
                        update(
                          "knowledge",
                          config.knowledge.map((k, i) =>
                            i === index ? { ...k, answer: e.target.value } : k,
                          ),
                        )
                      }
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="transferts" className="mt-5">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <h2 className="truncate font-display text-lg font-semibold">Règles de transfert</h2>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() =>
                  update("transfers", [
                    ...config.transfers,
                    {
                      id: `t-${Date.now()}`,
                      label: "Nouveau service",
                      number: "+33 ",
                      condition: "Condition de transfert",
                    },
                  ])
                }
              >
                <Plus className="mr-2 h-4 w-4" /> Ajouter
              </Button>
            </div>
            <div className="mt-4 space-y-4">
              {config.transfers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aucun transfert configuré. L'agent traitera tous les appels lui-même.
                </p>
              ) : (
                config.transfers.map((rule, index) => (
                  <div key={rule.id} className="rounded-xl border p-4">
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                      <Input
                        value={rule.label}
                        aria-label="Nom du service"
                        onChange={(e) =>
                          update(
                            "transfers",
                            config.transfers.map((t, i) =>
                              i === index ? { ...t, label: e.target.value } : t,
                            ),
                          )
                        }
                      />
                      <Input
                        value={rule.number}
                        aria-label="Numéro de transfert"
                        onChange={(e) =>
                          update(
                            "transfers",
                            config.transfers.map((t, i) =>
                              i === index ? { ...t, number: e.target.value } : t,
                            ),
                          )
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Supprimer la règle"
                        onClick={() =>
                          update(
                            "transfers",
                            config.transfers.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    <Input
                      className="mt-2"
                      value={rule.condition}
                      aria-label="Condition"
                      onChange={(e) =>
                        update(
                          "transfers",
                          config.transfers.map((t, i) =>
                            i === index ? { ...t, condition: e.target.value } : t,
                          ),
                        )
                      }
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({
  label,
  id,
  className,
  children,
}: {
  label: string;
  id: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl border p-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch
        disabled
        checked={checked}
        onCheckedChange={onChange}
        aria-label={label}
        className="shrink-0"
      />
    </div>
  );
}
