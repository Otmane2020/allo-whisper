const normalize = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function classifyOutboundHangup(cause, causeText = "") {
  const code = Number(cause);
  const text = normalize(causeText);

  if (code === 17 || /busy|occupe/.test(text)) {
    return {
      type: "busy",
      dbStatus: "occupe",
      message: "Ligne occupée.",
    };
  }
  if (code === 21 || /rejected|reject|refuse|declined|forbidden/.test(text)) {
    return {
      type: "rejected",
      dbStatus: "refuse",
      message: "Appel refusé.",
    };
  }
  if (
    code === 20 ||
    /subscriber absent|absent subscriber|mobile.*off|switched off|power.*off/.test(text)
  ) {
    return {
      type: "phone_off",
      dbStatus: "telephone_eteint",
      message: "Téléphone éteint ou abonné absent.",
    };
  }
  if (
    [18, 27, 38, 41, 44].includes(code) ||
    /no user responding|unreachable|unavailable|not reachable|out of order|network.*out/.test(text)
  ) {
    return {
      type: "unreachable",
      dbStatus: "injoignable",
      message: "Téléphone injoignable.",
    };
  }
  if (code === 19 || /no answer|no response|timeout|timed out/.test(text)) {
    return {
      type: "no_answer",
      dbStatus: "sans_reponse",
      message: "Aucune réponse.",
    };
  }
  if ([1, 3, 22, 28].includes(code) || /unallocated|no route|number changed|invalid number/.test(text)) {
    return {
      type: "failed",
      dbStatus: "echec",
      message: "Numéro invalide ou non attribué.",
    };
  }
  if (code === 16 || /normal clearing/.test(text)) {
    return {
      type: "no_answer",
      dbStatus: "sans_reponse",
      message: "Appel terminé sans réponse.",
    };
  }
  return {
    type: "failed",
    dbStatus: "echec",
    message: causeText ? `Échec opérateur : ${causeText}` : "Échec de l'appel.",
  };
}

export function monitorStatusFromOutcome(type) {
  if (type === "voicemail") return "voicemail";
  if (type === "answered") return "answered";
  if (type === "transferred") return "transferred";
  if (type === "phone_off") return "phone_off";
  if (type === "unreachable") return "unreachable";
  if (type === "busy") return "busy";
  if (type === "rejected") return "rejected";
  if (type === "no_answer") return "no_answer";
  return "ended";
}
