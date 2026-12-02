import { clock, dayKey, shortDate } from './time';
import type { Assignment, FieldChange } from './types';

const when = (iso: string) => `${shortDate(dayKey(iso))}, ${clock(iso)}`;
const stops = (a: Assignment) => a.itinerary.map((s) => `${s.time} ${s.stop}`).join('\n');

/** What a driver needs to know changed, in plain words. Empty when nothing visible changed. */
export function diffAssignments(prev: Assignment, next: Assignment): FieldChange[] {
  const out: FieldChange[] = [];
  const add = (label: string, from: string, to: string) => {
    if (from !== to) out.push({ label, from, to });
  };
  add('Start time', when(prev.start.time), when(next.start.time));
  add('Pickup place', prev.start.place, next.start.place);
  add('End time', when(prev.end.time), when(next.end.time));
  add('Drop-off place', prev.end.place, next.end.place);
  add('Bus', prev.bus.plate, next.bus.plate);
  add('Passengers', String(prev.passengers), String(next.passengers));
  add('Client', prev.client, next.client);
  add('Stops', stops(prev), stops(next));
  add('Note', prev.notes ?? 'none', next.notes ?? 'none');
  return out;
}
