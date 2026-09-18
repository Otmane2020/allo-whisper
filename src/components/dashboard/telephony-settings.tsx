import { useServerFn } from "@tanstack/react-start";
import { Music, Pause, Play, RotateCcw, Save, Trash2, Upload, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  defaultTelephonyConfig,
  deleteHoldMusic,
  getTelephonyConfig,
  holdMusicLibrary,
  previewTelephonyMessage,
  resetTelephonyConfig,
  saveTelephonyConfig,
  type TelephonyConfig,
} from "@/lib/telephony.functions";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo
const MAX_DURATION_SECONDS = 300; // 5 minutes

export function TelephonySettings() {
  const fetchConfig = useServerFn(getTelephonyConfig);
  const saveConfig = useServerFn(saveTelephonyConfig);
  const resetConfig = useServerFn(resetTelephonyConfig);
  const preview = useServerFn(previewTelephonyMessage);
  const removeMusic = useServerFn(deleteHoldMusic);

  const [config, setConfig] = useState<TelephonyConfig>(defaultTelephonyConfig);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [listening, setListening] = useState<string | null>(null);
  const [playingLibrary, setPlayingLibrary] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const libraryAudioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void fetchConfig().then((result) => {
      if (result.ok) setConfig(result.config);
      else toast.error(result.message);
      setLoaded(true);
    });
  }, [fetchConfig]);

  const patch = <K extends keyof TelephonyConfig>(key: K, value: TelephonyConfig[K]) =>
    setConfig((current) => ({ ...current, [key]: value }));

  const stopAudio = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    libraryAudioRef.current?.pause();
    libraryAudioRef.current = null;
    setListening(null);
    setPlayingLibrary(null);
  };

  const listen = async (id: string, text: string) => {
    if (listening === id) {
      stopAudio();
      return;
    }
    stopAudio();
    setListening(id);
    const result = await preview({ data: { text, voiceGender: config.voiceGender } });
    if (!result.ok) {
      setListening(null);
      toast.error(result.message);
      return;
    }
    const audio = new Audio(result.audio);
    audio.playbackRate = Math.max(1, config.speechRate);
    audio.preservesPitch = true;
    audioRef.current = audio;
    audio.onended = () => setListening(null);
    void audio.play();
  };

  const toggleLibraryTrack = (id: string, url: string) => {
    if (playingLibrary === id) {
      stopAudio();
      return;
    }
    stopAudio();
    const audio = new Audio(url);
    libraryAudioRef.current = audio;
    audio.onended = () => setPlayingLibrary(null);
    setPlayingLibrary(id);
    void audio.play();
  };

  const onSave = async () => {
    setSaving(true);
    const result = await saveConfig({ data: config });
    setSaving(false);
    if (result.ok) toast.success("Configuration téléphonique enregistrée.");
    else toast.error(result.message);
  };

  const onReset = async () => {
    const result = await resetConfig();
    if (result.ok) {
      setConfig(result.config);
      toast.success("Configuration réinitialisée.");
    } else toast.error(result.message);
  };

  const onUpload = async (file: File) => {
    const extension = file.name.toLowerCase().split(".").pop();
    if (extension !== "mp3" && extension !== "wav") {
      toast.error("Format refusé : uniquement MP3 ou WAV.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error("Fichier trop lourd : 10 Mo maximum.");
      return;
    }
    setUploading(true);
    try {
      const duration = await new Promise<number>((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const audio = new Audio(url);
        audio.onloadedmetadata = () => {
          URL.revokeObjectURL(url);
          resolve(audio.duration);
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error("lecture impossible"));
        };
      });
      if (duration > MAX_DURATION_SECONDS) {
        toast.error("Musique trop longue : 5 minutes maximum.");
        return;
      }
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        toast.error("Session expirée, reconnectez-vous.");
        return;
      }
      const path = `${userData.user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const { error } = await supabase.storage.from("hold-music").upload(path, file, {
        contentType: extension === "mp3" ? "audio/mpeg" : "audio/wav",
      });
      if (error) {
        console.error("[telephony] import musique", error.message);
        toast.error("Import impossible. Réessayez.");
        return;
      }
      setConfig((current) => ({ ...current, holdMusicType: "custom", holdMusicPath: path }));
      toast.success("Musique importée. Pensez à enregistrer la configuration.");
    } finally {
      setUploading(false);
    }
  };

  const onDeleteCustom = async () => {
    if (!config.holdMusicPath) return;
    const result = await removeMusic({ data: { path: config.holdMusicPath } });
    if (result.ok) {
      setConfig((current) => ({ ...current, holdMusicType: "none", holdMusicPath: null }));
      toast.success("Musique supprimée. Pensez à enregistrer.");
    } else toast.error(result.message);
  };

  if (!loaded) {
    return <p className="text-sm text-muted-foreground">Chargement de la configuration…</p>;
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => void onReset()}>
          <RotateCcw className="mr-2 h-4 w-4" /> Réinitialiser
        </Button>
        <Button size="sm" disabled={saving} onClick={() => void onSave()}>
          <Save className="mr-2 h-4 w-4" /> {saving ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>

      {/* Accueil téléphonique */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Accueil téléphonique</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ces réglages sont appliqués par la passerelle téléphonique à chaque appel entrant.
        </p>

        <MessageField
          label="Message d'accueil"
          id="tel-greeting"
          value={config.greetingMessage}
          listening={listening === "greeting"}
          onChange={(v) => patch("greetingMessage", v)}
          onListen={() => void listen("greeting", config.greetingMessage)}
        />

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="tel-voice" className="text-sm font-medium">
              Voix
            </label>
            <div className="mt-1.5">
              <Select
                value={config.voiceGender}
                onValueChange={(v) => patch("voiceGender", v as TelephonyConfig["voiceGender"])}
              >
                <SelectTrigger id="tel-voice">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="femme">Voix féminine</SelectItem>
                  <SelectItem value="homme">Voix masculine</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label htmlFor="tel-language" className="text-sm font-medium">
              Langue
            </label>
            <div className="mt-1.5">
              <Select value={config.language} onValueChange={(v) => patch("language", v)}>
                <SelectTrigger id="tel-language">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fr-FR">Français</SelectItem>
                  <SelectItem value="fr-FR + en-US" disabled>
                    Français + Anglais — indisponible
                  </SelectItem>
                  <SelectItem value="fr-FR + es-ES" disabled>
                    Français + Espagnol — indisponible
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
            <span className="text-sm font-medium">Vitesse de parole</span>
            <span className="shrink-0 text-sm text-muted-foreground">
              {config.speechRate.toFixed(2)}×
            </span>
          </div>
          <Slider
            className="mt-3"
            value={[config.speechRate]}
            min={1}
            max={1.3}
            step={0.01}
            onValueChange={([v]) => patch("speechRate", v ?? 1)}
            aria-label="Vitesse de parole"
          />
        </div>

        <div className="mt-5">
          <span className="text-sm font-medium">Délai avant le premier accueil</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {[0, 5, 10, 15].map((delay) => (
              <Button
                key={delay}
                type="button"
                size="sm"
                variant={config.responseDelaySeconds === delay ? "default" : "outline"}
                onClick={() =>
                  patch("responseDelaySeconds", delay as TelephonyConfig["responseDelaySeconds"])
                }
              >
                {delay === 0 ? "Immédiat" : `${delay} s`}
              </Button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Choisissez Immédiat pour éviter un silence au démarrage. Ce réglage ne contrôle pas le
            délai entre les répliques.
          </p>
        </div>
      </div>

      {/* Attente et musique */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Attente et musique</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pendant une recherche ou un transfert, l'agent annonce le message d'attente puis diffuse
          la musique.
        </p>

        <MessageField
          label="Message d'attente"
          id="tel-hold"
          value={config.holdMessage}
          listening={listening === "hold"}
          onChange={(v) => patch("holdMessage", v)}
          onListen={() => void listen("hold", config.holdMessage)}
        />

        <div className="mt-5">
          <span className="text-sm font-medium">Musique d'attente</span>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <MusicChoice
              active={config.holdMusicType === "none"}
              label="Aucune musique"
              description="Silence pendant l'attente."
              onSelect={() => patch("holdMusicType", "none")}
            />
            {holdMusicLibrary.map((track) => (
              <div
                key={track.id}
                className={`flex items-center gap-2 rounded-xl border p-3 ${
                  config.holdMusicType === "library" && config.holdMusicLibraryId === track.id
                    ? "border-primary bg-primary/5"
                    : ""
                }`}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    patch("holdMusicType", "library");
                    patch("holdMusicLibraryId", track.id);
                  }}
                >
                  <p className="truncate text-sm font-semibold">{track.label}</p>
                  <p className="text-xs text-muted-foreground">
                    Bibliothèque AlloClient, libre de droits
                  </p>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Écouter ${track.label}`}
                  onClick={() => toggleLibraryTrack(track.id, track.url)}
                >
                  {playingLibrary === track.id ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </Button>
              </div>
            ))}
            <div
              className={`rounded-xl border p-3 ${config.holdMusicType === "custom" ? "border-primary bg-primary/5" : ""}`}
            >
              <p className="text-sm font-semibold">Votre propre musique</p>
              <p className="text-xs text-muted-foreground">MP3 ou WAV, 10 Mo et 5 min maximum</p>
              {config.holdMusicType === "custom" && config.holdMusicPath ? (
                <div className="mt-2 flex items-center gap-2">
                  <Music className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate text-xs">
                    {config.holdMusicPath.split("/").pop()}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Supprimer la musique"
                    onClick={() => void onDeleteCustom()}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mr-2 h-4 w-4" />{" "}
                  {uploading ? "Import…" : "Importer un fichier"}
                </Button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".mp3,.wav,audio/mpeg,audio/wav"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void onUpload(file);
                }}
              />
            </div>
          </div>

          <div className="mt-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
              <span className="flex items-center gap-2 text-sm font-medium">
                <Volume2 className="h-4 w-4" /> Volume de la musique
              </span>
              <span className="shrink-0 text-sm text-muted-foreground">
                {Math.round(config.holdMusicVolume * 100)} %
              </span>
            </div>
            <Slider
              className="mt-3"
              value={[config.holdMusicVolume]}
              min={0}
              max={1}
              step={0.05}
              onValueChange={([v]) => patch("holdMusicVolume", v ?? 0.5)}
              aria-label="Volume de la musique d'attente"
            />
          </div>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl border p-4">
            <div className="min-w-0">
              <p className="text-sm font-medium">Lecture en boucle</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                La musique recommence jusqu'à la reprise de l'appel.
              </p>
            </div>
            <Switch
              checked={config.holdMusicLoop}
              onCheckedChange={(v) => patch("holdMusicLoop", v)}
              aria-label="Lecture en boucle"
              className="shrink-0"
            />
          </div>
        </div>
      </div>

      {/* Ligne OVH */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Ligne OVH</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Le numéro que vos clients composent. Il permet à la passerelle vocale de retrouver votre
          entreprise et d'appliquer vos réglages à chaque appel.
        </p>
        <div className="mt-4">
          <label htmlFor="tel-ovh" className="text-sm font-medium">
            Numéro OVH de la ligne
          </label>
          <div className="mt-1.5">
            <Input
              id="tel-ovh"
              placeholder="01 85 09 91 15"
              value={config.ovhNumber}
              onChange={(e) => patch("ovhNumber", e.target.value)}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Format libre : 01 85 09 91 15, +33 1 85 09 91 15 ou 0033 1 85 09 91 15 sont acceptés.
          </p>
        </div>
      </div>

      {/* Mode d'accueil */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Mode d'accueil</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Quand l'agent IA décroche sur votre ligne dédiée. Ce numéro peut devenir votre standard,
          ou recevoir les appels de votre standard existant grâce à un renvoi configuré chez votre
          opérateur actuel.
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {(
            [
              { value: "always", label: "Toujours", description: "L'IA décroche à chaque appel." },
              {
                value: "overflow",
                label: "Débordement",
                description: "L'IA décroche seulement si personne ne répond.",
              },
              {
                value: "off_hours",
                label: "Hors horaires",
                description: "L'IA décroche uniquement en dehors des horaires.",
              },
            ] as const
          ).map((mode) => (
            <button
              key={mode.value}
              type="button"
              onClick={() => patch("answerMode", mode.value)}
              className={`rounded-xl border p-3 text-left ${
                config.answerMode === mode.value ? "border-primary bg-primary/5" : ""
              }`}
            >
              <p className="text-sm font-semibold">{mode.label}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{mode.description}</p>
            </button>
          ))}
        </div>

        {config.answerMode === "overflow" ? (
          <div className="mt-4">
            <span className="text-sm font-medium">Délai avant débordement</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {[10, 20, 30, 45].map((seconds) => (
                <Button
                  key={seconds}
                  type="button"
                  size="sm"
                  variant={config.overflowSeconds === seconds ? "default" : "outline"}
                  onClick={() => patch("overflowSeconds", seconds)}
                >
                  {seconds} s
                </Button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Votre ligne habituelle sonne pendant cette durée avant que l'appel soit renvoyé vers
              l'IA. Le renvoi se configure chez votre opérateur actuel (renvoi sur non-réponse).
            </p>
          </div>
        ) : null}

        {config.answerMode === "off_hours" ? (
          <p className="mt-4 rounded-xl bg-secondary/50 p-3 text-xs text-muted-foreground">
            Les horaires d'ouverture se règlent dans l'onglet Horaires. Chez votre opérateur actuel,
            configurez un renvoi conditionnel vers votre numéro AlloClient en dehors de ces
            horaires.
          </p>
        ) : null}
      </div>

      {/* Transfert et hors horaires */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Transfert et indisponibilité</h2>

        <div className="mt-4">
          <label htmlFor="tel-transfer" className="text-sm font-medium">
            Numéro de transfert vers un humain
          </label>
          <div className="mt-1.5">
            <Input
              id="tel-transfer"
              placeholder="+33 1 23 45 67 89"
              value={config.transferNumber}
              onChange={(e) => patch("transferNumber", e.target.value)}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Les réclamations sensibles et les demandes explicites sont transférées vers ce numéro.
          </p>
          <p className="mt-1.5 rounded-xl bg-secondary/50 p-3 text-xs text-muted-foreground">
            Attention : ce numéro ne doit pas être renvoyé lui-même vers votre ligne AlloClient,
            sinon l'appel tournerait en boucle entre l'IA et le transfert.
          </p>
        </div>

        <div className="mt-4">
          <label htmlFor="tel-fallback" className="text-sm font-medium">
            Numéro de secours si l'IA est indisponible
          </label>
          <div className="mt-1.5">
            <Input
              id="tel-fallback"
              placeholder="+33 6 12 34 56 78"
              value={config.fallbackNumber}
              onChange={(e) => patch("fallbackNumber", e.target.value)}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Si la passerelle ou l'IA ne répond pas, l'appel est renvoyé vers ce numéro (mobile du
            responsable, par exemple). Laissez vide pour basculer sur la messagerie vocale.
          </p>
        </div>

        <MessageField
          label="Message en dehors des horaires"
          id="tel-afterhours"
          value={config.afterHoursMessage}
          listening={listening === "afterhours"}
          onChange={(v) => patch("afterHoursMessage", v)}
          onListen={() => void listen("afterhours", config.afterHoursMessage)}
        />
        <MessageField
          label="Message de la messagerie vocale"
          id="tel-voicemail"
          value={config.voicemailMessage}
          listening={listening === "voicemail"}
          onChange={(v) => patch("voicemailMessage", v)}
          onListen={() => void listen("voicemail", config.voicemailMessage)}
        />
      </div>
    </div>
  );
}

function MessageField({
  label,
  id,
  value,
  listening,
  onChange,
  onListen,
}: {
  label: string;
  id: string;
  value: string;
  listening: boolean;
  onChange: (value: string) => void;
  onListen: () => void;
}) {
  return (
    <div className="mt-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <Button variant="outline" size="sm" onClick={onListen} aria-label={`Écouter : ${label}`}>
          {listening ? <Pause className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}
          {listening ? "Arrêter" : "Écouter"}
        </Button>
      </div>
      <div className="mt-1.5">
        <Textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  );
}

function MusicChoice({
  active,
  label,
  description,
  onSelect,
}: {
  active: boolean;
  label: string;
  description: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`rounded-xl border p-3 text-left transition-colors ${
        active ? "border-primary bg-primary/5" : "hover:bg-muted/50"
      }`}
    >
      <p className="text-sm font-semibold">{label}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </button>
  );
}
