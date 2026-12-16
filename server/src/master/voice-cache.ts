import { createHash } from 'node:crypto';
import { readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

/** Nome do arquivo de áudio em cache: sha256 de modelo + voz + texto. */
export const audioHash = (model: string, voice: string, text: string) =>
  createHash('sha256').update(`${model}\u0000${voice}\u0000${text}`).digest('hex');

export const isAudioHash = (s: string) => /^[a-f0-9]{64}$/.test(s);

/** Duração estimada de MP3 a 128 kbps. */
export const mp3Ms = (bytes: number) => Math.round((bytes * 8) / 128);

/** Apaga áudio sem uso há mais de maxAgeMs (cada narração da IA é única: sem isso o disco enche). */
export function pruneAudio(dir: string, maxAgeMs: number, now = Date.now()): number {
  let n = 0;
  let names: string[] = [];
  try { names = readdirSync(dir); } catch { return 0; }
  for (const name of names) {
    const f = join(dir, name);
    try { if (now - statSync(f).mtimeMs > maxAgeMs) { unlinkSync(f); n++; } } catch { /* sumiu */ }
  }
  return n;
}
