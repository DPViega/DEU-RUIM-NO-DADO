import type { Layers } from './skills';
import type { Outcome } from './rules';

export type Phase = 'lobby' | 'write' | 'vote' | 'tiebreak' | 'reveal' | 'roll' | 'result' | 'narrate';

export type PublicAnswer = { id: string; text: string; cardIds: string[]; authorId?: string; votes?: number };

export type PublicRoomState = {
  code: string;
  phase: Phase;
  /** Turno atual (1..), 0 no lobby. */
  turn: number;
  /** Situação que o grupo precisa resolver neste turno. */
  prompt: string;
  deadline: number | null;
  players: { id: string; name: string; connected: boolean; score: number; hero: string }[];
  answers: PublicAnswer[];
  winnerId: string | null;
  tiedIds: string[];
  doneIds: string[];
  skill: string | null;
  dc: number | null;
  roll: number | null;
  outcome: Outcome | null;
  layers: Layers;
  /** Por que o sistema escolheu a perícia (mostrado na TV). */
  skillReason: string | null;
  narration: string | null;
  npcLine: string | null;
  /** Áudio da narração em /audio/:hash, quando a voz chegou. */
  audioHash: string | null;
};
