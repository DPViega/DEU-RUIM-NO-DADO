/** Tarefa 0: mede latência do texto (Gemini) e da voz (ElevenLabs). Não loga chave nem texto de jogador real. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MasterOutputSchema, type MasterInput } from '@drnd/shared';
import { GeminiMaster } from '../src/master/gemini';
import { ElevenLabsVoice, type Cast } from '../src/master/elevenlabs';

process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
const env = process.env;
const models = process.argv.slice(2);
const input: MasterInput = {
  v: 1, lang: 'pt-BR', rating: 'livre',
  turn: { n: 1, total: 8, sceneId: 'ponte', prompt: 'O Pato cobra pedágio na ponte velha.', goal: 'passar', beat: 1, maxBeats: 3, suggestedSkills: ['persuasao', 'intimidacao', 'atletismo'] },
  scene: { catalog: { bridge: ['inteira', 'rachada', 'quebrada'], weather: ['limpo', 'chuva'] }, current: { bridge: 'inteira', weather: 'limpo' }, npc: { id: 'pato', name: 'Pato', mood: 'pato_calmo' }, fight: null },
  party: { hearts: 5, heroes: ['Grik', 'Bloop', 'Bramble'] },
  winner: { hero: 'Grik', text: 'ofereço meu sanduíche de mortadela em troca da passagem', card: null, absurd: false },
  recent: [], nextScene: null,
};
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const model of models) {
  const m = new GeminiMaster({ apiKey: env.GEMINI_API_KEY!, model });
  const ms: number[] = []; let ok = 0, toks = 0; let sample = '';
  for (let i = 0; i < 3; i++) {
    const t = Date.now();
    try {
      const r = await m.plan(input, AbortSignal.timeout(30_000));
      ms.push(Date.now() - t); toks += r.tokensIn + r.tokensOut;
      const p = MasterOutputSchema.safeParse(r.output);
      if (p.success) { ok++; sample ||= `${p.data.skill} | ${p.data.outcomes.success?.narration ?? '(sem success)'} | bands=${Object.keys(p.data.outcomes).length}`; }
      else console.log(model, 'inválido:', p.error.issues.slice(0, 2).map((x) => x.path.join('.') + ' ' + x.message).join('; '));
    } catch (e) { console.log(model, 'erro:', (e as Error).message); }
  }
  console.log(`TEXT ${model}: ms=${ms.join(',')} mediana=${ms.length ? med(ms) : '-'} válidos=${ok}/3 tokens=${toks}`);
  if (sample) console.log('  ex:', sample);
}
const cast = JSON.parse(readFileSync(new URL('../content/cast.json', import.meta.url), 'utf8')) as Cast;
const dir = fileURLToPath(new URL('../cache/tts-spike', import.meta.url));
const v = new ElevenLabsVoice({ apiKey: env.ELEVENLABS_API_KEY!, model: env.ELEVENLABS_MODEL ?? 'eleven_flash_v2_5', cast, cacheDir: dir });
const lines = [
  { speaker: 'narrador', text: `Grik estende o sanduíche. O Pato fareja, desconfiado. Teste ${Date.now() % 1000}.` },
  { speaker: 'pato', text: `Mortadela? Passa, passa logo. ${Date.now() % 997}` },
];
for (const l of lines) {
  const t = Date.now();
  try { const r = await v.speak([l], AbortSignal.timeout(20_000)); console.log(`VOICE ${l.speaker}: ${Date.now() - t} ms, áudio ${r.clip?.ms} ms, ${r.chars} chars`); }
  catch (e) { console.log('VOICE erro:', (e as Error).message); }
}
