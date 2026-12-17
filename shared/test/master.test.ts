import { describe, expect, it } from 'vitest';
import { MasterInputSchema, MasterOutputSchema } from '../src/master';

const input = {
  v: 1, lang: 'pt-BR', rating: 'livre',
  turn: { n: 1, total: 8, sceneId: 'ponte', prompt: 'O Pato cobra pedágio.', goal: 'passar', beat: 1, maxBeats: 3, suggestedSkills: ['persuasao', 'enganacao'] },
  scene: { catalog: { bridge: ['inteira', 'rachada', 'quebrada'] }, current: { bridge: 'inteira' }, npc: { id: 'pato', name: 'Pato', mood: 'pato_calmo' }, fight: null },
  party: { hearts: 5, heroes: ['Grik', 'Bloop'] },
  winner: { hero: 'Grik', text: 'olho sedutor', card: null, absurd: false },
  recent: [], nextScene: null,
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
  it('cuts long AI text instead of losing the plan', () => {
    const r = MasterOutputSchema.safeParse({ skill: 'persuasao', reason: 'x', outcomes: { success: { ...band, narration: 'a'.repeat(400), layers: undefined } } });
    expect(r.success).toBe(true);
    expect(r.data!.outcomes.success!.narration).toHaveLength(280);
    expect(r.data!.outcomes.success!.layers).toEqual({});
  });
  it('outcomes partial ok', () => {
    expect(MasterOutputSchema.safeParse({ skill: 'persuasao', reason: 'x', outcomes: { success: band } }).success).toBe(true);
  });
  it('rejects winner text over 500', () => {
    expect(MasterInputSchema.safeParse({ ...input, winner: { ...input.winner, text: 'a'.repeat(501) } }).success).toBe(false);
  });
});
