z // Small formatting helpers shared by every page.

const pesoFormat = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP"
});

export const peso = (value) => pesoFormat.format(Number(value) || 0);

const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short"
});

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function formatDateTime(value) {
  return value ? dateTimeFormat.format(new Date(value)) : "-";
}

export function formatDate(value) {
  return value ? dateFormat.format(new Date(value)) : "-";
}

export function formatElapsed(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

// "YYYY-MM-DD" in the local time zone (what <input type="date"> uses)
export function toDateString(value) {
  const d = new Date(value);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Live numbers for an active session (same rounding as the server:
// time is rounded up to the minute, with a minimum of one minute)
export function sessionStats(session, now) {
  const seconds = Math.max(
    0,
    Math.floor((now - new Date(session.start_time).getTime()) / 1000)
  );
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  const cost =
    Math.round((minutes / 60) * Number(session.hourly_rate) * 100) / 100;
  return { seconds, minutes, cost };
}

// How many whole minutes the prepaid balance still covers, or null if the rate is unknown
export function minutesLeft(balance, spent, hourlyRate) {
  const rate = Number(hourlyRate);
  if (!(rate > 0)) return null;
  return Math.max(0, Math.floor(((Number(balance) - spent) / rate) * 60));
}

export function formatMinutes(total) {
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

// Warn when this many minutes (or fewer) of prepaid time are left
export const LOW_MINUTES = 10;

// The API has no separate type field: a unit's type is the part of its name
// before the dash (PC-01 is a PC, Console-02 is a Console).
export function unitType(unit) {
  const prefix = String(unit?.unit_number || "").split("-")[0];
  return ["PC", "Console", "Arcade"].includes(prefix) ? prefix : "";
}
