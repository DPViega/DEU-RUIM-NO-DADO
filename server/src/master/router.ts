import {
  MasterOutputSchema,
  type Master, type MasterInput, type MasterOutput, type Voice, type VoiceClip, type VoiceLine,
} from '@drnd/shared';

export type MatchCost = {
  textCalls: number; textFails: number; tokensIn: number; tokensOut: number;
  voiceCalls: number; voiceFails: number; voiceChars: number;
  degraded: 'none' | 'breaker' | 'cap';
};

export type RouterOpts = {
  room: string;
  master: Master | null;
  voice: Voice | null;
  /** Só números e códigos. Nunca texto de resposta nem chave. */
  log: (o: Record<string, unknown>) => void;
  caps: { tokens: number; chars: number };
  now?: () => number;
  voiceTimeoutMs?: number;
};

const BREAKER = 3;

/** Prazo, fallback, disjuntor e teto de custo do mestre externo. Nunca lança: falhou, o jogo segue com o RuleMaster. */
export function createRouter(o: RouterOpts) {
  const now = o.now ?? Date.now;
  const voiceTimeout = o.voiceTimeoutMs ?? 6_000;
  const cost: MatchCost = { textCalls: 0, textFails: 0, tokensIn: 0, tokensOut: 0, voiceCalls: 0, voiceFails: 0, voiceChars: 0, degraded: 'none' };
  // Texto e voz têm disjuntor e teto próprios: voz caída não desliga o texto.
  const st = { text: { streak: 0, off: '' as '' | 'breaker' | 'cap' }, voice: { streak: 0, off: '' as '' | 'breaker' | 'cap' } };
  const sync = () => { cost.degraded = st.text.off || st.voice.off || 'none'; };
  const fail = (k: 'text' | 'voice') => { st[k].streak += 1; if (st[k].streak >= BREAKER && !st[k].off) st[k].off = 'breaker'; sync(); };
  const checkCap = () => {
    if (!st.text.off && cost.tokensIn + cost.tokensOut >= o.caps.tokens) st.text.off = 'cap';
    if (!st.voice.off && cost.voiceChars >= o.caps.chars) st.voice.off = 'cap';
    sync();
  };
  /** Erro do lado do jogo não é falha do mestre e nunca escapa da promessa. */
  const safe = (fn: () => void) => { try { fn(); } catch (e) { o.log({ msg: 'master_accept_error', room: o.room, err: (e as Error).message }); } };

  async function withDeadline<T>(ms: number, run: (s: AbortSignal) => Promise<T>): Promise<T> {
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, rej) => { timer = setTimeout(() => { ctrl.abort(); rej(new Error('timeout')); }, ms); });
    try { return await Promise.race([run(ctrl.signal), timeout]); } finally { clearTimeout(timer); }
  }

  const reasonOf = (e: unknown) => {
    const m = (e as Error)?.message ?? '';
    if (m === 'timeout') return 'timeout';
    const http = /HTTP (\d{3})/.exec(m);
    return http ? `http_${http[1]}` : 'error';
  };

  return {
    async plan(turnKey: number, input: MasterInput, deadlineMs: number, accept: (k: number, out: MasterOutput) => void) {
      if (!o.master || st.text.off) return;
      const t0 = now();
      cost.textCalls += 1;
      try {
        const res = await withDeadline(deadlineMs, (s) => o.master!.plan(input, s));
        cost.tokensIn += res.tokensIn; cost.tokensOut += res.tokensOut;
        const parsed = MasterOutputSchema.safeParse(res.output);
        if (!parsed.success) {
          cost.textFails += 1; fail('text');
          o.log({ msg: 'master_call', room: o.room, kind: 'text', model: o.master.name, ms: now() - t0, ok: false, reason: 'invalid', tokensIn: res.tokensIn, tokensOut: res.tokensOut });
        } else {
          st.text.streak = 0;
          o.log({ msg: 'master_call', room: o.room, kind: 'text', model: o.master.name, ms: now() - t0, ok: true, tokensIn: res.tokensIn, tokensOut: res.tokensOut });
          checkCap();
          safe(() => accept(turnKey, parsed.data));
          return;
        }
      } catch (e) {
        cost.textFails += 1; fail('text');
        o.log({ msg: 'master_call', room: o.room, kind: 'text', model: o.master.name, ms: now() - t0, ok: false, reason: reasonOf(e) });
      }
      checkCap();
    },

    async speak(turnKey: number, lines: VoiceLine[], accept: (k: number, clip: VoiceClip | null) => void) {
      if (!o.voice || st.voice.off) return safe(() => accept(turnKey, null));
      const t0 = now();
      cost.voiceCalls += 1;
      let clip: VoiceClip | null = null;
      try {
        const res = await withDeadline(voiceTimeout, (s) => o.voice!.speak(lines, s));
        cost.voiceChars += res.chars;
        st.voice.streak = 0;
        clip = res.clip;
        o.log({ msg: 'master_call', room: o.room, kind: 'voice', model: o.voice.name, ms: now() - t0, ok: true, hasClip: !!clip, chars: res.chars });
      } catch (e) {
        cost.voiceFails += 1; fail('voice');
        o.log({ msg: 'master_call', room: o.room, kind: 'voice', model: o.voice.name, ms: now() - t0, ok: false, reason: reasonOf(e) });
      }
      checkCap();
      safe(() => accept(turnKey, clip));
    },

    stats: (): MatchCost => ({ ...cost }),
    finish() { o.log({ msg: 'match_cost', room: o.room, ...cost }); },
  };
}

export type MasterRouter = ReturnType<typeof createRouter>;
