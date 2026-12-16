import { expect, test, webkit, type Browser, type Page } from '@playwright/test';

const OUT = 'e2e/out';
const BASE = 'http://localhost:5173';

test('one full turn', async ({ browser }) => {
  const errors: string[] = [];
  const watch = (p: Page) => p.on('console', (m) => m.type() === 'error' && errors.push(`${p.url()}: ${m.text()}`));
  const open = async (b: Browser, w: number, h: number, path: string) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    watch(p); await p.goto(BASE + path); return p;
  };

  // TV
  const tv = await open(browser, 1920, 1080, '/host');
  await expect(tv.getByText('Entre pelo celular')).toBeVisible();
  const { code, hostToken } = await tv.evaluate(() => JSON.parse(sessionStorage.getItem('drnd:host')!));
  await tv.screenshot({ path: `${OUT}/tv-lobby.png` });

  // Mestre
  const gm = await open(browser, 390, 844, `/gm?code=${code}#t=${encodeURIComponent(hostToken)}`);
  await expect(gm.getByText(`Mestre · ${code}`)).toBeVisible();

  // Jogadores: 3 Chromium + 1 WebKit
  const wk = await webkit.launch();
  const players = [
    await open(browser, 360, 780, `/play?code=${code}`),
    await open(browser, 360, 780, `/play?code=${code}`),
    await open(browser, 360, 780, `/play?code=${code}`),
    await open(wk, 390, 844, `/play?code=${code}`),
  ];
  for (const [i, p] of players.entries()) {
    await p.getByLabel('Seu apelido').fill(`P${i}`);
    await p.getByRole('button', { name: 'Entrar' }).click();
    await expect(p.getByText('Esperando o mestre')).toBeVisible();
  }
  await expect(tv.getByLabel('Jogadores na sala').getByRole('listitem')).toHaveCount(4);

  // Escrever
  await gm.getByRole('button', { name: 'Começar turno' }).click();
  await players[0].getByRole('button', { name: /Machado cego/ }).click();
  for (const [i, p] of players.entries()) {
    await p.getByLabel('O que o grupo faz?').fill(`ideia P${i}`);
    await p.getByRole('button', { name: 'Enviar' }).click();
  }

  // Votar: todos em P0, P0 em P1
  await expect(tv.getByText('ideia P0')).toBeVisible();
  await tv.screenshot({ path: `${OUT}/tv-vote.png` });
  await players[1].screenshot({ path: `${OUT}/cel-vote.png` });
  await players[0].getByRole('button', { name: /ideia P1/ }).click();
  for (const p of players.slice(1)) await p.getByRole('button', { name: /ideia P0/ }).click();

  // Usou a carta? 👍
  for (const p of players.slice(1)) await p.getByRole('button', { name: 'Sim, usou' }).click();

  // Mestre escolhe perícia que combina com a carta; P0 rola
  await gm.getByRole('button', { name: 'Atletismo' }).click();
  await expect(tv.getByText(/CD 10/)).toBeVisible();
  await players[0].getByRole('button', { name: /Rolar d20/ }).click();

  // Resultado: camada muda, exceto em falha simples
  const bridge = tv.locator('[data-layer-bridge]');
  await expect(tv.getByText(/Crítico|Sucesso|Falhou|DEU RUIM/i).first()).toBeVisible();
  const failed = await tv.getByText('Falhou').isVisible();
  if (!failed) await expect(bridge).not.toHaveAttribute('data-layer-bridge', 'inteira');
  await tv.screenshot({ path: `${OUT}/tv-result.png` });
  await players[0].screenshot({ path: `${OUT}/cel-result.png` });

  // Narração → próximo turno
  await gm.getByRole('button', { name: 'Próximo turno' }).click();
  await expect(players[0].getByLabel('O que o grupo faz?')).toBeVisible();

  await wk.close();
  expect(errors).toEqual([]);
});
