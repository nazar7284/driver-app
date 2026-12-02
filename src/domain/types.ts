export type AssignmentStatus =
  | 'not_started'
  | 'on_the_way'
  | 'arrived_at_pickup'
  | 'in_progress'
  | 'completed';

export type AssignmentType = 'shuttle' | 'coach_transfer';

export interface Endpoint {
  /** ISO 8601 with the operator's UTC offset, e.g. 2026-12-02T05:20:00+01:00 */
  time: string;
  place: string;
}

export interface ItineraryStop {
  /** Local wall-clock time "HH:mm" */
  time: string;
  stop: string;
}

export interface Assignment {
  id: string;
  type: AssignmentType;
  client: string;
  bus: { plate: string; seats: number };
  start: Endpoint;
  end: Endpoint;
  passengers: number;
  itinerary: ItineraryStop[];
  status: AssignmentStatus;
  updatedAt: string;
  /** Extension: free-text note from the dispatcher */
  notes?: string;
}

export interface Driver {
  id: string;
  name: string;
}

/** Extension: who the driver calls when something goes wrong. */
export interface Dispatcher {
  name: string;
  phone: string;
}

export interface ScheduleResponse {
  driver: Driver;
  dispatcher: Dispatcher;
  assignments: Assignment[];
}

export interface StatusLogEntry {
  status: AssignmentStatus;
  /** ISO timestamp of the tap (device clock) */
  at: string;
}

export interface FieldChange {
  label: string;
  from: string;
  to: string;
}

/** A dispatcher edit the driver has not acknowledged yet. */
export interface PendingChange {
  receivedAt: string;
  /** The version the driver last saw. Later edits are diffed against this one. */
  baseline: Assignment;
  changes: FieldChange[];
}

/** What the app keeps per assignment: server data + driver-owned state. */
export interface AssignmentRecord {
  assignment: Assignment;
  status: AssignmentStatus;
  statusLog: StatusLogEntry[];
  pendingChange: PendingChange | null;
}

/** Things the server must hear about, kept until acknowledged. */
export type OutboxEvent =
  | {
      id: string;
      kind: 'status';
      assignmentId: string;
      status: AssignmentStatus;
      at: string;
    }
  | {
      id: string;
      kind: 'change_ack';
      assignmentId: string;
      /** updatedAt of the version the driver has seen */
      version: string;
      at: string;
    };

export interface Session {
  driver: Driver;
  dispatcher: Dispatcher;
}
