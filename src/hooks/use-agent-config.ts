import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { type AgentConfig } from "@/lib/demo-data";
import { emptyAgentConfig, getAgentSettings, saveAgentSettings } from "@/lib/agent.functions";
export function useAgentConfig() {
  const load = useServerFn(getAgentSettings);
  const persist = useServerFn(saveAgentSettings);
  const [config, setConfig] = useState<AgentConfig>(emptyAgentConfig);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let live = true;
    const restore = async () => {
      // Retry once on transient session refresh / network failures, but never
      // replace existing server-side settings with browser-local defaults.
      for (let attempt = 0; attempt < 2 && live; attempt++) {
        try {
          const value = await load({ data: undefined });
          if (live) {
            setConfig(value);
            setLoaded(true);
          }
          return;
        } catch (error) {
          if (!live) return;
          if (attempt === 0) {
            await new Promise<void>((resolve) => setTimeout(resolve, 450));
            continue;
          }
          console.error("[agent] Impossible de charger les réglages", error);
          toast.error("Impossible de charger l'agent. Vérifiez votre connexion et réessayez.");
        }
      }
    };
    void restore();
    return () => {
      live = false;
    };
  }, [load]);
  const update = useCallback(<K extends keyof AgentConfig>(key: K, value: AgentConfig[K]) => {
    setConfig((current) => ({ ...current, [key]: value }));
  }, []);
  const write = useCallback(
    async (next: AgentConfig) => {
      if (!loaded) throw new Error("Attendez le chargement des réglages.");
      setSaving(true);
      try {
        const result = await persist({ data: next });
        setConfig(result);
      } finally {
        setSaving(false);
      }
    },
    [loaded, persist],
  );
  const save = useCallback(() => write(config), [config, write]);
  const reset = useCallback(() => write(emptyAgentConfig()), [write]);
  const replace = useCallback((next: AgentConfig) => write(next), [write]);
  return { config, update, replace, save, reset, loaded, saving };
}
