import { describe, expect, it } from 'vitest';
import { MasterInputSchema, MasterOutputSchema } from '../src/master';

const input = {
  v: 1, lang: 'pt-BR', rating: 'livre',
  turn: { n: 1, total: 8, sceneId: 'ponte', prompt: 'O Pato cobra pedágio.', suggestedSkills: ['persuasao', 'enganacao'] },
  scene: { catalog: { bridge: ['inteira', 'rachada', 'quebrada'] }, current: { bridge: 'inteira' }, npc: { id: 'pato', name: 'Pato', mood: 'pato_calmo' } },
  party: { hearts: 5, heroes: ['Grik', 'Bloop'] },
  winner: { hero: 'Grik', text: 'olho sedutor', card: null, absurd: false },
  recent: [],
};
const band = { narration: 'O Pato pisca.', npcLine: 'Quack.', layers: {} };

describe('master contract', () => {
  it('MasterInputSchema has no player-name field', () => {
    const r = MasterInputSchema.parse({ ...input, players: [{ name: 'Filipe' }] });
    expect(r).not.toHaveProperty('players');
    expect(JSON.stringify(r)).not.toContain('Filipe');
  });
  it('rejects skill outside the 12', () => {
    expect(MasterOutputSchema.safeParse({ skill: 'investigacao', reason: 'x', outcomes: { success: band } }).success).toBe(false);
  });
  it('rejects long narration', () => {
    expect(MasterOutputSchema.safeParse({ skill: 'persuasao', reason: 'x', outcomes: { success: { ...band, narration: 'a'.repeat(281) } } }).success).toBe(false);
  });
  it('outcomes partial ok', () => {
    expect(MasterOutputSchema.safeParse({ skill: 'persuasao', reason: 'x', outcomes: { success: band } }).success).toBe(true);
  });
  it('rejects winner text over 200', () => {
    expect(MasterInputSchema.safeParse({ ...input, winner: { ...input.winner, text: 'a'.repeat(201) } }).success).toBe(false);
  });
});
