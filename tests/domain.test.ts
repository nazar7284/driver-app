import assert from 'node:assert/strict';
import { test } from 'node:test';
import raw from '../src/data/driver-schedule.json';
import { diffAssignments } from '../src/domain/diff';
import { groupByDay, parseSchedule, rebaseToToday } from '../src/domain/schedule';
import { nextStatus, previousStatus } from '../src/domain/status';
import { endsNextDay, shiftIsoMinutes } from '../src/domain/time';
import type { AssignmentRecord } from '../src/domain/types';
import { initialState, reducer } from '../src/state/reducer';

const schedule = parseSchedule(raw);
const first = schedule.assignments[0];

const record = (a = first): AssignmentRecord => ({
  assignment: a,
  status: a.status,
  statusLog: [],
  pendingChange: null,
});
const withRecord = (r = record()) => ({ ...initialState, hydrated: true, records: { [r.assignment.id]: r } });

test('status flow goes forward and back, stopping at both ends', () => {
  assert.equal(nextStatus('not_started'), 'on_the_way');
  assert.equal(nextStatus('completed'), null);
  assert.equal(previousStatus('not_started'), null);
});

test('an assignment after midnight ends on the next day', () => {
  const night = schedule.assignments.find((a) => a.id === 'asg-1045')!;
  assert.equal(endsNextDay(night.start.time, night.end.time), true);
  assert.equal(shiftIsoMinutes('2026-12-02T23:50:00+01:00', 20), '2026-12-03T00:10:00+01:00');
});

test('rebase moves every date and keeps times and offsets', () => {
  const moved = rebaseToToday(schedule, '2027-01-10');
  assert.equal(moved.assignments[0].start.time, '2027-01-10T05:20:00+01:00');
  assert.equal(moved.assignments[3].end.time, '2027-01-11T01:40:00+01:00');
});

test('grouping: sorted by start time, past completed hidden, past unfinished carried over', () => {
  const recs = schedule.assignments.map((a) => record(a));
  const groups = groupByDay(recs, '2026-12-03');
  assert.equal(groups[0].carriedOver, true); // all four of Dec 2 are unfinished
  assert.equal(groups[0].items.length, 4);
  const done = recs.map((r) => ({ ...r, status: 'completed' as const }));
  assert.equal(groupByDay(done, '2026-12-03')[0].carriedOver, false);
  assert.deepEqual(groupByDay([], '2026-12-03'), []);
});

test('diff reports only what changed', () => {
  const next = { ...first, bus: { ...first.bus, plate: 'XYZ-789' }, updatedAt: 'x' };
  assert.deepEqual(diffAssignments(first, next), [{ label: 'Bus', from: 'ABC-123', to: 'XYZ-789' }]);
  assert.deepEqual(diffAssignments(first, { ...first, updatedAt: 'x' }), []);
});

test('advance is idempotent: a double tap moves one step only', () => {
  const act = { type: 'ADVANCE' as const, id: first.id, from: 'not_started' as const, at: 't' };
  let s = reducer(withRecord(), { ...act, eventId: 'e1' });
  s = reducer(s, { ...act, eventId: 'e2' });
  assert.equal(s.records[first.id].status, 'on_the_way');
  assert.equal(s.outbox.length, 1);
});

test('a dispatcher change blocks progress until acknowledged, and the ack is queued', () => {
  const changed = { ...first, passengers: 30, updatedAt: '2026-12-02T01:00:00+01:00' };
  let s = reducer(withRecord(), {
    type: 'SERVER_SCHEDULE',
    data: { ...schedule, assignments: [changed] },
    at: 'now',
  });
  assert.equal(s.records[first.id].pendingChange?.changes[0].label, 'Passengers');
  s = reducer(s, { type: 'ADVANCE', id: first.id, from: 'not_started', at: 't', eventId: 'e1' });
  assert.equal(s.records[first.id].status, 'not_started');
  s = reducer(s, { type: 'ACK_CHANGE', id: first.id, at: 't', eventId: 'e2' });
  assert.equal(s.records[first.id].pendingChange, null);
  assert.equal(s.outbox[0].kind, 'change_ack');
});

test('driver progress survives a dispatcher update, and stale server data is ignored', () => {
  let s = reducer(withRecord(), { type: 'ADVANCE', id: first.id, from: 'not_started', at: 't', eventId: 'e1' });
  const newer = { ...first, passengers: 1, updatedAt: '2026-12-02T01:00:00+01:00' };
  s = reducer(s, { type: 'SERVER_SCHEDULE', data: { ...schedule, assignments: [newer] }, at: 'n' });
  assert.equal(s.records[first.id].status, 'on_the_way');
  s = reducer(s, { type: 'SERVER_SCHEDULE', data: schedule, at: 'n2' }); // original, older
  assert.equal(s.records[first.id].assignment.passengers, 1);
});

test('delivered events leave the outbox', () => {
  let s = reducer(withRecord(), { type: 'ADVANCE', id: first.id, from: 'not_started', at: 't', eventId: 'e1' });
  s = reducer(s, { type: 'EVENTS_DELIVERED', ids: ['e1'] });
  assert.equal(s.outbox.length, 0);
});
