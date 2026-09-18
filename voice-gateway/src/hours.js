export function isBusinessOpen(hours, now = new Date()) {
  if (!Array.isArray(hours) || !hours.length) return null;
  const parts = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const value = name => parts.find(x => x.type === name)?.value;
  const day = value("weekday").slice(0, 3).toLowerCase();
  const minutes = Number(value("hour")) * 60 + Number(value("minute"));
  const today = hours.find(x => x.day.slice(0, 3).toLowerCase() === day);
  const time = text => { const [h,m] = String(text).split(":").map(Number); return h * 60 + m; };
  const previousDay = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long" }).format(new Date(now.getTime() - 86400000)).slice(0, 3).toLowerCase();
  const yesterday = hours.find(x => x.day.slice(0, 3).toLowerCase() === previousDay);
  if (yesterday?.open && time(yesterday.from) > time(yesterday.to) && minutes < time(yesterday.to)) return true;
  if (!today?.open) return false;
  const from = time(today.from), to = time(today.to);
  return from < to ? minutes >= from && minutes < to : from > to && minutes >= from;
}
