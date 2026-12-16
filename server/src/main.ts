import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app';
import { ElevenLabsVoice, type Cast } from './master/elevenlabs';
import { GeminiMaster } from './master/gemini';

// Segredos só no .env da raiz (fora do git). Ausente = segue com o ambiente.
try { process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url))); } catch { /* sem .env */ }
const env = process.env;

const port = Number(env.PORT ?? 3001);
const publicUrl = env.PUBLIC_URL;
if (env.NODE_ENV === 'production' && !publicUrl) {
  console.error('PUBLIC_URL é obrigatório em produção (vai no QR da sala).');
  process.exit(1);
}
const corsOrigins = (env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const audioDir = fileURLToPath(new URL('../cache/tts', import.meta.url));

const wantMaster = env.MASTER ?? 'rules';
const master = wantMaster === 'gemini' && env.GEMINI_API_KEY && env.GEMINI_TEXT_MODEL
  ? new GeminiMaster({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_TEXT_MODEL })
  : null;
const wantVoice = env.VOICE ?? 'none';
const cast = JSON.parse(readFileSync(new URL('../content/cast.json', import.meta.url), 'utf8')) as Cast;
const voice = wantVoice === 'elevenlabs' && env.ELEVENLABS_API_KEY
  ? new ElevenLabsVoice({ apiKey: env.ELEVENLABS_API_KEY, model: env.ELEVENLABS_MODEL ?? 'eleven_flash_v2_5', cast, cacheDir: audioDir })
  : null;

const caps = {
  tokens: Number(env.MASTER_MAX_TOKENS_PER_ROOM ?? 60_000),
  chars: Number(env.VOICE_MAX_CHARS_PER_ROOM ?? 20_000),
};
const app = await buildApp({ logger: true, publicUrl, corsOrigins, master, voice, caps, audioDir });
// Só o nome do modo; nunca a chave.
app.fastify.log.info({ msg: 'master_mode', master: master ? master.name : 'rules', voice: voice ? voice.name : 'none',
  wanted: { master: wantMaster, voice: wantVoice } });
await app.fastify.listen({ port, host: '0.0.0.0' });
