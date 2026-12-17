/** Teste rápido do mestre Gemini: "pedimos desculpas" no pedágio. Imprime só o plano (nunca a chave). */
import { MasterOutputSchema, type MasterInput } from '@drnd/shared';
import { GeminiMaster } from '../src/master/gemini';
process.loadEnvFile(new URL('../../.env', import.meta.url));
const m = new GeminiMaster({ apiKey: process.env.GEMINI_API_KEY!, model: process.env.GEMINI_TEXT_MODEL! });
const input: MasterInput = {
  v: 1, lang: 'pt-BR', rating: 'livre',
  turn: { n: 1, total: 8, sceneId: 'ponte', prompt: 'O Pato cobra pedágio: "Só passa quem me der algo que eu nunca vi." O que vocês fazem?',
    goal: 'O Pato só deixa passar quem o convence ou o impressiona de verdade; desculpa vazia não basta.', beat: 1, maxBeats: 3, suggestedSkills: ['persuasao', 'enganacao'] },
  scene: { catalog: {}, current: {}, npc: { id: 'pato', name: 'Pato', mood: 'bravo' }, fight: null },
  party: { hearts: 5, heroes: ['Grik', 'Bramble'] },
  winner: { hero: process.argv[3] ?? 'Grik', text: process.argv[2] ?? 'Pedimos desculpas formais ao pato, por escrito', card: null, absurd: false },
  recent: [], nextScene: { prompt: 'A ponte range. Atravessar um de cada vez ou todos de uma vez gritando?', goal: 'Atravessar a ponte podre inteira sem cair no rio.', npc: 'Pato', location: 'ponte' },
};
const t0 = Date.now();
const r = await m.plan(input, AbortSignal.timeout(30_000));
const ok = MasterOutputSchema.safeParse(r.output);
console.log(`ms=${Date.now() - t0} tokens=${r.tokensIn}+${r.tokensOut} valid=${ok.success}`);
if (!ok.success) console.log(JSON.stringify(ok.error.issues.slice(0, 5)));
const o = r.output as any;
console.log('dcMod', o.dcMod, '| skill', o.skill);
for (const k of ['full', 'fail']) { const b = o.outcomes?.[k]; console.log('\n[' + k + '] resolved=' + b?.resolved + ' fight=' + b?.fight); for (const l of b?.dialogue ?? []) console.log('  ' + l.who + ': ' + l.text); console.log('  NEXT: ' + (b?.next ?? '-')); }
