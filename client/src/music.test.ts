import { describe, expect, it } from 'vitest';
import { pickVersion } from './music';

describe('pickVersion', () => {
  it('sorteia dentro de 1..n', () => {
    for (let i = 0; i < 50; i++) {
      const v = pickVersion(4, undefined);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(4);
    }
  });
  it('nunca repete a versão anterior', () => {
    expect(pickVersion(4, 2, () => 0.3)).toBe(3); // sorteou 2 = last → próxima
    expect(pickVersion(4, 4, () => 0.99)).toBe(1); // 4 = last → volta ao 1
  });
  it('com uma versão só, devolve 1', () => {
    expect(pickVersion(1, 1)).toBe(1);
  });
});
