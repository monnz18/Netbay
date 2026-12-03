// Small formatting helpers shared by every page.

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
