// Dates travel through the app as "YYYY-MM-DD" text. Everything here works in UTC, so a date
// never shifts by a day between the server's time zone and the browser's.

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parse(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

/** Adds n days (may be negative) to a "YYYY-MM-DD" date. */
export function addDays(date: string, n: number): string {
  const d = parse(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Lists every date from start to end, inclusive, stopping after `limit` days. */
export function datesBetween(start: string, end: string, limit: number): string[] {
  const dates: string[] = [];
  for (let date = start; date <= end && dates.length < limit; date = addDays(date, 1)) dates.push(date);
  return dates;
}

/** "Saturday 26 December" */
export function formatDay(date: string): string {
  return parse(date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/** "Sat 26 Dec" */
export function formatShortDay(date: string): string {
  return parse(date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** "26 Dec – 2 Jan 2027" */
export function formatRange(start: string, end: string): string {
  const from = parse(start).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const to = parse(end).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return `${from} – ${to}`;
}
