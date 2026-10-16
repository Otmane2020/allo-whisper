import { buildCallReport, type CallReport, type StoredCallOutcome } from "./call-report.ts";

export type CallMailMode = "off" | "per_call" | "daily";
export type CallMailSettings = {
  mode: CallMailMode;
  recipients: string[];
  dailyHour: number;
};

export type CallMailRow = {
  call_sid: string;
  from_number: string | null;
  direction: string;
  started_at: string;
  duration_seconds: number | null;
  status: string;
  summary: string | null;
  report: CallReport;
};

const paris = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris", year: "numeric", month: "2-digit",
  day: "2-digit", hour: "2-digit", hourCycle: "h23",
});
const dayFormatter = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric",
});
const dateTimeFormatter = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
});

export function parisParts(date: Date): { day: string; hour: number } {
  const parts = Object.fromEntries(paris.formatToParts(date)
    .filter(p => p.type !== "literal").map(p => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

export function priorParisDay(date: Date): string {
  const { day } = parisParts(date);
  const utc = new Date(day + "T12:00:00Z");
  utc.setUTCDate(utc.getUTCDate() - 1);
  return utc.toISOString().slice(0, 10);
}

export function isDailyDue(hour: number, now: Date): boolean {
  return Number.isInteger(hour) && hour >= 0 && hour <= 23 && parisParts(now).hour >= hour;
}

export function isOnParisDay(isoDate: string, day: string): boolean {
  const date = new Date(isoDate);
  return !Number.isNaN(date.getTime()) && parisParts(date).day === day;
}

export const htmlEscape = (x: unknown): string => String(x ?? "")
  .replace(/[&<>"']/g, x => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[x]!);

function excerpt(text: string | null | undefined, max = 220) {
  return String(text ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function maskedCaller(phone: string | null): string {
  const digits = String(phone ?? "").replace(/\D/g, "");
  return digits.length >= 4 ? "•••• " + digits.slice(-4) : "Non indiqué";
}

export function makeReportMailRow(
  row: Omit<CallMailRow, "report">,
  outcome: StoredCallOutcome | null,
  transcript: { role: string; content: string }[] = [],
): CallMailRow {
  return {
    ...row,
    report: buildCallReport({
      status: row.status,
      summary: row.summary ?? "",
      transcript,
      outcome,
    }),
  };
}

const cell = (content: unknown) =>
  '<td style="padding:10px;border-bottom:1px solid #e5e7eb;vertical-align:top;font-size:13px">' +
  htmlEscape(content) + "</td>";

function linkForCall(callSid: string): string {
  return "https://alloclient.fr/dashboard/appels?appel=" + encodeURIComponent(callSid);
}

function htmlTable(rows: CallMailRow[]): string {
  const header = ["Heure", "Appel", "Demande", "Résultat", "Actions", "À traiter"].map(x =>
    '<th style="text-align:left;padding:10px;border-bottom:2px solid #e5e7eb;font-size:12px">' + x + '</th>').join("");
  const body = rows.map(row => {
    const date = dateTimeFormatter.format(new Date(row.started_at));
    const needsAttention = row.report.needsAttention || row.report.actionsFailed.length > 0;
    const status = row.report.availability === "ready" ? row.report.outcome
      : "Compte rendu partiel — " + (excerpt(row.summary, 180) || "détails non disponibles");
    const actions = row.report.actionsDone.join(" · ") || "Aucune action confirmée";
    const problems = needsAttention ? row.report.nextSteps.concat(row.report.actionsFailed).join(" · ") : "—";
    const callUrl = htmlEscape(linkForCall(row.call_sid));
    return "<tr>" + cell(date) +
      '<td style="padding:10px;border-bottom:1px solid #e5e7eb"><a href="' + callUrl +
      '" style="color:#096c54">Voir l’appel</a><br><small>' + htmlEscape(maskedCaller(row.from_number)) +
      "</small></td>" +
      cell(excerpt(row.report.request, 220) || "Non précisée") +
      cell(excerpt(status, 220)) + cell(excerpt(actions, 220)) +
      cell(excerpt(problems, 220)) + "</tr>";
  }).join("");
  return '<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif"><thead><tr>' +
    header + '</tr></thead><tbody>' + body + "</tbody></table></div>";
}

export function renderCallMail(row: CallMailRow) {
  const when = dateTimeFormatter.format(new Date(row.started_at));
  const duration = row.duration_seconds == null ? "Non indiquée" : row.duration_seconds + " s";
  return {
    subject: "AlloClient · compte rendu du " + when,
    html: '<div style="font-family:Arial,sans-serif;max-width:850px;margin:auto;color:#182722">' +
      "<h2>Compte rendu d’appel</h2><p>Appel du " + htmlEscape(when) +
      " (heure de Paris) · durée " + htmlEscape(duration) + ".</p>" +
      htmlTable([row]) +
      '<p style="font-size:12px;color:#667">Ce message contient un résumé opérationnel, sans transcription intégrale ni coordonnées complètes. ' +
      'Les actions ne sont annoncées comme effectuées que lorsqu’elles ont été confirmées par les outils.</p></div>',
  };
}

export function renderDailyMail(day: string, rows: CallMailRow[]) {
  const label = dayFormatter.format(new Date(day + "T12:00:00Z"));
  const needsAttention = rows.filter(x => x.report.needsAttention || x.report.actionsFailed.length > 0).length;
  const completed = rows.filter(x => x.report.availability === "ready").length;
  const shown = rows.slice(0, 100);
  return {
    subject: "AlloClient · récapitulatif du " + label + " · " + rows.length + " appel(s)",
    html: '<div style="font-family:Arial,sans-serif;max-width:1050px;margin:auto;color:#182722">' +
      "<h2>Tableau quotidien des appels — " + htmlEscape(label) + "</h2>" +
      "<p><strong>" + rows.length + "</strong> appels · <strong>" + completed +
      "</strong> comptes rendus complets · <strong>" + needsAttention +
      "</strong> à traiter.</p>" +
      (shown.length ? htmlTable(shown) : "<p>Aucun appel enregistré pour cette journée.</p>") +
      (rows.length > shown.length ? "<p>Seuls les 100 premiers appels sont détaillés dans l’e-mail. Retrouvez le reste dans le journal.</p>" : "") +
      '<p><a href="https://alloclient.fr/dashboard/appels">Ouvrir le journal d’appels sécurisé</a></p>' +
      '<p style="font-size:12px;color:#667">Récapitulatif de la veille en heure de Paris. Seuls les appels de votre entreprise sont inclus ; aucune transcription complète n’est transmise par e-mail.</p></div>',
  };
}
