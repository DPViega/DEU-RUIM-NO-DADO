// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Scene } from './Scene';

afterEach(cleanup);

test('Scene renders layers', () => {
  const base = { bridge: 'inteira', weather: 'limpo', npc: 'pato_calmo' } as const;
  const players = [{ id: 'a', name: 'Ana', connected: true, score: 0, hero: 'Grik' }];
  const { container, rerender } = render(<Scene layers={base} players={players} />);
  expect(container.querySelector('[data-layer-bridge="inteira"]')).not.toBeNull();
  rerender(<Scene layers={{ ...base, bridge: 'quebrada', npc: 'pato_furioso' }} players={players} />);
  expect(container.querySelector('[data-layer-bridge="quebrada"]')).not.toBeNull();
  expect(container.querySelector('[data-layer-npc="pato_furioso"]')).not.toBeNull();
  expect(container.querySelector('[data-hero="Grik"]')).not.toBeNull();
});
