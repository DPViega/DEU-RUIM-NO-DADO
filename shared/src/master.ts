import { z } from 'zod';
import { SKILLS } from './skills';

/** Faixas de resultado, na mesma ordem de resolveRoll. */
export const OUTCOMES = ['critical', 'full', 'success', 'cost', 'fail', 'disaster'] as const;

const skill = z.enum(SKILLS);
const short = (max: number) => z.string().max(max);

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
    suggestedSkills: z.array(skill).min(1).max(3),
  }),
  scene: z.object({
    catalog: z.record(z.array(short(40))),
    current: z.record(short(40)),
    npc: z.object({ id: short(40), name: short(40), mood: short(40) }),
  }),
  party: z.object({ hearts: z.number().int().min(0), heroes: z.array(short(40)).max(8) }),
  winner: z.object({
    hero: short(40),
    text: short(200),
    card: z.object({ id: short(40), name: short(60), type: short(20) }).nullable(),
    absurd: z.boolean(),
  }),
  recent: z.array(short(120)).max(3),
});

const band = z.object({
  narration: z.string().min(1).max(280),
  npcLine: z.string().max(120),
  layers: z.record(short(40)),
});

export const MasterOutputSchema = z.object({
  skill,
  reason: short(80),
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
