// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Scene } from './Scene';

afterEach(cleanup);

test('Scene renders layers', () => {
  const base = { bridge: 'inteira', weather: 'limpo', npc: 'pato_calmo' } as const;
  const { container, rerender } = render(<Scene layers={base} />);
  expect(container.querySelector('[data-layer-bridge="inteira"]')).not.toBeNull();
  rerender(<Scene layers={{ ...base, bridge: 'quebrada', npc: 'pato_furioso' }} />);
  expect(container.querySelector('[data-layer-bridge="quebrada"]')).not.toBeNull();
  expect(container.querySelector('[data-layer-npc="pato_furioso"]')).not.toBeNull();
});
