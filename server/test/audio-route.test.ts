import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { buildApp } from '../src/app';

test('GET /audio validates hash, serves cached file, 404 otherwise', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'aud-'));
  const h = 'a'.repeat(64);
  writeFileSync(join(dir, `${h}.mp3`), new Uint8Array([1, 2, 3]));
  const app = await buildApp({ audioDir: dir });
  expect((await app.fastify.inject(`/audio/..%2F..%2F.env`)).statusCode).toBe(400);
  expect((await app.fastify.inject(`/audio/${'b'.repeat(64)}`)).statusCode).toBe(404);
  const ok = await app.fastify.inject(`/audio/${h}`);
  expect(ok.statusCode).toBe(200);
  expect(ok.headers['content-type']).toContain('audio/mpeg');
  await app.close();
});
