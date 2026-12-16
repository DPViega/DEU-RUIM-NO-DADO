import { expect, test } from 'vitest';
import { applyOutcome, CARDS, SCENE_BRIDGE } from '../src/index';

const base = SCENE_BRIDGE.layers;
const card = CARDS[0];

test.each(['critical', 'full', 'success'] as const)('%s applies card effect', (o) => {
  expect(applyOutcome(base, card, o)).toEqual({ ...base, ...card.effect });
});
test('cost applies effect and angers the duck', () => {
  expect(applyOutcome(base, card, 'cost')).toEqual({ ...base, ...card.effect, npc: 'pato_furioso' });
});
test('fail changes nothing', () => {
  expect(applyOutcome(base, card, 'fail')).toEqual(base);
});
test('disaster breaks the bridge', () => {
  expect(applyOutcome(base, card, 'disaster')).toEqual({ ...base, bridge: 'quebrada', npc: 'pato_furioso' });
});
test('null card with success keeps layers', () => {
  expect(applyOutcome(base, null, 'success')).toEqual(base);
});
