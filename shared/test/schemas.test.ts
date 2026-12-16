import { expect, test } from 'vitest';
import { TurnSubmit } from '../src/index';

test('answer text limits', () => {
  const ok = (text: string, cardIds: string[] = []) => TurnSubmit.safeParse({ text, cardIds }).success;
  expect(ok('a'.repeat(120))).toBe(true);
  expect(ok('a'.repeat(121))).toBe(false);
  expect(ok('   ')).toBe(false);
  expect(ok('🦆'.repeat(60))).toBe(true);
  expect(ok('🦆'.repeat(121))).toBe(false);
  expect(ok('oi', ['a', 'b', 'c'])).toBe(false);
  expect(ok('oi', ['a', 'a'])).toBe(false);
  expect(ok('oi', ['a', 'b'])).toBe(true);
});
