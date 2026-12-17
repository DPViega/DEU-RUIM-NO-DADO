import { z } from 'zod';
import { SKILLS } from './skills';

/** Faixas de resultado, na mesma ordem de resolveRoll. */
export const OUTCOMES = ['critical', 'full', 'success', 'cost', 'fail', 'disaster'] as const;

const skill = z.enum(SKILLS);
const short = (max: number) => z.string().max(max);
/** Texto da IA: corta no limite em vez de rejeitar o plano inteiro. */
const cut = (max: number) => z.preprocess((v) => (typeof v === 'string' ? v.slice(0, max) : v), z.string().max(max));

/** Entrada do mestre. Só nome de herói: nenhum campo leva nome real de jogador (Zod remove chaves extras). */
export const MasterInputSchema = z.object({
  v: z.literal(1),
  lang: z.literal('pt-BR'),
  rating: z.enum(['livre', '16']),
  turn: z.object({
    n: z.number().int().min(1),
    total: z.number().int().min(1),
    sceneId: short(40),
    prompt: short(300),
    /** O que resolve a cena; jogada dentro da cena (1 = abertura). */
    goal: short(200),
    beat: z.number().int().min(1),
    maxBeats: z.number().int().min(1),
    suggestedSkills: z.array(skill).min(1).max(3),
  }),
  scene: z.object({
    catalog: z.record(z.array(short(40))),
    current: z.record(short(40)),
    npc: z.object({ id: short(40), name: short(40), mood: short(40) }),
    /** Briga em andamento: inimigo e vida que falta. */
    fight: z.object({ foe: short(60), hp: z.number().int().min(0), max: z.number().int().min(1) }).nullable(),
  }),
  party: z.object({ hearts: z.number().int().min(0), heroes: z.array(short(40)).max(8) }),
  winner: z.object({
    hero: short(40),
    /** Na briga: os golpes de todos, "Herói: golpe | Herói: golpe". */
    text: short(500),
    card: z.object({ id: short(40), name: short(60), type: short(20) }).nullable(),
    absurd: z.boolean(),
  }),
  /** Diálogo da cena até aqui (narração e falas do NPC), do mais antigo ao mais novo. */
  recent: z.array(short(200)).max(6),
  /** Próxima cena (para a transição quando esta resolver). null na última. */
  nextScene: z.object({ prompt: short(300), goal: short(200), npc: short(40), location: short(40) }).nullable(),
});

const band = z.object({
  narration: cut(280).pipe(z.string().min(1)),
  npcLine: cut(200).default(''),
  layers: z.record(short(40)).default({}),
  /** A IA acha que a cena terminou com este resultado. O servidor manda: o dado pode forçar. */
  resolved: z.boolean().optional(),
  /** Cena continua: a nova pergunta para o grupo, nascida da resposta do NPC. */
  next: cut(220).optional(),
  /** Falha com agressão: começa a briga. */
  fight: z.boolean().optional(),
  /** Conversa em balões, na ordem: o mestre narra e o NPC fala, até 4 balões. */
  dialogue: z.array(z.object({ who: z.enum(['mestre', 'npc']), text: cut(200).pipe(z.string().min(1)) })).max(4).optional(),
});

export const MasterOutputSchema = z.object({
  skill,
  reason: cut(80),
  /** Julgamento do NPC sobre a ideia antes do dado: argumento fraco/ofensivo sobe a CD, ótimo desce. O dado decide. */
  dcMod: z.number().int().min(-2).max(4).optional(),
  outcomes: z.object({
    critical: band, full: band, success: band, cost: band, fail: band, disaster: band,
  }).partial(),
});

export type MasterInput = z.infer<typeof MasterInputSchema>;
export type MasterOutput = z.infer<typeof MasterOutputSchema>;
export type MasterBand = z.infer<typeof band>;

/** Resposta crua de um mestre: o roteador valida `output` com MasterOutputSchema. */
export type MasterResult = { output: unknown; tokensIn: number; tokensOut: number };
export interface Master {
  name: string;
  plan(input: MasterInput, signal: AbortSignal): Promise<MasterResult>;
}

/** Uma fala: quem fala (narrador, pato, pato_rei, …) aponta para uma voz no elenco (arquivo de dados). */
export type VoiceLine = { speaker: string; text: string };
export type VoiceClip = { hash: string; ms: number };
export type VoiceResult = { clip: VoiceClip | null; chars: number };
export interface Voice {
  name: string;
  speak(lines: VoiceLine[], signal: AbortSignal): Promise<VoiceResult>;
}
