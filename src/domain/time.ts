/**
 * Times in the data carry the operator's UTC offset. We read the wall-clock
 * parts straight from the string so the driver always sees the operator's
 * local time, whatever the phone's time zone is.
 */
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-02T05:20:00+01:00" -> "2026-12-02" */
export const dayKey = (iso: string): string => iso.slice(0, 10);

/** "2026-12-02T05:20:00+01:00" -> "05:20" */
export const clock = (iso: string): string => iso.slice(11, 16);

export function localDayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(key: string, n: number): string {
  const d = parseDay(key);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((parseDay(toKey).getTime() - parseDay(fromKey).getTime()) / 86_400_000);
}

/** Moves only the date part of an ISO string, keeping time and offset. */
export function shiftIsoDays(iso: string, n: number): string {
  return addDays(dayKey(iso), n) + iso.slice(10);
}

/** Adds minutes to the wall-clock part of an ISO string (same offset, may roll the date). */
export function shiftIsoMinutes(iso: string, minutes: number): string {
  const [h, m] = [Number(iso.slice(11, 13)), Number(iso.slice(14, 16))];
  const total = h * 60 + m + minutes;
  const dayShift = Math.floor(total / 1440);
  const rest = ((total % 1440) + 1440) % 1440;
  const hh = String(Math.floor(rest / 60)).padStart(2, '0');
  const mm = String(rest % 60).padStart(2, '0');
  return `${addDays(dayKey(iso), dayShift)}T${hh}:${mm}${iso.slice(16)}`;
}

export function shiftClockMinutes(hhmm: string, minutes: number): string {
  const total = (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + minutes + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** "Wed 2 Dec" */
export function shortDate(key: string): string {
  const d = parseDay(key);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function dayHeading(key: string, todayKey: string): { title: string; subtitle: string } {
  const diff = daysBetween(todayKey, key);
  if (diff === 0) return { title: 'Today', subtitle: shortDate(key) };
  if (diff === 1) return { title: 'Tomorrow', subtitle: shortDate(key) };
  if (diff === -1) return { title: 'Yesterday', subtitle: shortDate(key) };
  return { title: shortDate(key), subtitle: '' };
}

/** True when the end falls on a later calendar day than the start. */
export const endsNextDay = (startIso: string, endIso: string): boolean =>
  dayKey(endIso) > dayKey(startIso);

export function durationLabel(startIso: string, endIso: string): string {
  const mins = Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60000);
  if (!Number.isFinite(mins) || mins <= 0) return '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}

/** "in 25 min", "in 2 h 10 min", "5 min late" - null when far away or irrelevant. */
export function relativeStart(startIso: string, now: Date): string | null {
  const mins = Math.round((Date.parse(startIso) - now.getTime()) / 60000);
  if (!Number.isFinite(mins)) return null;
  if (mins < 0) return mins > -600 ? `${fmtMins(-mins)} late` : null;
  return mins <= 180 ? `in ${fmtMins(mins)}` : null;
}

function fmtMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}
