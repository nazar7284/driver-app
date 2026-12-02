import type { AssignmentStatus } from './types';

export const STATUS_FLOW: AssignmentStatus[] = [
  'not_started',
  'on_the_way',
  'arrived_at_pickup',
  'in_progress',
  'completed',
];

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  not_started: 'Not started',
  on_the_way: 'On the way',
  arrived_at_pickup: 'Arrived at pickup',
  in_progress: 'In progress',
  completed: 'Completed',
};

/** The button text says what the driver is about to do, not what the state is. */
export const ACTION_LABEL: Record<AssignmentStatus, string> = {
  not_started: 'Start driving to pickup',
  on_the_way: 'I have arrived at pickup',
  arrived_at_pickup: 'Passengers on board, go',
  in_progress: 'Complete the job',
  completed: 'Job completed',
};

export function nextStatus(s: AssignmentStatus): AssignmentStatus | null {
  const i = STATUS_FLOW.indexOf(s);
  return i >= 0 && i < STATUS_FLOW.length - 1 ? STATUS_FLOW[i + 1] : null;
}

export function previousStatus(s: AssignmentStatus): AssignmentStatus | null {
  const i = STATUS_FLOW.indexOf(s);
  return i > 0 ? STATUS_FLOW[i - 1] : null;
}

export function isAssignmentStatus(v: unknown): v is AssignmentStatus {
  return typeof v === 'string' && (STATUS_FLOW as string[]).includes(v);
}
