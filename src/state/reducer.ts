import { diffAssignments } from '../domain/diff';
import { nextStatus, previousStatus } from '../domain/status';
import type {
  AssignmentRecord,
  AssignmentStatus,
  OutboxEvent,
  ScheduleResponse,
  Session,
} from '../domain/types';

/** Everything the app remembers across restarts. */
export interface PersistedState {
  session: Session | null;
  records: Record<string, AssignmentRecord>;
  outbox: OutboxEvent[];
  lastSyncAt: string | null;
}

export interface AppState extends PersistedState {
  hydrated: boolean;
}

export const initialState: AppState = {
  hydrated: false,
  session: null,
  records: {},
  outbox: [],
  lastSyncAt: null,
};

export type Action =
  | { type: 'HYDRATE'; saved: PersistedState | null }
  | { type: 'LOGIN'; session: Session }
  | { type: 'LOGOUT' }
  | { type: 'SERVER_SCHEDULE'; data: ScheduleResponse; at: string }
  /** `from` makes a double tap harmless: it only applies if the status is still `from`. */
  | { type: 'ADVANCE'; id: string; from: AssignmentStatus; at: string; eventId: string }
  | { type: 'UNDO'; id: string; from: AssignmentStatus; at: string; eventId: string }
  | { type: 'ACK_CHANGE'; id: string; at: string; eventId: string }
  | { type: 'EVENTS_DELIVERED'; ids: string[] };

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, ...(action.saved ?? {}), hydrated: true };

    case 'LOGIN':
      return { ...state, session: action.session };

    case 'LOGOUT':
      return { ...initialState, hydrated: true };

    case 'SERVER_SCHEDULE': {
      const records = { ...state.records };
      for (const incoming of action.data.assignments) {
        const existing = records[incoming.id];
        if (!existing) {
          records[incoming.id] = {
            assignment: incoming,
            status: incoming.status,
            statusLog: [],
            pendingChange: null,
          };
          continue;
        }
        // Only newer server versions count. This also makes a server restart harmless.
        if (Date.parse(incoming.updatedAt) <= Date.parse(existing.assignment.updatedAt)) continue;

        const baseline = existing.pendingChange?.baseline ?? existing.assignment;
        const changes = diffAssignments(baseline, incoming);
        records[incoming.id] = {
          ...existing,
          assignment: incoming, // dispatcher owns the details...
          status: existing.status, // ...the driver owns the progress
          pendingChange: changes.length
            ? { receivedAt: existing.pendingChange?.receivedAt ?? action.at, baseline, changes }
            : null,
        };
      }
      return {
        ...state,
        records,
        session: state.session
          ? { ...state.session, dispatcher: action.data.dispatcher }
          : state.session,
        lastSyncAt: action.at,
      };
    }

    case 'ADVANCE':
    case 'UNDO': {
      const rec = state.records[action.id];
      if (!rec || rec.status !== action.from) return state;
      // A changed job must be read before it is worked on.
      if (action.type === 'ADVANCE' && rec.pendingChange) return state;
      const to = action.type === 'ADVANCE' ? nextStatus(rec.status) : previousStatus(rec.status);
      if (!to) return state;
      return {
        ...state,
        records: {
          ...state.records,
          [action.id]: {
            ...rec,
            status: to,
            statusLog: [...rec.statusLog, { status: to, at: action.at }],
          },
        },
        outbox: [
          ...state.outbox,
          { id: action.eventId, kind: 'status', assignmentId: action.id, status: to, at: action.at },
        ],
      };
    }

    case 'ACK_CHANGE': {
      const rec = state.records[action.id];
      if (!rec?.pendingChange) return state;
      return {
        ...state,
        records: { ...state.records, [action.id]: { ...rec, pendingChange: null } },
        outbox: [
          ...state.outbox,
          {
            id: action.eventId,
            kind: 'change_ack',
            assignmentId: action.id,
            version: rec.assignment.updatedAt,
            at: action.at,
          },
        ],
      };
    }

    case 'EVENTS_DELIVERED': {
      const done = new Set(action.ids);
      return { ...state, outbox: state.outbox.filter((e) => !done.has(e.id)) };
    }
  }
}

export const pickPersisted = (s: AppState): PersistedState => ({
  session: s.session,
  records: s.records,
  outbox: s.outbox,
  lastSyncAt: s.lastSyncAt,
});
