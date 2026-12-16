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
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function bot(i: number) {
  const name = NAMES[i % NAMES.length];
  const s = io(URL, { transports: ['websocket'] });
  let me = '', mine = '', hand: Card[] = [];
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

    if (st.phase === 'write') {
      acted.add(key); await wait(2000 + Math.random() * 4000);
      mine = pick(IDEIAS);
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
    } else if (st.phase === 'roll' && winner?.authorId === me) {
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
    if (st.phase === 'skill') { acted.add(key); await wait(2000); const sk = pick([...SKILLS]); await call('dm:skill', { skill: sk }); log('perícia:', sk); }
    if (st.phase === 'narrate') { acted.add(key); await wait(4000); await call('dm:next'); log('próximo turno'); }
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
