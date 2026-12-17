import type { Layers } from './skills';
import type { Outcome } from './rules';
import type { LocationId } from './mission';

export type Phase = 'lobby' | 'write' | 'vote' | 'tiebreak' | 'reveal' | 'roll' | 'result' | 'narrate' | 'end';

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
  /** Missão: local e NPC do passo atual, corações do grupo, posição na fila e final. */
  location: LocationId;
  npc: { id: string; name: string };
  hearts: number;
  mission: { title: string; step: number; total: number; final: boolean };
  /** Passo atual é um desvio (cena lateral). */
  detour: boolean;
  /** Rolou com vantagem (2 d20, fica o maior): os dois valores. */
  rolls: number[] | null;
  ending: { kind: 'good' | 'bad' | 'dead'; text: string } | null;
  /** Jogada dentro da cena atual (1 = abertura). */
  beat: number;
  /** Briga em andamento: inimigo e vida. */
  fight: { foe: string; hp: number; max: number } | null;
  /** Rodada de briga: dado de cada jogador (null = ainda não rolou) e o dado do inimigo depois da rolagem. */
  fightRolls: { id: string; roll: number | null; hit: number }[] | null;
  foeRoll: number | null;
  /** Balões da narração já mostrados (o último é o atual) e o índice do atual. */
  lines: { who: 'mestre' | 'npc'; name: string; text: string }[];
  page: number;
};
