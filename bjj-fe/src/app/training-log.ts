export const BELTS = [
  { id: 'white', label: 'White' },
  { id: 'blue', label: 'Blue' },
  { id: 'purple', label: 'Purple' },
  { id: 'brown', label: 'Brown' },
  { id: 'black', label: 'Black' },
] as const;

export const OUTCOMES = [
  { id: 'submission', label: 'Got a submission' },
  { id: 'dominant', label: 'Dominant' },
  { id: 'even', label: 'Even' },
  { id: 'losing', label: 'Losing' },
  { id: 'tapped', label: 'Tapped out' },
] as const;

export type Belt = typeof BELTS[number]['id'];
export type Outcome = typeof OUTCOMES[number]['id'];

export interface Partner {
  id: string;
  name: string;
  belt: Belt | '';
}

export interface Round {
  partner: Partner;
  outcome: Outcome | '';
  submission: string;
}

export interface Session {
  startedAt: number;
  belt: Belt | '';
  focus: string;
  nextFocus: string;
  rounds: Round[];
}

export interface Rest {
  duration: number;
  deadline: number | null;
  remaining: number;
}

export interface ActiveSession {
  session: Session;
  partnerId: string;
  outcome: Outcome | '';
  submission: string;
  rest: Rest | null;
}

export interface TrainingLog {
  belt: Belt | '';
  restSeconds: number;
  partners: Partner[];
  upcomingFocus: string;
  history: Session[];
  active: ActiveSession | null;
}

export function emptyLog(): TrainingLog {
  return { belt: '', restSeconds: 60, partners: [], upcomingFocus: '', history: [], active: null };
}

export function remainingTime(rest: Rest, now: number): number {
  return rest.deadline === null ? rest.remaining : Math.max(0, rest.deadline - now);
}

export function hasSubmission(outcome: Outcome | ''): boolean {
  return outcome === 'submission' || outcome === 'tapped';
}
