import { z } from 'zod';
import { SKILLS } from './skills';

const codePoints = (s: string) => [...s].length;

export const RoomJoin = z.object({
  code: z.string().regex(/^[A-Z]{4}$/),
  name: z.string().trim().min(1).max(16),
  token: z.string().max(64).optional(),
});
export const GmJoin = z.object({ code: z.string().regex(/^[A-Z]{4}$/), hostToken: z.string().max(64) });
export const TurnSubmit = z.object({
  text: z.string().trim().refine((s) => codePoints(s) >= 1 && codePoints(s) <= 120, 'text length'),
  cardIds: z.array(z.string().max(40)).max(2).refine((a) => new Set(a).size === a.length, 'duplicate card'),
});
export const TurnVote = z.object({ answerId: z.string().max(16), absurd: z.boolean() });
export const CardUsedVote = z.object({ used: z.boolean() });
export const DmSkill = z.object({ skill: z.enum(SKILLS) });
export const Empty = z.object({}).strict();
/** Leu o balão N: toque atrasado de um balão anterior é ignorado. */
export const TurnRead = z.object({ page: z.number().int().min(0).max(20) }).strict();

export type RoomJoin = z.infer<typeof RoomJoin>;
export type TurnSubmit = z.infer<typeof TurnSubmit>;
export type TurnVote = z.infer<typeof TurnVote>;
export type DmSkill = z.infer<typeof DmSkill>;
