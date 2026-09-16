import { useCallback, useEffect, useState } from "react";

import { type AgentConfig, createDefaultAgentConfig } from "@/lib/demo-data";

const STORAGE_KEY = "alloclient.agent-config.v1";

let current: AgentConfig = createDefaultAgentConfig();
let hydrated = false;
const listeners = new Set<(config: AgentConfig) => void>();

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) current = { ...createDefaultAgentConfig(), ...(JSON.parse(raw) as Partial<AgentConfig>) };
  } catch {
    /* configuration illisible : on garde les valeurs par défaut */
  }
}

function emit() {
  listeners.forEach((listener) => listener(current));
}

export function useAgentConfig() {
  const [config, setConfig] = useState<AgentConfig>(current);

  useEffect(() => {
    hydrate();
    setConfig(current);
    listeners.add(setConfig);
    return () => {
      listeners.delete(setConfig);
    };
  }, []);

  const update = useCallback(<K extends keyof AgentConfig>(key: K, value: AgentConfig[K]) => {
    current = { ...current, [key]: value };
    emit();
  }, []);

  const replace = useCallback((next: AgentConfig) => {
    current = next;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    }
    emit();
  }, []);

  const save = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    }
  }, []);

  const reset = useCallback(() => {
    current = createDefaultAgentConfig();
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
    emit();
  }, []);

  return { config, update, replace, save, reset };
}
