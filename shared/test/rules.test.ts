import { expect, test } from 'vitest';
import { computeDC, resolveRoll, SKILLS, CARDS } from '../src/index';

test('computeDC', () => {
  expect(computeDC(12, false, false)).toBe(12);
  expect(computeDC(12, true, false)).toBe(16);
  expect(computeDC(12, false, true)).toBe(10);
  expect(computeDC(16, true, false)).toBe(20);
  expect(computeDC(8, false, true)).toBe(8);
  expect(computeDC(18, true, false)).toBe(20);
});

test('resolveRoll bands at dc 12', () => {
  expect(resolveRoll(20, 12)).toBe('critical');
  expect(resolveRoll(1, 12)).toBe('disaster');
  expect(resolveRoll(17, 12)).toBe('full');
  expect(resolveRoll(16, 12)).toBe('success');
  expect(resolveRoll(12, 12)).toBe('success');
  expect(resolveRoll(11, 12)).toBe('cost');
  expect(resolveRoll(9, 12)).toBe('cost');
  expect(resolveRoll(8, 12)).toBe('fail');
});

test('1 natural is disaster even when dc is 8', () => {
  expect(resolveRoll(1, 8)).toBe('disaster');
});

test('skills and cards', () => {
  expect(SKILLS).toHaveLength(12);
  expect(CARDS).toHaveLength(4);
  expect(new Set(CARDS.map((c) => c.type)).size).toBe(4);
});
