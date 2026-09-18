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
    void load({ data: undefined })
      .then((value) => {
        if (live) {
          setConfig(value);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (live)
          toast.error("Impossible de charger l'agent. Aucun réglage local n'a été importé.");
      });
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
