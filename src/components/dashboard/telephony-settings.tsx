import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Clock3, Headphones, Inbox, Layers3, Mic2, Music, Pause, Play, RotateCcw, Save, SlidersHorizontal, Sparkles, Trash2, Upload, Volume2, Waves } from "lucide-react";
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

export type TelephonyAudioSection =
  | "all"
  | "studio"
  | "greeting"
  | "hold"
  | "voicemail";

export function TelephonySettings({
  audioOnly = false,
  audioSection = "all",
  onAudioSectionChange,
}: {
  audioOnly?: boolean;
  audioSection?: TelephonyAudioSection;
  onAudioSectionChange?: (section: Exclude<TelephonyAudioSection, "all">) => void;
} = {}) {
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
  const previewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
    previewTimeoutRef.current = null;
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

  const resolveHoldPreviewUrl = async () => {
    if (config.holdMusicType === "none") return null;
    if (config.holdMusicType === "library") {
      return (
        holdMusicLibrary.find((track) => track.id === config.holdMusicLibraryId)?.url ?? null
      );
    }
    if (!config.holdMusicPath) return null;
    const { data, error } = await supabase.storage
      .from("hold-music")
      .createSignedUrl(config.holdMusicPath, 300);
    if (error) return null;
    return data.signedUrl;
  };

  const previewCompleteMix = async (kind: "greeting" | "hold") => {
    const previewId = `${kind}-mix`;
    if (listening === previewId) {
      stopAudio();
      return;
    }
    stopAudio();
    setListening(previewId);

    const text = kind === "greeting" ? config.greetingMessage : config.holdMessage;
    const mode =
      kind === "greeting"
        ? config.greetingMusicType === "library"
          ? "message_over_music"
          : "message_only"
        : config.holdMixMode;
    const needsMessage = mode !== "music_only";
    const needsMusic = mode !== "message_only";

    const [voiceResult, musicUrl] = await Promise.all([
      needsMessage
        ? preview({ data: { text, voiceGender: config.voiceGender } })
        : Promise.resolve({ ok: true as const, audio: "", message: "" }),
      needsMusic
        ? kind === "greeting"
          ? Promise.resolve(
              holdMusicLibrary.find((track) => track.id === config.greetingMusicLibraryId)?.url ??
                null,
            )
          : resolveHoldPreviewUrl()
        : Promise.resolve(null),
    ]);

    if (needsMessage && !voiceResult.ok) {
      setListening(null);
      toast.error(voiceResult.message);
      return;
    }
    if (needsMusic && !musicUrl) {
      setListening(null);
      toast.error("La musique sélectionnée n'est pas disponible pour l'aperçu.");
      return;
    }

    const stopAfter = (milliseconds: number) => {
      if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
      previewTimeoutRef.current = setTimeout(() => stopAudio(), milliseconds);
    };

    const startMusic = () => {
      if (!musicUrl) return null;
      const music = new Audio(musicUrl);
      music.loop = true;
      music.volume =
        kind === "greeting"
          ? Math.max(0, Math.min(1, config.greetingMusicVolume))
          : Math.max(0, Math.min(1, config.holdMusicVolume));
      libraryAudioRef.current = music;
      void music.play();
      return music;
    };

    const startVoice = () => {
      if (!needsMessage || !voiceResult.audio) return null;
      const voice = new Audio(voiceResult.audio);
      voice.playbackRate = Math.max(1, config.speechRate);
      voice.preservesPitch = true;
      audioRef.current = voice;
      void voice.play();
      return voice;
    };

    if (mode === "message_then_music") {
      const voice = startVoice();
      if (!voice) {
        startMusic();
        stopAfter(7000);
        return;
      }
      voice.onended = () => {
        startMusic();
        stopAfter(6500);
      };
      return;
    }

    if (needsMusic) startMusic();
    const voice = startVoice();
    if (voice) {
      voice.onended = () => stopAfter(kind === "greeting" ? 900 : 4500);
    } else {
      stopAfter(7000);
    }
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

  const audioMeta = {
    all: {
      title: "Studio sonore",
      subtitle: "Accueil, fond musical, mise en attente et messagerie vocale.",
    },
    studio: {
      title: "Studio sonore",
      subtitle: "Choisissez la partie du standard que vous souhaitez régler.",
    },
    greeting: {
      title: "Accueil",
      subtitle: "La première impression de votre standard.",
    },
    hold: {
      title: "Attente",
      subtitle: "Ce que le client entend pendant une mise en attente.",
    },
    voicemail: {
      title: "Messagerie vocale",
      subtitle: "Enregistre un message privé quand personne ne répond.",
    },
  }[audioSection];

  const sectionControl =
    audioSection === "greeting"
      ? {
          enabled: config.greetingEnabled,
          label: "Accueil",
          onChange: (value: boolean) => patch("greetingEnabled", value),
        }
      : audioSection === "hold"
        ? {
            enabled: config.holdEnabled,
            label: "Attente",
            onChange: (value: boolean) => patch("holdEnabled", value),
          }
        : audioSection === "voicemail"
          ? {
              enabled: config.voicemailEnabled,
              label: "Messagerie vocale",
              onChange: (value: boolean) => patch("voicemailEnabled", value),
            }
          : null;

  if (!loaded) {
    return (
      <div className="grid min-h-40 place-items-center rounded-3xl border border-slate-200 bg-white text-sm text-slate-500">
        Chargement de la configuration…
      </div>
    );
  }

  if (audioOnly) {
    return (
      <div className="space-y-3 text-slate-950">
        {audioSection === "all" || audioSection === "studio" ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-100 to-fuchsia-100 text-violet-700">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-slate-950">{audioMeta.title}</p>
              <p className="truncate text-xs text-slate-500">
                {audioMeta.subtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void onReset()} className="h-9 rounded-xl border-slate-200 bg-white text-slate-700">
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Réinitialiser
            </Button>
            <Button type="button" size="sm" disabled={saving} onClick={() => void onSave()} className="h-9 rounded-xl bg-slate-950 px-4 text-white hover:bg-slate-800">
              {saving ? <Clock3 className="mr-1.5 h-3.5 w-3.5 animate-pulse" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
              {saving ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </div>
        ) : null}

        {audioSection === "studio" ? (
          <div className="grid gap-3 md:grid-cols-3">
            {[
              {
                section: "greeting" as const,
                title: "Accueil",
                body: "Message d’accueil, voix, vitesse, démarrage et fond musical.",
                icon: Mic2,
                tone: "border-sky-100 bg-gradient-to-br from-sky-50 to-white text-sky-700",
                enabled: config.greetingEnabled,
                onEnabledChange: (value: boolean) => patch("greetingEnabled", value),
              },
              {
                section: "hold" as const,
                title: "Attente",
                body: "Message, mixage, bibliothèque musicale, volume et boucle.",
                icon: Layers3,
                tone: "border-amber-100 bg-gradient-to-br from-amber-50 to-white text-amber-700",
                enabled: config.holdEnabled,
                onEnabledChange: (value: boolean) => patch("holdEnabled", value),
              },
              {
                section: "voicemail" as const,
                title: "Messagerie vocale",
                body: "Messagerie AlloClient après non-réponse. Le répondeur OVH reste désactivé.",
                icon: Inbox,
                tone: "border-rose-100 bg-gradient-to-br from-rose-50 to-white text-rose-700",
                enabled: config.voicemailEnabled,
                onEnabledChange: (value: boolean) => patch("voicemailEnabled", value),
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.section}
                  className={`rounded-3xl border p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${item.tone}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white shadow-sm">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-600">
                        {item.enabled ? "Activé" : "Désactivé"}
                      </span>
                      <Switch
                        checked={item.enabled}
                        onCheckedChange={item.onEnabledChange}
                        aria-label={`${item.enabled ? "Désactiver" : "Activer"} ${item.title}`}
                      />
                    </div>
                  </div>
                  <p className="mt-4 font-display text-base font-bold text-slate-950">{item.title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{item.body}</p>
                  <button
                    type="button"
                    onClick={() => onAudioSectionChange?.(item.section)}
                    className="mt-4 text-xs font-semibold underline-offset-4 hover:underline"
                  >
                    Ouvrir →
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}

        {audioSection !== "all" && audioSection !== "studio" && sectionControl ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-slate-950">{audioMeta.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{audioMeta.subtitle}</p>
              </div>
              <div className="ml-2 flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                <span className={`h-2 w-2 rounded-full ${sectionControl.enabled ? "bg-emerald-500" : "bg-slate-300"}`} />
                <span className="text-[11px] font-semibold text-slate-600">
                  {sectionControl.enabled ? "Activé" : "Désactivé"}
                </span>
                <Switch
                  checked={sectionControl.enabled}
                  onCheckedChange={sectionControl.onChange}
                  aria-label={`${sectionControl.enabled ? "Désactiver" : "Activer"} ${sectionControl.label}`}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {audioSection === "greeting" || audioSection === "hold" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!sectionControl.enabled}
                  onClick={() => void previewCompleteMix(audioSection)}
                  className="h-9 rounded-xl border-slate-200 bg-white text-slate-700"
                >
                  {listening === `${audioSection}-mix` ? (
                    <Pause className="mr-1.5 h-3.5 w-3.5" />
                  ) : (
                    <Headphones className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {listening === `${audioSection}-mix` ? "Arrêter" : "Aperçu"}
                </Button>
              ) : null}
              <Button type="button" variant="outline" size="sm" onClick={() => void onReset()} className="h-9 rounded-xl border-slate-200 bg-white text-slate-700">
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Réinitialiser
              </Button>
              <Button type="button" size="sm" disabled={saving} onClick={() => void onSave()} className="h-9 rounded-xl bg-slate-950 px-4 text-white hover:bg-slate-800">
                {saving ? <Clock3 className="mr-1.5 h-3.5 w-3.5 animate-pulse" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
                {saving ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </div>
        ) : null}

        <div className={audioSection === "all" ? "grid gap-3 xl:grid-cols-2" : "grid gap-3"}>
          {audioSection === "all" || audioSection === "greeting" ? (
          <section className="overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-sm">
            {audioSection === "all" ? (
            <div className="flex items-center justify-between gap-3 border-b border-sky-100 bg-gradient-to-r from-sky-50 via-white to-cyan-50 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-100 text-sky-700">
                  <Mic2 className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-950">Accueil personnalisé</h2>
                  <p className="text-[11px] text-slate-500">{config.greetingEnabled ? "Activé" : "Désactivé : message d’accueil standard, sans musique."}</p>
                </div>
                <Switch checked={config.greetingEnabled} onCheckedChange={(v) => patch("greetingEnabled", v)} aria-label="Activer l’accueil personnalisé" />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void previewCompleteMix("greeting")}
                className="h-8 rounded-xl border-sky-200 bg-white px-2.5 text-xs text-sky-700 hover:bg-sky-50"
              >
                {listening === "greeting-mix" ? <Pause className="mr-1.5 h-3.5 w-3.5" /> : <Headphones className="mr-1.5 h-3.5 w-3.5" />}
                {listening === "greeting-mix" ? "Arrêter" : "Aperçu"}
              </Button>
            </div>
            ) : null}

            <div className={`space-y-4 p-4 ${config.greetingEnabled ? "" : "pointer-events-none opacity-40"}`}>
              <MessageField
                label="Message d'accueil"
                id="tel-greeting-compact"
                value={config.greetingMessage}
                listening={listening === "greeting"}
                onChange={(v) => patch("greetingMessage", v)}
                onListen={() => void listen("greeting", config.greetingMessage)}
              />

              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Voix</p>
                  <Select value={config.voiceGender} onValueChange={(v) => patch("voiceGender", v as TelephonyConfig["voiceGender"])}>
                    <SelectTrigger className="mt-2 h-9 border-slate-200 bg-white text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="femme">Féminine</SelectItem>
                      <SelectItem value="homme">Masculine</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Démarrage</p>
                  <Select
                    value={String(config.responseDelaySeconds)}
                    onValueChange={(value) => patch("responseDelaySeconds", Number(value) as TelephonyConfig["responseDelaySeconds"])}
                  >
                    <SelectTrigger className="mt-2 h-9 border-slate-200 bg-white text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Immédiat</SelectItem>
                      <SelectItem value="5">5 secondes</SelectItem>
                      <SelectItem value="10">10 secondes</SelectItem>
                      <SelectItem value="15">15 secondes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Vitesse</p>
                    <span className="text-xs font-semibold text-slate-700">{config.speechRate.toFixed(2)}×</span>
                  </div>
                  <Slider
                    className="mt-4"
                    value={[config.speechRate]}
                    min={1}
                    max={1.3}
                    step={0.01}
                    onValueChange={([v]) => patch("speechRate", v ?? 1)}
                    aria-label="Vitesse de parole"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-violet-100 bg-violet-50/55 p-3">
                <div className="flex items-center gap-2">
                  <Waves className="h-4 w-4 text-violet-600" />
                  <p className="text-xs font-bold text-slate-900">Fond musical d'accueil</p>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => patch("greetingMusicType", "none")}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${config.greetingMusicType === "none" ? "border-violet-300 bg-white font-semibold text-violet-800 shadow-sm" : "border-violet-100 bg-white/70 text-slate-600 hover:bg-white"}`}
                  >
                    Voix seule
                  </button>
                  {holdMusicLibrary.map((track) => {
                    const active = config.greetingMusicType === "library" && config.greetingMusicLibraryId === track.id;
                    return (
                      <div key={`compact-greeting-${track.id}`} className={`flex items-center rounded-xl border bg-white ${active ? "border-violet-300 shadow-sm" : "border-violet-100"}`}>
                        <button
                          type="button"
                          className={`min-w-0 flex-1 px-3 py-2 text-left text-xs ${active ? "font-semibold text-violet-800" : "text-slate-600"}`}
                          onClick={() => {
                            patch("greetingMusicType", "library");
                            patch("greetingMusicLibraryId", track.id);
                          }}
                        >
                          <span className="block truncate">{track.label}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLibraryTrack(`compact-greeting-${track.id}`, track.url)}
                          className="mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg text-violet-600 hover:bg-violet-50"
                          aria-label={`Écouter ${track.label}`}
                        >
                          {playingLibrary === `compact-greeting-${track.id}` ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
                {config.greetingMusicType === "library" ? (
                  <div className="mt-3 flex items-center gap-3">
                    <Volume2 className="h-4 w-4 shrink-0 text-violet-600" />
                    <Slider
                      className="flex-1"
                      value={[config.greetingMusicVolume]}
                      min={0.05}
                      max={0.45}
                      step={0.01}
                      onValueChange={([v]) => patch("greetingMusicVolume", v ?? 0.18)}
                      aria-label="Volume du fond musical"
                    />
                    <span className="w-10 text-right text-xs font-semibold text-violet-700">{Math.round(config.greetingMusicVolume * 100)}%</span>
                  </div>
                ) : null}
              </div>
            </div>
          </section>
          ) : null}

          {audioSection === "all" || audioSection === "hold" ? (
          <section className="overflow-hidden rounded-3xl border border-amber-100 bg-white shadow-sm">
            {audioSection === "all" ? (
            <div className="flex items-center justify-between gap-3 border-b border-amber-100 bg-gradient-to-r from-amber-50 via-white to-orange-50 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-100 text-amber-700">
                  <Layers3 className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-950">Musique et message d’attente</h2>
                  <p className="text-[11px] text-slate-500">{config.holdEnabled ? "Activé" : "Désactivé : silence pendant l’attente."}</p>
                </div>
                <Switch checked={config.holdEnabled} onCheckedChange={(v) => patch("holdEnabled", v)} aria-label="Activer l’attente sonore" />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void previewCompleteMix("hold")}
                className="h-8 rounded-xl border-amber-200 bg-white px-2.5 text-xs text-amber-700 hover:bg-amber-50"
              >
                {listening === "hold-mix" ? <Pause className="mr-1.5 h-3.5 w-3.5" /> : <Headphones className="mr-1.5 h-3.5 w-3.5" />}
                {listening === "hold-mix" ? "Arrêter" : "Aperçu"}
              </Button>
            </div>
            ) : null}
            <div className={`space-y-4 p-4 ${config.holdEnabled ? "" : "pointer-events-none opacity-40"}`}>
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-amber-600" />
                  <p className="text-xs font-bold text-slate-900">Mixage</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ["message_over_music", "Voix + musique"],
                    ["message_then_music", "Voix puis musique"],
                    ["music_only", "Musique seule"],
                    ["message_only", "Message seul"],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => patch("holdMixMode", value)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition ${config.holdMixMode === value ? "border-amber-300 bg-amber-50 font-semibold text-amber-900 shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {config.holdMixMode !== "music_only" ? (
                <MessageField
                  label="Message d'attente"
                  id="tel-hold-compact"
                  value={config.holdMessage}
                  listening={listening === "hold"}
                  onChange={(v) => patch("holdMessage", v)}
                  onListen={() => void listen("hold", config.holdMessage)}
                />
              ) : null}

              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/55 p-3">
                <div className="flex items-center gap-2">
                  <Music className="h-4 w-4 text-emerald-600" />
                  <p className="text-xs font-bold text-slate-900">Musique d'attente</p>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => patch("holdMusicType", "none")}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${config.holdMusicType === "none" ? "border-emerald-300 bg-white font-semibold text-emerald-800 shadow-sm" : "border-emerald-100 bg-white/70 text-slate-600 hover:bg-white"}`}
                  >
                    Sans musique
                  </button>
                  {holdMusicLibrary.map((track) => {
                    const active = config.holdMusicType === "library" && config.holdMusicLibraryId === track.id;
                    return (
                      <div key={`compact-hold-${track.id}`} className={`flex items-center rounded-xl border bg-white ${active ? "border-emerald-300 shadow-sm" : "border-emerald-100"}`}>
                        <button
                          type="button"
                          className={`min-w-0 flex-1 px-3 py-2 text-left text-xs ${active ? "font-semibold text-emerald-800" : "text-slate-600"}`}
                          onClick={() => {
                            patch("holdMusicType", "library");
                            patch("holdMusicLibraryId", track.id);
                          }}
                        >
                          <span className="block truncate">{track.label}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLibraryTrack(`compact-hold-${track.id}`, track.url)}
                          className="mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg text-emerald-600 hover:bg-emerald-50"
                          aria-label={`Écouter ${track.label}`}
                        >
                          {playingLibrary === `compact-hold-${track.id}` ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 rounded-xl border border-dashed border-emerald-200 bg-white/75 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800">Votre musique</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {config.holdMusicType === "custom" && config.holdMusicPath
                          ? config.holdMusicPath.split("/").pop()
                          : "MP3 ou WAV · 10 Mo max · 5 min max"}
                      </p>
                    </div>
                    {config.holdMusicType === "custom" && config.holdMusicPath ? (
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-rose-600" onClick={() => void onDeleteCustom()}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploading}
                        onClick={() => fileInputRef.current?.click()}
                        className="h-8 rounded-xl border-emerald-200 bg-white px-2.5 text-xs text-emerald-700 hover:bg-emerald-50"
                      >
                        <Upload className="mr-1.5 h-3.5 w-3.5" />
                        {uploading ? "Import…" : "Importer"}
                      </Button>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp3,.wav,audio/mpeg,audio/wav"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void onUpload(file);
                    }}
                  />
                </div>

                {config.holdMusicType !== "none" ? (
                  <div className="mt-3 flex items-center gap-3">
                    <Volume2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <Slider
                      className="flex-1"
                      value={[config.holdMusicVolume]}
                      min={0}
                      max={1}
                      step={0.05}
                      onValueChange={([v]) => patch("holdMusicVolume", v ?? 0.35)}
                      aria-label="Volume de la musique d'attente"
                    />
                    <span className="w-10 text-right text-xs font-semibold text-emerald-700">{Math.round(config.holdMusicVolume * 100)}%</span>
                  </div>
                ) : null}
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Boucle</p>
                    <p className="text-[11px] text-slate-500">Continue jusqu'à la reprise.</p>
                  </div>
                  <Switch checked={config.holdMusicLoop} onCheckedChange={(v) => patch("holdMusicLoop", v)} />
                </div>
                {config.holdMixMode !== "music_only" ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-semibold text-slate-800">Répéter le message</p>
                    <Select
                      value={String(config.holdMessageRepeatSeconds)}
                      onValueChange={(value) => patch("holdMessageRepeatSeconds", Number(value) as TelephonyConfig["holdMessageRepeatSeconds"])}
                    >
                      <SelectTrigger className="mt-2 h-8 border-slate-200 bg-white text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">Jamais</SelectItem>
                        <SelectItem value="15">Toutes les 15 s</SelectItem>
                        <SelectItem value="30">Toutes les 30 s</SelectItem>
                        <SelectItem value="60">Toutes les 60 s</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
              </div>
            </div>
          </section>
          ) : null}
        </div>

        {audioSection === "all" || audioSection === "voicemail" ? (
        <section className="overflow-hidden rounded-3xl border border-rose-100 bg-white shadow-sm">
          {audioSection === "all" ? (
          <div className="flex items-center justify-between gap-3 border-b border-rose-100 bg-gradient-to-r from-rose-50 via-white to-pink-50 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-100 text-rose-700"><Inbox className="h-4.5 w-4.5" /></span>
              <div><h2 className="text-sm font-bold text-slate-950">Messagerie vocale</h2><p className="text-[11px] text-slate-500">{config.voicemailEnabled ? "Activée" : "Désactivée"}</p></div>
            </div>
            <Switch checked={config.voicemailEnabled} onCheckedChange={(v) => patch("voicemailEnabled", v)} aria-label="Activer la messagerie vocale" />
          </div>
          ) : null}
          <div className={`grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_180px] ${config.voicemailEnabled ? "" : "pointer-events-none opacity-40"}`}>
              <MessageField label="Annonce avant l’enregistrement" id="tel-voicemail-compact" value={config.voicemailMessage} listening={listening === "voicemail"} onChange={(v) => patch("voicemailMessage", v)} onListen={() => void listen("voicemail", config.voicemailMessage)} />
              <div className="self-end rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Durée maximale</p>
                <Select value={String(config.voicemailMaxSeconds)} onValueChange={(v) => patch("voicemailMaxSeconds", Number(v) as TelephonyConfig["voicemailMaxSeconds"])}>
                  <SelectTrigger className="mt-2 h-9 border-slate-200 bg-white text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="30">30 secondes</SelectItem><SelectItem value="60">1 minute</SelectItem><SelectItem value="120">2 minutes</SelectItem><SelectItem value="180">3 minutes</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
        </section>
        ) : null}

        {audioSection !== "studio" ? (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/80 px-3 py-2 text-xs text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            Les changements prennent effet sur les prochains appels après « Enregistrer ».
          </div>
        ) : null}
      </div>
    );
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

      {/* Message entendu par vos clients */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Accueil téléphonique</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Personnalisez simplement la voix et le premier message entendu lors d'un appel.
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

        <div className="mt-6 rounded-2xl border bg-secondary/25 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Waves className="h-4 w-4 text-primary" />
                <h3 className="font-display font-semibold">Fond musical de l'accueil</h3>
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Faites entendre votre identité sonore sous le message d'accueil, puis la musique
                s'arrête dès que la conversation commence.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void previewCompleteMix("greeting")}
            >
              {listening === "greeting-mix" ? (
                <Pause className="mr-2 h-4 w-4" />
              ) : (
                <Headphones className="mr-2 h-4 w-4" />
              )}
              {listening === "greeting-mix" ? "Arrêter" : "Écouter le rendu"}
            </Button>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <MusicChoice
              active={config.greetingMusicType === "none"}
              label="Voix seule"
              description="Aucun fond musical pendant l'accueil."
              onSelect={() => patch("greetingMusicType", "none")}
            />
            {holdMusicLibrary.map((track) => (
              <div
                key={`greeting-${track.id}`}
                className={`flex items-center gap-2 rounded-xl border p-3 ${
                  config.greetingMusicType === "library" &&
                  config.greetingMusicLibraryId === track.id
                    ? "border-primary bg-primary/5"
                    : ""
                }`}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    patch("greetingMusicType", "library");
                    patch("greetingMusicLibraryId", track.id);
                  }}
                >
                  <p className="truncate text-sm font-semibold">{track.label}</p>
                  <p className="truncate text-xs text-muted-foreground">{track.description}</p>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Écouter ${track.label}`}
                  onClick={() => toggleLibraryTrack(`greeting-${track.id}`, track.url)}
                >
                  {playingLibrary === `greeting-${track.id}` ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </Button>
              </div>
            ))}
          </div>

          {config.greetingMusicType === "library" ? (
            <div className="mt-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                <span className="text-sm font-medium">Volume sous la voix</span>
                <span className="text-sm text-muted-foreground">
                  {Math.round(config.greetingMusicVolume * 100)} %
                </span>
              </div>
              <Slider
                className="mt-3"
                value={[config.greetingMusicVolume]}
                min={0.05}
                max={0.45}
                step={0.01}
                onValueChange={([v]) => patch("greetingMusicVolume", v ?? 0.18)}
                aria-label="Volume du fond musical de l'accueil"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                15 à 25 % est généralement confortable : la voix reste prioritaire.
              </p>
            </div>
          ) : null}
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

      {/* Pendant l'attente */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Attente et musique</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Construisez l'attente comme sur un standard professionnel : voix sur musique, voix puis
          musique, musique seule ou message seul.
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {(
            [
              {
                value: "message_over_music",
                label: "Message sur musique",
                description: "La musique démarre doucement et reste sous la voix.",
              },
              {
                value: "message_then_music",
                label: "Message puis musique",
                description: "Le message est entendu seul, puis la musique prend le relais.",
              },
              {
                value: "music_only",
                label: "Musique seule",
                description: "Aucune annonce vocale pendant l'attente.",
              },
              {
                value: "message_only",
                label: "Message seul",
                description: "Aucune musique pendant le transfert.",
              },
            ] as const
          ).map((mode) => (
            <button
              key={mode.value}
              type="button"
              onClick={() => patch("holdMixMode", mode.value)}
              className={`rounded-xl border p-3 text-left transition-colors ${
                config.holdMixMode === mode.value ? "border-primary bg-primary/5" : "hover:bg-muted/50"
              }`}
            >
              <div className="flex items-center gap-2">
                <Layers3 className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold">{mode.label}</p>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{mode.description}</p>
            </button>
          ))}
        </div>

        {config.holdMixMode !== "music_only" ? (
        <MessageField
          label="Message d'attente"
          id="tel-hold"
          value={config.holdMessage}
          listening={listening === "hold"}
          onChange={(v) => patch("holdMessage", v)}
          onListen={() => void listen("hold", config.holdMessage)}
        />
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-secondary/40 p-3">
          <div>
            <p className="text-sm font-medium">Aperçu complet de l'attente</p>
            <p className="text-xs text-muted-foreground">
              Écoutez la voix, la musique et les volumes tels qu'ils seront combinés.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={() => void previewCompleteMix("hold")}>
            {listening === "hold-mix" ? (
              <Pause className="mr-2 h-4 w-4" />
            ) : (
              <Headphones className="mr-2 h-4 w-4" />
            )}
            {listening === "hold-mix" ? "Arrêter" : "Écouter le rendu"}
          </Button>
        </div>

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
                  <p className="truncate text-xs text-muted-foreground">{track.description}</p>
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
          {config.holdMixMode !== "music_only" ? (
            <div className="mt-3 rounded-xl border p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium">Répéter le message d'attente</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Optionnel : rappelle au client qu'un conseiller est recherché.
                  </p>
                </div>
                <Select
                  value={String(config.holdMessageRepeatSeconds)}
                  onValueChange={(value) =>
                    patch(
                      "holdMessageRepeatSeconds",
                      Number(value) as TelephonyConfig["holdMessageRepeatSeconds"],
                    )
                  }
                >
                  <SelectTrigger className="w-full sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Ne pas répéter</SelectItem>
                    <SelectItem value="15">Toutes les 15 s</SelectItem>
                    <SelectItem value="30">Toutes les 30 s</SelectItem>
                    <SelectItem value="60">Toutes les 60 s</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Votre numéro AlloClient */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Votre ligne téléphonique</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Le numéro que vos clients composent. Il permet à la passerelle vocale de retrouver votre
          entreprise et d'appliquer vos réglages à chaque appel.
        </p>
        <div className="mt-4">
          <label htmlFor="tel-line" className="text-sm font-medium">
            Numéro attribué à votre accueil
          </label>
          <div className="mt-1.5">
            <Input
              id="tel-line"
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

      {/* Quand l'agent doit répondre */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Mode d'accueil</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choisissez si votre agent répond toujours, seulement quand vous êtes occupé ou uniquement en dehors de vos horaires.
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
        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="flex items-center justify-between rounded-xl border bg-secondary/25 p-3">
            <div><p className="text-sm font-medium">Activer la messagerie</p><p className="text-xs text-muted-foreground">Enregistre dans AlloClient après indisponibilité, jamais directement chez OVH.</p></div>
            <Switch checked={config.voicemailEnabled} onCheckedChange={(v) => patch("voicemailEnabled", v)} />
          </div>
          <Select value={String(config.voicemailMaxSeconds)} onValueChange={(v) => patch("voicemailMaxSeconds", Number(v) as TelephonyConfig["voicemailMaxSeconds"])}>
            <SelectTrigger aria-label="Durée maximale du message"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="30">30 secondes</SelectItem><SelectItem value="60">1 minute</SelectItem><SelectItem value="120">2 minutes</SelectItem><SelectItem value="180">3 minutes</SelectItem></SelectContent>
          </Select>
        </div>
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
