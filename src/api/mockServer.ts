/**
 * A tiny in-memory "backend". Every call is async and slow-ish on purpose,
 * so the UI is forced to deal with loading, failure and retry like a real one.
 * Swap this file for fetch() calls and nothing else has to change.
 */
import raw from '../data/driver-schedule.json';
import { parseSchedule, rebaseToToday } from '../domain/schedule';
import { shiftClockMinutes, shiftIsoMinutes, localDayKey } from '../domain/time';
import type { OutboxEvent, ScheduleResponse, Session } from '../domain/types';

const LATENCY_MS = 350;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Demo credentials. The login hint on screen fills these in. */
export const DEMO_LOGIN = { identifier: 'test.driver@busco.example', phone: '+48 600 100 014', password: 'drive014' };

let online = true;
let server: ScheduleResponse = rebaseToToday(parseSchedule(raw), localDayKey(new Date()));
const received: OutboxEvent[] = [];

export const setServerReachable = (v: boolean) => {
  online = v;
};
export const isServerReachable = () => online;

async function guard() {
  await sleep(LATENCY_MS);
  if (!online) throw new Error('Offline');
}

const digits = (s: string) => s.replace(/\D/g, '');

export async function login(identifier: string, password: string): Promise<Session> {
  await guard();
  const id = identifier.trim().toLowerCase();
  const known = id === DEMO_LOGIN.identifier || digits(id) === digits(DEMO_LOGIN.phone);
  if (!known || password !== DEMO_LOGIN.password) {
    throw new Error('Wrong phone, email or password');
  }
  return { driver: server.driver, dispatcher: server.dispatcher };
}

export async function fetchSchedule(): Promise<ScheduleResponse> {
  await guard();
  return JSON.parse(JSON.stringify(server));
}

/** Idempotent by event id, like a real endpoint should be. */
export async function pushEvents(events: OutboxEvent[]): Promise<string[]> {
  await guard();
  for (const e of events) if (!received.some((r) => r.id === e.id)) received.push(e);
  return events.map((e) => e.id);
}

/**
 * Debug: act like a dispatcher. Moves the first unfinished job 25 minutes later,
 * swaps the bus, lowers the passenger count and adds a note.
 */
export function simulateDispatcherChange(): string | null {
  const target = server.assignments.find((a) => a.status !== 'completed');
  if (!target) return null;
  const stamp = new Date().toISOString();
  server = {
    ...server,
    assignments: server.assignments.map((a) =>
      a.id !== target.id
        ? a
        : {
            ...a,
            start: { ...a.start, time: shiftIsoMinutes(a.start.time, 25) },
            end: { ...a.end, time: shiftIsoMinutes(a.end.time, 25) },
            bus: { ...a.bus, plate: a.bus.plate === 'XYZ-789' ? 'ABC-123' : 'XYZ-789' },
            passengers: Math.max(1, a.passengers - 4),
            itinerary: a.itinerary.map((s) => ({ ...s, time: shiftClockMinutes(s.time, 25) })),
            notes: 'Plant shift moved. Wait at Gate 2 until the foreman waves you in.',
            updatedAt: stamp,
          },
    ),
  };
  return target.id;
}

export function debugReceivedEvents(): OutboxEvent[] {
  return received;
}
