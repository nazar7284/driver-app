import { isAssignmentStatus } from './status';
import { dayKey, daysBetween, shiftIsoDays } from './time';
import type { Assignment, AssignmentRecord, ScheduleResponse } from './types';

/** Validates untrusted JSON (a file today, an API tomorrow). Throws a readable error. */
export function parseSchedule(raw: unknown): ScheduleResponse {
  const o = raw as Partial<ScheduleResponse> | null;
  if (!o || typeof o !== 'object' || !o.driver || !Array.isArray(o.assignments)) {
    throw new Error('Schedule has an unexpected shape');
  }
  const assignments = o.assignments.map(parseAssignment);
  return {
    driver: o.driver,
    dispatcher: o.dispatcher ?? { name: 'Dispatch', phone: '' },
    assignments,
  };
}

function parseAssignment(a: Assignment): Assignment {
  const ok =
    a &&
    typeof a.id === 'string' &&
    typeof a.start?.time === 'string' &&
    typeof a.end?.time === 'string' &&
    typeof a.bus?.plate === 'string';
  if (!ok) throw new Error(`Assignment ${a?.id ?? '?'} is missing required fields`);
  return {
    ...a,
    status: isAssignmentStatus(a.status) ? a.status : 'not_started',
    itinerary: Array.isArray(a.itinerary) ? a.itinerary : [],
    passengers: Number.isFinite(a.passengers) ? a.passengers : 0,
  };
}

/**
 * The sample data is pinned to 2 Dec 2026. So the demo never looks empty,
 * move every date so the first assignment lands on `todayKey`.
 */
export function rebaseToToday(data: ScheduleResponse, todayKey: string): ScheduleResponse {
  if (data.assignments.length === 0) return data;
  const first = data.assignments.map((a) => dayKey(a.start.time)).sort()[0];
  const n = daysBetween(first, todayKey);
  if (n === 0) return data;
  return {
    ...data,
    assignments: data.assignments.map((a) => ({
      ...a,
      start: { ...a.start, time: shiftIsoDays(a.start.time, n) },
      end: { ...a.end, time: shiftIsoDays(a.end.time, n) },
      updatedAt: shiftIsoDays(a.updatedAt, n),
    })),
  };
}

export interface DayGroup {
  key: string;
  /** Unfinished work from a past day, shown first so it is never lost. */
  carriedOver: boolean;
  items: AssignmentRecord[];
}

const byStart = (a: AssignmentRecord, b: AssignmentRecord) =>
  Date.parse(a.assignment.start.time) - Date.parse(b.assignment.start.time);

/**
 * Today and the coming days, grouped by start day, ordered by start time.
 * Past, completed work is hidden; unfinished past work is carried over to today.
 */
export function groupByDay(records: AssignmentRecord[], todayKey: string): DayGroup[] {
  const carried: AssignmentRecord[] = [];
  const days = new Map<string, AssignmentRecord[]>();

  for (const r of records) {
    const key = dayKey(r.assignment.start.time);
    if (key < todayKey) {
      if (r.status !== 'completed') carried.push(r);
      continue;
    }
    days.set(key, [...(days.get(key) ?? []), r]);
  }

  const groups: DayGroup[] = [];
  if (carried.length) groups.push({ key: 'carried', carriedOver: true, items: carried.sort(byStart) });
  [...days.keys()].sort().forEach((key) => {
    groups.push({ key, carriedOver: false, items: days.get(key)!.sort(byStart) });
  });
  return groups;
}
