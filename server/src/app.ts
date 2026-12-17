import { randomInt } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { join } from 'node:path';
import { networkInterfaces } from 'node:os';
import Fastify from 'fastify';
import { Server, type Socket } from 'socket.io';
import QRCode from 'qrcode';
import { ZodError, type ZodType } from 'zod';
import { CardUsedVote, Empty, GmJoin, RoomJoin, TurnRead, TurnSubmit, TurnVote, type Master, type Voice } from '@drnd/shared';
import { createRouter, type MasterRouter } from './master/router';
import { isAudioHash, pruneAudio } from './master/voice-cache';
import { RoomError, RoomStore } from './rooms';
import { TIMES, TurnError, TurnMachine } from './turn';

export type AppOpts = {
  now?: () => number; rand?: (min: number, max: number) => number; logger?: boolean;
  /** URL pública usada no QR. Sem ela, usa o Host da requisição (só para desenvolvimento). */
  publicUrl?: string;
  /** Origens permitidas no Socket.IO. Vazio = só mesma origem (proxy do Vite ou mesmo domínio). */
  corsOrigins?: string[];
  /** Mestre externo (Gemini/Ollama). Sem ele, só o mestre de regras. */
  master?: Master | null;
  /** Voz externa (ElevenLabs/Piper). Sem ela, só texto no pergaminho. */
  voice?: Voice | null;
  /** Teto por sala: tokens de texto e caracteres de voz. */
  caps?: { tokens: number; chars: number };
  /** Pasta do cache de áudio servido em /audio/:hash. */
  audioDir?: string;
};

type SockData = { code?: string; playerId?: string; gm?: boolean; hits?: number; window?: number };
const RATE_PER_SEC = 20;

/** Dev: troca localhost pelo IP da rede local, para o QR abrir no celular. */
function lanUrl(origin: string): string {
  const u = new URL(origin);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return u.origin;
  const ips = Object.values(networkInterfaces()).flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n!.address);
  const ip = ips.find((a) => a.startsWith('192.168.')) ?? ips.find((a) => a.startsWith('10.')) ?? ips[0];
  if (ip) u.hostname = ip;
  return u.origin;
}
const ROOMS_PER_IP_PER_MIN = 10;

export async function buildApp(opts: AppOpts = {}) {
  const now = opts.now ?? Date.now;
  const rand = opts.rand ?? ((min: number, max: number) => randomInt(min, max));
  const fastify = Fastify({ logger: opts.logger ?? false });
  const io = new Server(fastify.server, {
    maxHttpBufferSize: 8_000,
    ...(opts.corsOrigins?.length ? { cors: { origin: opts.corsOrigins } } : {}),
  });
  const rooms = new RoomStore(now);
  const games = new Map<string, TurnMachine>();
  const routers = new Map<string, MasterRouter>();
  const caps = opts.caps ?? { tokens: 60_000, chars: 20_000 };
  const last = new Map<string, string>();
  const createdBy = new Map<string, number[]>();

  const broadcast = (code: string, force = false) => {
    const g = games.get(code);
    if (!g) return;
    const st = g.publicState(code);
    const json = JSON.stringify(st);
    if (!force && last.get(code) === json) return;
    last.set(code, json);
    io.to(code).emit('state:update', st);
  };
  const sendHands = (code: string) => {
    const g = games.get(code), r = rooms.get(code);
    if (!g || !r) return;
    for (const p of r.players) if (p.socketId) io.to(p.socketId).emit('hand:update', { cards: g.handOf(p.id) });
  };

  fastify.get('/health', async () => ({ ok: true }));
  fastify.get<{ Params: { hash: string } }>('/audio/:hash', async (req, reply) => {
    const { hash } = req.params;
    if (!isAudioHash(hash)) return reply.code(400).send({ error: 'INVALID' });
    const file = opts.audioDir && join(opts.audioDir, `${hash}.mp3`);
    if (!file || !existsSync(file)) return reply.code(404).send({ error: 'NOT_FOUND' });
    return reply.header('cache-control', 'public, max-age=31536000, immutable').type('audio/mpeg').send(createReadStream(file));
  });
  fastify.post('/rooms', async (req, reply) => {
    const t = now();
    const hits = (createdBy.get(req.ip) ?? []).filter((x) => t - x < 60_000);
    if (hits.length >= ROOMS_PER_IP_PER_MIN) return reply.code(429).send({ error: 'RATE_LIMITED' });
    createdBy.set(req.ip, [...hits, t]);
    let created: { code: string; hostToken: string };
    try { created = rooms.create(); } catch { return reply.code(503).send({ error: 'SERVER_FULL' }); }
    const { code, hostToken } = created;
    const router = createRouter({
      room: code, master: opts.master ?? null, voice: opts.voice ?? null, caps,
      log: (o) => fastify.log.info(o),
    });
    routers.set(code, router);
    const g: TurnMachine = new TurnMachine({
      now, rand,
      onMetrics: (m) => fastify.log.info({ msg: 'turn_metrics', room: code, ...m }),
      // Prazo do texto: até o fim da rolagem; depois da perícia travar, só narrações entram.
      requestPlan: (key, input) => { void router.plan(key, input, TIMES.reveal + TIMES.roll, (k, out) => { g.acceptPlan(k, out); broadcast(code); }); },
      requestVoice: opts.voice
        ? (key, narration, npcLine) => {
            void router.speak(key, [{ speaker: 'narrador', text: narration }, { speaker: g.publicState().npc.id, text: npcLine }],
              (k, clip) => { g.acceptVoice(k, clip); broadcast(code); });
          }
        : undefined,
    });
    games.set(code, g);
    // Produção: PUBLIC_URL. Dev: origem da página que criou a sala (a TV), com localhost trocado pelo IP da rede.
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : `${req.protocol}://${req.headers.host}`;
    let base: string;
    try { base = opts.publicUrl ?? lanUrl(origin); } catch { return reply.code(400).send({ error: 'INVALID' }); }
    const qrDataUrl = await QRCode.toDataURL(`${base}/play?code=${code}`, { margin: 1, width: 512 });
    // Fatia: o token do mestre vai no #fragmento (não chega ao servidor). Qualquer um que escaneie vira mestre.
    const gmQrDataUrl = await QRCode.toDataURL(`${base}/gm?code=${code}#t=${encodeURIComponent(hostToken)}`, { margin: 1, width: 256 });
    return { code, hostToken, qrDataUrl, gmQrDataUrl, playUrl: `${base}/play?code=${code}`, gmUrl: `${base}/gm?code=${code}#t=${encodeURIComponent(hostToken)}` };
  });

  const timer = setInterval(() => {
    for (const [code, g] of games) {
      try { g.tick(); broadcast(code); }
      catch (e) { fastify.log.error({ room: code, err: (e as Error).message }, 'tick failed'); }
    }
  }, 250);
  const sweeper = setInterval(() => {
    for (const code of rooms.sweep()) { routers.get(code)?.finish(); routers.delete(code); games.delete(code); last.delete(code); io.in(code).disconnectSockets(true); }
    if (opts.audioDir) pruneAudio(opts.audioDir, 7 * 24 * 3600_000);
    const t = now();
    for (const [ip, hits] of createdBy) if (hits.every((x) => t - x >= 60_000)) createdBy.delete(ip);
  }, 60_000);

  io.on('connection', (socket: Socket) => {
    const data = socket.data as SockData;

    /** Valida, roda e responde. Erros viram código, nunca detalhe interno. */
    const on = <T>(ev: string, schema: ZodType<T>, fn: (body: T) => object | void) => {
      socket.on(ev, (raw: unknown, ack?: (r: object) => void) => {
        const t = now();
        if (!data.window || t - data.window >= 1000) { data.window = t; data.hits = 0; }
        const reply = typeof ack === 'function' ? ack : () => {};
        if ((data.hits = (data.hits ?? 0) + 1) > RATE_PER_SEC) return reply({ error: 'RATE_LIMITED' });
        try {
          reply(fn(schema.parse(raw ?? {})) ?? { ok: true });
        } catch (e) {
          const error = e instanceof ZodError ? 'INVALID'
            : e instanceof RoomError || e instanceof TurnError ? e.message : 'INTERNAL';
          if (error === 'INTERNAL') fastify.log.error({ ev, err: (e as Error).message });
          return reply({ error });
        }
        if (data.code) {
          try { rooms.touch(data.code); broadcast(data.code); sendHands(data.code); }
          catch (e) { fastify.log.error({ ev, err: (e as Error).message }, 'broadcast failed'); }
        }
      });
    };
    const game = () => { const g = data.code && games.get(data.code); if (!g) throw new RoomError('ROOM_NOT_FOUND'); return g; };
    const player = () => { if (!data.playerId) throw new RoomError('NOT_IN_ROOM'); return data.playerId; };
    const gm = () => { if (!data.gm) throw new RoomError('NOT_GM'); return game(); };
    /** Troca de sala/papel: solta cadeiras antigas e sai das salas antigas. */
    const reset = () => {
      for (const d of rooms.detach(socket.id)) { games.get(d.code)?.setConnected(d.playerId, false); broadcast(d.code); }
      for (const r of socket.rooms) if (r !== socket.id) socket.leave(r);
      Object.assign(data, { code: undefined, playerId: undefined, gm: false });
    };

    on('room:join', RoomJoin, ({ code, name, token }) => {
      reset();
      const { playerId, token: t } = rooms.join(code, name, token);
      const { kickedSocketId } = rooms.attach(code, t, socket.id);
      if (kickedSocketId) { io.to(kickedSocketId).emit('kicked'); io.in(kickedSocketId).disconnectSockets(true); }
      Object.assign(data, { code, playerId, gm: false });
      socket.join(code);
      const g = game();
      g.addPlayer(playerId, name);
      g.setConnected(playerId, true);
      return { playerId, token: t };
    });
    on('gm:join', GmJoin, ({ code, hostToken }) => {
      if (!rooms.isHost(code, hostToken)) throw new RoomError('NOT_GM');
      reset();
      Object.assign(data, { code, gm: true });
      socket.join(code);
      broadcast(code, true);
    });
    on('turn:start', Empty, () => { gm().start(); });
    on('turn:submit', TurnSubmit, (b) => { game().submit(player(), b); });
    on('turn:vote', TurnVote, (b) => { game().vote(player(), b); });
    on('turn:cardUsed', CardUsedVote, ({ used }) => { game().cardUsedVote(player(), used); });
    on('dm:next', Empty, () => { gm().skip(); });
    on('dice:roll', Empty, () => { game().roll(player()); });
    on('turn:read', TurnRead, (b) => { game().read(player(), b.page); });

    socket.on('disconnect', () => {
      for (const d of rooms.detach(socket.id)) {
        games.get(d.code)?.setConnected(d.playerId, false);
        broadcast(d.code);
      }
    });
  });

  return {
    fastify, io,
    close: async () => { clearInterval(timer); clearInterval(sweeper); io.close(); await fastify.close(); },
  };
}
