import type { Layers } from './skills';
import type { Outcome } from './rules';

export type Phase = 'lobby' | 'write' | 'vote' | 'tiebreak' | 'reveal' | 'skill' | 'roll' | 'result' | 'narrate';

export type PublicAnswer = { id: string; text: string; cardIds: string[]; authorId?: string; votes?: number };

export type PublicRoomState = {
  code: string;
  phase: Phase;
  /** Turno atual (1..), 0 no lobby. */
  turn: number;
  /** Situação que o grupo precisa resolver neste turno. */
  prompt: string;
  deadline: number | null;
  players: { id: string; name: string; connected: boolean; score: number }[];
  answers: PublicAnswer[];
  winnerId: string | null;
  tiedIds: string[];
  doneIds: string[];
  skill: string | null;
  dc: number | null;
  roll: number | null;
  outcome: Outcome | null;
  layers: Layers;
};
