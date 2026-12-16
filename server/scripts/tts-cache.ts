/**
 * Pré-gera no cache as falas fixas do mestre de regras (as que tocam quando a IA falha).
 *   npx tsx server/scripts/tts-cache.ts --dry   → só conta caracteres (custo), não chama a API
 *   npx tsx server/scripts/tts-cache.ts         → gera (precisa ELEVENLABS_API_KEY e voice IDs no cast.json)
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HEROES, OUTCOMES } from '@drnd/shared';
import { ElevenLabsVoice, type Cast } from '../src/master/elevenlabs';
import { TEMPLATES } from '../src/master/rule-data';

try { process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url))); } catch { /* sem .env */ }
const dry = process.argv.includes('--dry');
const lines = new Set<string>();
for (const scene of Object.values(TEMPLATES))
  for (const o of OUTCOMES) for (const t of scene[o]) for (const h of HEROES) lines.add(t.replaceAll('{hero}', h).replaceAll('{npc}', 'Pato'));

const chars = [...lines].reduce((n, l) => n + l.length, 0);
console.log(`${lines.size} falas, ${chars} caracteres.`);
if (dry) process.exit(0);

const key = process.env.ELEVENLABS_API_KEY;
if (!key) { console.error('Falta ELEVENLABS_API_KEY no .env.'); process.exit(1); }
const cast = JSON.parse(readFileSync(new URL('../content/cast.json', import.meta.url), 'utf8')) as Cast;
if (!cast.narrador?.voiceId) { console.error('Falta o voiceId do narrador em server/content/cast.json.'); process.exit(1); }
const voice = new ElevenLabsVoice({
  apiKey: key, model: process.env.ELEVENLABS_MODEL ?? 'eleven_flash_v2_5', cast,
  cacheDir: fileURLToPath(new URL('../cache/tts', import.meta.url)),
});
let spent = 0;
for (const text of lines) spent += (await voice.speak([{ speaker: 'narrador', text }], AbortSignal.timeout(30_000))).chars;
console.log(`Pronto. Caracteres gastos agora: ${spent} (o resto já estava em cache).`);
