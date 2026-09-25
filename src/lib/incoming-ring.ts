// Sonnerie d'appel entrant générée localement (double tonalité type téléphone
// de bureau) + notification système. Aucune dépendance, aucun fichier audio.

export function startIncomingRing(): () => void {
  let ctx: AudioContext | null = null;
  let timer: number | null = null;
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    ctx = new Ctx();
  } catch {
    ctx = null;
  }

  const burst = () => {
    if (!ctx) return;
    void ctx.resume?.();
    const now = ctx.currentTime;
    // Deux salves de 0,4 s séparées de 0,2 s (rythme européen « dring-dring »).
    for (const offset of [0, 0.6]) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now + offset);
      gain.gain.linearRampToValueAtTime(0.18, now + offset + 0.02);
      gain.gain.setValueAtTime(0.18, now + offset + 0.38);
      gain.gain.linearRampToValueAtTime(0, now + offset + 0.4);
      gain.connect(ctx.destination);
      for (const freq of [440, 480]) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        osc.connect(gain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.42);
      }
    }
    try {
      navigator.vibrate?.([400, 200, 400]);
    } catch {}
  };

  burst();
  timer = window.setInterval(burst, 3000);

  const originalTitle = document.title;
  let flip = false;
  const titleTimer = window.setInterval(() => {
    flip = !flip;
    document.title = flip ? "📞 Appel entrant…" : originalTitle;
  }, 1000);

  return () => {
    if (timer !== null) window.clearInterval(timer);
    window.clearInterval(titleTimer);
    document.title = originalTitle;
    try {
      void ctx?.close();
    } catch {}
  };
}

export function requestCallNotificationPermission() {
  try {
    if ("Notification" in window && Notification.permission === "default") {
      void Notification.requestPermission();
    }
  } catch {}
}

export function showIncomingCallNotification(from: string, onClick: () => void) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return null;
    const n = new Notification("Appel entrant — AlloClient", {
      body: from ? `De ${from}` : "Numéro masqué",
      tag: "alloclient-incoming-call",
      requireInteraction: true,
    } as NotificationOptions);
    n.onclick = () => {
      window.focus();
      onClick();
      n.close();
    };
    return n;
  } catch {
    return null;
  }
}

// Tonalité de retour d'appel (France : 440 Hz, 1,5 s / 3,5 s) jouée pendant
// qu'un appel sortant sonne chez le correspondant.
export function startRingback(): () => void {
  let ctx: AudioContext | null = null;
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    ctx = new Ctx();
  } catch {
    return () => {};
  }
  const tone = () => {
    if (!ctx) return;
    void ctx.resume?.();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
    gain.gain.setValueAtTime(0.12, now + 1.48);
    gain.gain.linearRampToValueAtTime(0, now + 1.5);
    gain.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.frequency.value = 440;
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 1.52);
  };
  tone();
  const timer = window.setInterval(tone, 5000);
  return () => {
    window.clearInterval(timer);
    try { void ctx?.close(); } catch {}
  };
}
