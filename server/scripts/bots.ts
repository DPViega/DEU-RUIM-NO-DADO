/**
 * Bots para testar sem gente.
 *   npm run bots -w server -- ABCD 2          → 2 bots jogadores na sala ABCD
 *   npm run bots -w server -- --mestre 2      → cria sala nova + bot mestre + 2 bots; imprime o link da TV
 * Jogador: entra, escreve, vota, responde "usou a carta?" e rola quando vence.
 * Mestre: começa o turno, escolhe perícia aleatória, narra 4 s e passa o turno.
 */
import { io } from 'socket.io-client';
import type { Card, PublicRoomState } from '@drnd/shared';

import { SKILLS } from '@drnd/shared';

const args = process.argv.slice(2);
const withGm = args[0] === '--mestre';
let code = withGm ? '' : args[0] ?? '';
const n = Number((withGm ? args[1] : args[1]) ?? '2');
const URL = process.env.SERVER_URL ?? 'http://localhost:3001';
const CLIENT = process.env.CLIENT_URL ?? 'http://localhost:5173';
if (!withGm && !/^[A-Z]{4}$/.test(code)) { console.error('Uso: npm run bots -w server -- ABCD [2]  |  -- --mestre [2]'); process.exit(1); }

const NAMES = ['Bot Grik', 'Bot Bloop', 'Bot Bramble', 'Bot Pipsqueak', 'Bot Pato'];
const IDEIAS = [
  'Grik oferece um biscoito ao pato em troca de passagem',
  'Atravessamos a ponte dançando pra distrair o pato',
  'Bloop joga uma poção aleatória na ponte e reza',
  'Pedimos desculpas formais ao pato, por escrito',
  'Construímos uma segunda ponte do lado, só por birra',
  'Fingimos ser fiscais da prefeitura das pontes',
  'Cantamos uma serenata desafinada pro pato',
  'Amarramos todo mundo numa corda e vamos devagar',
];
/** Cada bot é um jogador com jeito próprio: testa criatividade, conversa e briga. */
const PERSONAS = [
  'Grik, goblin bardo malandro: negocia, engana com charme, faz piada e propõe trocas espertas.',
  'Bloop, gosma mágica caótica: ideias absurdas mas ligadas à cena, usa magia e coisas nojentas.',
  'Bramble, anão esquentado: prefere intimidar e partir para a briga quando é provocado.',
  'Sir Pipsqueak, cavaleiro rato educado: discursos nobres, honra, planos detalhados.',
  'Pato espião: finge ser do reino dos patos, usa disfarces e mentiras criativas.',
];

// Chave só do .env da raiz, nunca impressa. Sem chave: ideias prontas.
try { process.loadEnvFile(new globalThis.URL('../../.env', import.meta.url)); } catch { /* sem .env */ }
const KEY = process.env.GEMINI_API_KEY, MODEL = process.env.GEMINI_TEXT_MODEL;

/** Ideia do bot para a pergunta atual, no contexto do diálogo. Falhou: uma ideia pronta. */
async function think(persona: string, st: PublicRoomState, hand: Card[], last: string): Promise<string> {
  if (!KEY || !MODEL) return pick(IDEIAS);
  const ctx = [
    `Você joga um RPG de festa como ${persona}`,
    `Local: ${st.location}. NPC: ${st.npc.name}.${st.fight ? ` BRIGA em andamento contra ${st.fight.foe} (vida ${st.fight.hp}/${st.fight.max}).` : ''}`,
    last ? `O que acabou de acontecer: ${last}` : '',
    `Pergunta do mestre: ${st.prompt}`,
    hand.length ? `Suas cartas: ${hand.map((c) => c.title).join(', ')}.` : '',
    'Responda o que o grupo diz ou faz AGORA, ligado à pergunta e ao que o NPC falou. Português do Brasil, até 110 caracteres, sem aspas, uma frase.',
  ].filter(Boolean).join('\n');
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: ctx }] }], generationConfig: { temperature: 1.1, maxOutputTokens: 400 } }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = body.candidates?.[0]?.content?.parts?.map((x) => x.text ?? '').join('').replace(/["\n]/g, ' ').trim() ?? '';
    return text ? text.slice(0, 120) : pick(IDEIAS);
  } catch (e) { console.log('[bots] gemini falhou:', (e as Error).message); return pick(IDEIAS); }
}

const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function bot(i: number) {
  const name = NAMES[i % NAMES.length];
  const s = io(URL, { transports: ['websocket'] });
  let me = '', mine = '', hand: Card[] = [], last = '';
  const persona = PERSONAS[i % PERSONAS.length];
  const acted = new Set<string>();
  const log = (...a: unknown[]) => console.log(`[${name}]`, ...a);
  const call = (ev: string, body: unknown = {}) =>
    new Promise<any>((res) => s.emit(ev, body, res)).then((r) => { if (r?.error) log(ev, '→', r.error); return r; });

  s.on('connect', async () => {
    const r = await call('room:join', { code, name });
    if (r.playerId) { me = r.playerId; log('entrou na sala', code); }
  });
  s.on('hand:update', (h: { cards: Card[] }) => { hand = h.cards; });
  s.on('kicked', () => { log('expulso (mesmo token em outra aba)'); s.close(); });

  s.on('state:update', async (st: PublicRoomState) => {
    const key = `${st.phase}:${st.deadline ?? ''}:${st.winnerId ?? ''}`;
    if (acted.has(key) || st.doneIds.includes(me)) return;
    const winner = st.answers.find((a) => a.id === st.winnerId);

    if (st.narration) last = [st.narration, st.npcLine ? `${st.npc.name}: ${st.npcLine}` : ''].filter(Boolean).join(' ');
    if (st.phase === 'write') {
      acted.add(key); await wait(1500 + Math.random() * 3000);
      mine = await think(persona, st, hand, last);
      const cards = Math.random() < 0.7 && hand.length ? [pick(hand).id] : [];
      await call('turn:submit', { text: mine, cardIds: cards });
      log('escreveu:', mine, cards.length ? `(+${cards[0]})` : '');
    } else if (st.phase === 'vote') {
      acted.add(key); await wait(1500 + Math.random() * 3000);
      const options = st.answers.filter((a) => a.text !== mine);
      if (!options.length) return;
      const choice = pick(options);
      await call('turn:vote', { answerId: choice.id, absurd: Math.random() < 0.25 });
      log('votou em:', choice.text);
    } else if (st.phase === 'reveal' && winner && winner.authorId !== me && winner.cardIds.length) {
      acted.add(key); await wait(1000 + Math.random() * 2000);
      const used = Math.random() < 0.75;
      await call('turn:cardUsed', { used });
      log('usou a carta?', used ? '👍' : '👎');
    } else if (st.phase === 'narrate' && st.lines.length) {
      acted.add(key); await wait(4000 + Math.random() * 3000);
      await call('turn:read', { page: st.page });
    } else if (st.phase === 'roll' && (st.fight || winner?.authorId === me)) {
      acted.add(key); await wait(1500);
      await call('dice:roll');
      log('rolou o d20');
    }
  });
}

function mestre(hostToken: string) {
  const s = io(URL, { transports: ['websocket'] });
  const log = (...a: unknown[]) => console.log('[Mestre bot]', ...a);
  const call = (ev: string, body: unknown = {}) =>
    new Promise<any>((res) => s.emit(ev, body, res)).then((r) => { if (r?.error) log(ev, '→', r.error); return r; });
  const acted = new Set<string>();
  s.on('connect', () => call('gm:join', { code, hostToken }).then(() => log('no comando da sala', code)));
  s.on('state:update', async (st: PublicRoomState) => {
    const key = `${st.phase}:${st.deadline ?? ''}:${st.roll ?? ''}`;
    if (acted.has(key)) return;
    if (st.phase === 'lobby' && st.players.length >= 3) { acted.add(key); await wait(3000); await call('turn:start'); log('começou o turno'); }
  });
}

if (withGm) {
  // Origin do cliente: o QR sai com o IP da rede.
  const r = await fetch(`${URL}/rooms`, { method: 'POST', headers: { origin: CLIENT } }).then((x) => x.json());
  code = r.code;
  console.log(`\nSala ${code}. Abra na TV/PC:\n  ${CLIENT}/host#code=${code}&t=${encodeURIComponent(r.hostToken)}\nCelulares: ${r.playUrl}\n`);
  mestre(r.hostToken);
}
for (let i = 0; i < n; i++) bot(i);
console.log(`${n} bot(s) indo para a sala ${code} em ${URL}. Ctrl+C para sair.`);
