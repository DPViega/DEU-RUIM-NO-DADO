import {
  applyOutcome, CARDS, MasterOutputSchema, HEROES, computeDC, resolveRoll, SCENE_BRIDGE, SCENE_BRIDGE_CATALOG,
  MISSION_A, SUCCESS, MAX_BEATS, MAX_FIGHT_BEATS, losesHeart, nextQueue, stepById,
  type Card, type Flag, type Mission, type MissionStep, type Layers, type MasterInput, type MasterOutput, type Outcome, type Phase, type PublicRoomState,
  type Skill, type TurnSubmit, type TurnVote, type VoiceClip,
} from '@drnd/shared';
import { RuleMaster, ruleBand } from './master/rule-master';
import { newToken } from './tokens';

const rules = new RuleMaster();

export const TIMES = {
  write: 60_000, vote: 45_000, tiebreak: 3_000, reveal: 15_000, revealNoCard: 5_000, roll: 20_000, result: 2_000,
  /** Narração: no mínimo isto, mais o tempo de leitura ou do áudio, mais a folga. */
  fightWait: 8_000, pageMin: 9_000, pageMax: 30_000, narrateMin: 6_000, narrateTail: 3_000, readPerChar: 60, voiceTimeout: 6_000,
} as const;
export const HAND_SIZE = 4;

export class TurnError extends Error {}

type TPlayer = { id: string; name: string; connected: boolean; score: number; hand: Card[] };
type Answer = { id: string; authorId: string; text: string; cardIds: string[]; votes: { voterId: string; absurd: boolean }[] };
/** rollThinkMs = autor pensando antes de rolar; systemWaitMs = espera pelo sistema (critério do portão). */
export type TurnMetrics = {
  writeMs: number; voteMs: number; rollThinkMs: number; systemWaitMs: number; narrateMs: number;
  cardUsed: boolean; master: string; voice: boolean;
};
export type TurnOpts = {
  now: () => number;
  rand: (min: number, max: number) => number;
  onMetrics?: (m: TurnMetrics) => void;
  /** Pede o plano a um mestre externo. A resposta volta por acceptPlan(turnKey, …). */
  requestPlan?: (turnKey: number, input: MasterInput) => void;
  /** Pede a voz da narração. A resposta volta por acceptVoice(turnKey, …). */
  requestVoice?: (turnKey: number, narration: string, npcLine: string) => void;
};

export class TurnMachine {
  private players = new Map<string, TPlayer>();
  private phase: Phase = 'lobby';
  private deadline: number | null = null;
  private answers: Answer[] = [];
  private done = new Set<string>();
  private winnerId: string | null = null;
  private tiedIds: string[] = [];
  private cardUsed = new Map<string, boolean>();
  private skill: Skill | null = null;
  private dc: number | null = null;
  private rollValue: number | null = null;
  private outcome: Outcome | null = null;
  private layers: Layers = { ...SCENE_BRIDGE.layers };
  private marks: Partial<Record<Phase, number>> = {};
  private turn = 0;
  private plan: MasterOutput | null = null;
  private planSource = 'rules';
  private skillReason: string | null = null;
  private narration: string | null = null;
  private npcLine: string | null = null;
  private audioHash: string | null = null;
  private rolled = false;
  private textAt: number | null = null;
  private voiceAt: number | null = null;
  private voiceAsked = false;
  private voiceMs = 0;
  private recent: string[] = [];
  // ---- missão ----
  private mission: Mission = MISSION_A;
  private queue: string[] = MISSION_A.steps.map((s) => s.id);
  private idx = 0;
  private hearts = MISSION_A.hearts;
  private flags = new Set<Flag>();
  private rolls: number[] | null = null;
  private ending: PublicRoomState['ending'] = null;
  // ---- cena: dura várias jogadas até ser resolvida ----
  private beat = 1;
  private scenePrompt = '';
  private sceneLog: string[] = [];
  private fight: { foe: string; hp: number; max: number } | null = null;
  private fightBeats = 0;
  private resolved = false;
  /** Cena fechou a favor do grupo (briga vencida ou sucesso). Decide desvio, marcas e final. */
  private sceneWon = false;
  private nextPrompt: string | null = null;
  /** Rodada de briga: cada jogador rola o próprio d20 contra o d20 do inimigo. */
  private fightRolls = new Map<string, number>();
  private foeRoll: number | null = null;
  private fightHits = 0;
  /** Narração em balões: cada um passa quando todos leem ou no tempo de leitura. */
  private lines: PublicRoomState['lines'] = [];
  private page = 0;
  /** Cena resolvida: a IA liga esta cena à próxima. */
  private transition: string | null = null;

  constructor(public opts: TurnOpts) {}

  addPlayer(id: string, name: string): void {
    if (!this.players.has(id)) this.players.set(id, { id, name, connected: true, score: 0, hand: [...CARDS].slice(0, HAND_SIZE) });
  }

  setConnected(id: string, connected: boolean): void {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = connected;
    this.checkEarlyEnd();
    // Saiu alguém: quem ficou pode já ter lido o balão ou rolado na briga.
    if (this.phase === 'narrate' && this.allDone()) this.nextPage();
    if (this.phase === 'roll' && this.fight) this.maybeResolveFight();
  }

  private allDone(): boolean {
    const connected = [...this.players.values()].filter((p) => p.connected);
    return connected.length > 0 && connected.every((p) => this.done.has(p.id));
  }

  handOf(id: string): Card[] { return this.must(id).hand; }

  /** Começa a missão (do lobby ou de novo depois do final, com os mesmos jogadores). */
  start(): void {
    if (this.phase !== 'lobby' && this.phase !== 'end') throw new TurnError('WRONG_PHASE');
    this.queue = this.mission.steps.map((s) => s.id);
    this.idx = 0; this.turn = 0; this.hearts = this.mission.hearts; this.flags.clear(); this.ending = null;
    this.layers = { ...SCENE_BRIDGE.layers }; this.recent = [];
    this.openScene();
    this.resetTurn();
  }

  /** Host/debug: pula o resto da narração. O turno também avança sozinho. */
  skip(): void {
    this.need('narrate');
    this.advance();
  }

  private step(): MissionStep { return stepById(this.mission, this.queue[Math.min(this.idx, this.queue.length - 1)])!; }

  /** Abre a cena do passo atual: pergunta de abertura, diálogo limpo, sem briga. */
  private openScene(transition: string | null = null): void {
    this.beat = 1; this.fight = null; this.fightBeats = 0; this.sceneLog = [];
    this.resolved = false; this.sceneWon = false; this.nextPrompt = null; this.transition = null;
    this.scenePrompt = transition ?? this.step().prompt;
  }

  /**
   * Fim da narração. Cena não resolvida: continua no mesmo lugar, com a pergunta que nasceu da resposta do NPC.
   * Resolvida: atualiza a fila (desvios), abre a próxima cena ou fecha a missão.
   */
  private advance(): void {
    const step = this.step();
    if (this.hearts > 0 && !this.resolved) {
      this.beat += 1;
      this.scenePrompt = this.nextPrompt
        ?? (this.fight ? `Briga com ${this.fight.foe}! Qual é o próximo golpe do grupo?` : `${step.npc.name} espera a resposta. E agora, o que vocês fazem?`);
      this.nextPrompt = null;
      return this.resetTurn();
    }
    // Marcas e desvios valem pelo desfecho da cena, não por jogada.
    const won = this.sceneWon;
    if (step.flag) this.flags.add(step.flag);
    if (!won && step.onFail?.flag) this.flags.add(step.onFail.flag);
    this.queue = nextQueue(this.mission, this.queue, this.idx, won ? 'success' : 'fail');
    this.idx += 1;
    // A transição da IA só vale se a fila não mudou (desvio troca a próxima cena).
    const sameNext = this.queue[this.idx] === this.plannedNext;
    if (this.hearts > 0 && this.idx < this.queue.length) { this.openScene(sameNext ? this.transition : null); return this.resetTurn(); }
    if (this.marks.narrate !== undefined) this.emitMetrics();
    const kind = this.hearts <= 0 ? 'dead' : step.final && won ? 'good' : 'bad';
    this.ending = { kind, text: this.mission.ending[kind] };
    this.enter('end', null);
  }
  nextTurn(): void { this.skip(); }

  /** Chave do turno atual: respostas de mestre/voz com outra chave são ignoradas. */
  get turnKey(): number { return this.turn; }

  /**
   * Plano de um mestre externo. Antes da rolagem começar, troca tudo.
   * Durante a rolagem, só as narrações: a perícia já travou. Depois do dado, nada.
   */
  acceptPlan(turnKey: number, out: MasterOutput): void {
    if (turnKey !== this.turn || this.rolled || !this.plan) return;
    const ok = MasterOutputSchema.safeParse(out);
    if (!ok.success) return;
    out = ok.data;
    if (this.phase === 'roll') {
      this.plan = { ...this.plan, outcomes: { ...this.plan.outcomes, ...out.outcomes } };
    } else if (this.phase === 'reveal') {
      this.plan = { ...out, outcomes: { ...this.plan.outcomes, ...out.outcomes } };
    } else return;
    this.planSource = 'external';
    if (this.fight && this.phase === 'roll') this.maybeResolveFight();
  }

  acceptVoice(turnKey: number, clip: VoiceClip | null): void {
    if (turnKey !== this.turn || this.voiceAt !== null) return;
    this.voiceAt = this.opts.now();
    if (!clip) return;
    this.audioHash = clip.hash;
    this.voiceMs = clip.ms;
    // A voz lê só o 1º balão (o do Mestre).
    if (this.phase === 'narrate' && this.page === 0) this.deadline = Math.max(this.deadline ?? 0, this.opts.now() + clip.ms + TIMES.narrateTail);
  }

  private resetTurn(): void {
    this.turn += 1;
    if (this.phase === 'narrate' && this.marks.narrate !== undefined) this.emitMetrics();
    for (const p of this.players.values()) p.hand = [...CARDS].slice(0, HAND_SIZE);
    this.answers = []; this.winnerId = null; this.tiedIds = []; this.cardUsed.clear();
    this.skill = null; this.dc = null; this.rollValue = null; this.outcome = null; this.marks = {};
    this.plan = null; this.planSource = 'rules'; this.skillReason = null; this.narration = null; this.npcLine = null;
    this.fightRolls.clear(); this.foeRoll = null; this.fightHits = 0; this.lines = []; this.page = 0;
    this.audioHash = null; this.rolls = null; this.rolled = false; this.textAt = null; this.voiceAt = null; this.voiceAsked = false; this.voiceMs = 0;
    this.enter('write', TIMES.write);
  }

  submit(id: string, body: TurnSubmit): void {
    const p = this.must(id);
    this.need('write');
    if (this.done.has(id)) throw new TurnError('ALREADY_DONE');
    const cards = body.cardIds.map((cid) => p.hand.find((c) => c.id === cid));
    if (cards.some((c) => !c)) throw new TurnError('CARD_NOT_IN_HAND');
    p.hand = p.hand.filter((c) => !body.cardIds.includes(c.id));
    this.answers.push({ id: '', authorId: id, text: body.text, cardIds: body.cardIds, votes: [] });
    this.done.add(id);
    this.checkEarlyEnd();
  }

  vote(id: string, body: TurnVote): void {
    this.must(id);
    this.need('vote');
    const a = this.answers.find((x) => x.id === body.answerId);
    if (!a) throw new TurnError('NO_SUCH_ANSWER');
    if (a.authorId === id) throw new TurnError('SELF_VOTE');
    for (const x of this.answers) x.votes = x.votes.filter((v) => v.voterId !== id);
    a.votes.push({ voterId: id, absurd: body.absurd });
    this.done.add(id);
    this.checkEarlyEnd();
  }

  cardUsedVote(id: string, used: boolean): void {
    this.must(id);
    this.need('reveal');
    if (this.winner()?.authorId === id) throw new TurnError('NOT_ALLOWED');
    if (this.winnerCards().length === 0) throw new TurnError('NO_CARD');
    this.cardUsed.set(id, used);
    this.done.add(id);
    this.checkEarlyEnd();
  }

  /** Trava a perícia (a do mestre externo se chegou, senão a do mestre de regras) e abre a rolagem. */
  private lockSkill(): void {
    const w = this.winner()!;
    const skill = this.plan!.skill as Skill;
    this.skill = skill;
    this.skillReason = this.plan!.reason;
    const matches = this.winnerCards().some((c) => c.skills.includes(skill));
    const st = this.step();
    const mod = Object.entries(st.dcIf ?? {}).reduce((n, [f, d]) => n + (this.flags.has(f as Flag) ? d : 0), 0);
    this.dc = computeDC(st.dc + mod + (this.plan!.dcMod ?? 0), this.isAbsurd(w), matches && this.cardWasUsed());
    this.enter('roll', TIMES.roll);
  }

  roll(id: string): void {
    this.need('roll');
    if (this.fight) {
      this.must(id);
      if (this.fightRolls.has(id)) throw new TurnError('ALREADY_DONE');
      this.fightRolls.set(id, this.opts.rand(1, 21));
      this.done.add(id);
      this.maybeResolveFight();
      return;
    }
    if (this.winner()?.authorId !== id) throw new TurnError('NOT_YOUR_ROLL');
    this.doRoll();
  }

  /**
   * Todos rolaram: resolve se a narração da IA já chegou (ou não há IA).
   * Senão espera até TIMES.fightWait pela IA; o tick resolve no prazo com o mestre de regras.
   */
  private maybeResolveFight(): void {
    const connected = [...this.players.values()].filter((p) => p.connected).map((p) => p.id);
    if (!connected.every((x) => this.fightRolls.has(x))) return;
    if (this.planSource === 'external' || !this.opts.requestPlan) return this.resolveFight();
    this.deadline = Math.min(this.deadline ?? Infinity, this.opts.now() + TIMES.fightWait);
  }

  /** Briga: sem votação. Todo mundo escreveu o golpe; abre a rolagem de todos e pede a narração da rodada. */
  private enterFightRoll(): void {
    const input = this.input();
    this.plan = rules.planSync(input, []);
    this.skill = this.plan.skill as Skill;
    this.dc = null;
    this.enter('roll', TIMES.roll);
    this.opts.requestPlan?.(this.turn, input);
  }

  /**
   * Cada jogador acerta se o d20 dele passar o d20 do inimigo (20 natural = 2 de dano).
   * Ninguém acertou: o inimigo bate e o grupo perde um coração. Quem não rolou a tempo, o servidor rola.
   */
  private resolveFight(): void {
    for (const p of this.players.values()) if (p.connected && !this.fightRolls.has(p.id)) this.fightRolls.set(p.id, this.opts.rand(1, 21));
    const foe = this.opts.rand(1, 21);
    this.foeRoll = foe;
    const rolls = [...this.fightRolls.values()];
    this.fightHits = 0;
    for (const [id, r] of this.fightRolls) {
      const hit = r === 20 ? 2 : r > foe ? 1 : 0;
      this.fightHits += hit;
      const p = this.players.get(id);
      if (p) p.score += hit; // quem acerta pontua
    }
    this.rollValue = Math.max(...rolls, 0);
    const left = (this.fight?.hp ?? 0) - this.fightHits;
    const outcome: Outcome = left <= 0 ? 'critical' : this.fightHits >= 2 ? 'full' : this.fightHits === 1 ? 'success'
      : foe === 20 || (rolls.length > 0 && rolls.every((r) => r === 1)) ? 'disaster' : 'fail';
    this.finishRoll(outcome);
  }

  private doRoll(): void {
    const st = this.step();
    this.rollValue = this.opts.rand(1, 21);
    if (st.advantageIf && this.flags.has(st.advantageIf)) {
      const second = this.opts.rand(1, 21);
      this.rolls = [this.rollValue, second];
      this.rollValue = Math.max(this.rollValue, second);
    }
    this.finishRoll(resolveRoll(this.rollValue, this.dc!));
  }

  /** Resultado decidido: corações, narração da faixa, julgamento da cena e voz. */
  private finishRoll(outcome: Outcome): void {
    this.rolled = true;
    const st = this.step();
    this.outcome = outcome;
    if (losesHeart(outcome)) this.hearts = Math.max(0, this.hearts - 1);
    const cards = this.winnerCards();
    const card = cards.find((c) => this.skill && c.skills.includes(this.skill)) ?? cards[0] ?? null;
    const band = this.plan!.outcomes[outcome] ?? ruleBand(this.input(), outcome);
    this.judge(outcome, band);
    this.layers = mergeLayers(this.layers, applyOutcome(this.layers, card, outcome), card, band.layers ?? {});
    this.narration = band.narration;
    this.npcLine = band.npcLine || null;
    const npcName = st.npc.name;
    const said = (band.dialogue?.length ? band.dialogue : [
      { who: 'mestre' as const, text: band.narration },
      ...(band.npcLine ? [{ who: 'npc' as const, text: band.npcLine }] : []),
    ]);
    // O NPC sempre responde: sem fala da IA, entra a fala pronta do mestre de regras.
    const lines = said.some((l) => l.who === 'npc') ? [...said] : [...said, { who: 'npc' as const, text: ruleBand(this.input(), outcome).npcLine }];
    // O Mestre sempre abre: é o balão que a voz lê.
    if (lines[0]?.who !== 'mestre') lines.unshift({ who: 'mestre' as const, text: band.narration });
    this.lines = lines.filter((l) => l.text).map((l) => ({ who: l.who, name: l.who === 'npc' ? npcName : 'Mestre', text: l.text }));
    if (!this.npcLine) this.npcLine = this.lines.find((l) => l.who === 'npc')?.text ?? null;
    this.recent = [...this.recent, band.narration.slice(0, 120)].slice(-3);
    this.sceneLog = [...this.sceneLog, `Mestre: ${band.narration}`.slice(0, 200), ...(band.npcLine ? [`${st.npc.name}: ${band.npcLine}`.slice(0, 200)] : [])].slice(-6);
    this.enter('result', TIMES.result);
    this.textAt = this.opts.now();
    if (this.opts.requestVoice) {
      this.voiceAsked = true;
      this.opts.requestVoice(this.turn, this.lines[0]?.text ?? band.narration, '');
    }
  }

  /**
   * O dado manda; a IA só conduz. Crítico/total resolvem sempre; sucesso e custo resolvem se a IA não pedir mais;
   * falha nunca resolve e, com agressão, abre a briga. Na briga, cada acerto tira vida do inimigo.
   * Passou do limite de jogadas: a história segue de qualquer jeito.
   */
  private judge(outcome: Outcome, band: { resolved?: boolean; next?: string; fight?: boolean }): void {
    const ok = SUCCESS.includes(outcome);
    if (this.fight) {
      this.fightBeats += 1;
      this.fight = { ...this.fight, hp: Math.max(0, this.fight.hp - this.fightHits) };
      this.resolved = this.fight.hp === 0 || this.fightBeats >= MAX_FIGHT_BEATS;
      this.sceneWon = this.fight.hp === 0; // limite com o inimigo de pé: a história segue, mas perdendo
    } else {
      this.resolved = outcome === 'critical' || outcome === 'full' ? true : ok ? band.resolved ?? true : false;
      this.sceneWon = this.resolved && ok;
      if (!ok && band.fight) {
        const st = this.step();
        const foe = st.foe ?? { name: st.npc.name, hp: 3 };
        this.fight = { foe: foe.name, hp: foe.hp, max: foe.hp };
        this.fightBeats = 0;
      } else if (!this.resolved && this.beat >= MAX_BEATS) this.resolved = true;
    }
    this.nextPrompt = this.resolved ? null : band.next?.trim() || null;
    this.transition = this.resolved && this.sceneWon ? band.next?.trim() || null : null;
  }

  private pageMs(i: number): number {
    const chars = this.lines[i]?.text.length ?? 0;
    const voice = i === 0 ? this.voiceMs : 0;
    return Math.min(TIMES.pageMax, Math.max(TIMES.pageMin, chars * TIMES.readPerChar, voice) + TIMES.narrateTail);
  }

  private enterNarrate(): void {
    if (!this.lines.length && this.narration) this.lines = [{ who: 'mestre', name: 'Mestre', text: this.narration }];
    this.page = 0;
    this.enter('narrate', this.pageMs(0));
  }

  /** Jogador leu o balão. Todo mundo leu: próximo balão. */
  read(id: string, page: number): void {
    this.must(id);
    this.need('narrate');
    if (page !== this.page) return; // toque atrasado ou repetido de outro balão
    this.done.add(id);
    if (this.allDone()) this.nextPage();
  }

  private nextPage(): void {
    this.page += 1;
    if (this.page >= this.lines.length) return this.advance();
    this.done.clear();
    this.deadline = this.opts.now() + this.pageMs(this.page);
  }

  tick(): void {
    if (this.deadline === null || this.opts.now() < this.deadline) return;
    switch (this.phase) {
      case 'write': return this.closeWrite();
      case 'vote': return this.closeVote();
      case 'tiebreak': return this.enterReveal();
      case 'reveal': return this.lockSkill();
      case 'roll': return this.fight ? this.resolveFight() : this.doRoll(); // sumiu: servidor rola por ele
      case 'result': return this.enterNarrate();
      case 'narrate': return this.nextPage();
    }
  }

  publicState(code = ''): PublicRoomState {
    const revealed = ['reveal', 'roll', 'result', 'narrate'].includes(this.phase);
    const listed = this.phase !== 'write' && this.phase !== 'lobby';
    return {
      code,
      phase: this.phase,
      turn: this.turn,
      prompt: this.turn ? this.scenePrompt : '',
      deadline: this.deadline,
      players: [...this.players.values()].map(({ id, name, connected, score }) => ({ id, name, connected, score, hero: this.heroOf(id) })),
      answers: listed
        ? this.answers.map((a) => ({
            id: a.id, text: a.text, cardIds: a.cardIds,
            ...(revealed ? { authorId: a.authorId, votes: a.votes.length } : {}),
          }))
        : [],
      winnerId: this.phase === 'tiebreak' ? null : this.winnerId,
      tiedIds: this.tiedIds,
      doneIds: [...this.done],
      skill: this.skill,
      dc: this.dc,
      roll: this.rollValue,
      outcome: this.outcome,
      layers: this.layers,
      skillReason: this.phase === 'roll' || this.rolled ? this.skillReason : null,
      narration: this.rolled && this.phase !== 'roll' ? this.narration : null,
      npcLine: this.rolled && this.phase !== 'roll' ? this.npcLine : null,
      audioHash: this.audioHash,
      location: this.step().location,
      npc: this.step().npc,
      hearts: this.hearts,
      mission: { title: this.mission.title, step: Math.min(this.idx + 1, this.queue.length), total: this.queue.length, final: !!this.step().final },
      detour: !this.mission.steps.some((s) => s.id === this.step().id),
      rolls: this.rolled && this.phase !== 'roll' ? this.rolls : null,
      ending: this.ending,
      beat: this.beat,
      fight: this.fight,
      fightRolls: this.fight && (this.phase === 'roll' || this.foeRoll !== null)
        ? [...this.players.values()].filter((p) => p.connected || this.fightRolls.has(p.id)).map((p) => {
            const roll = this.fightRolls.get(p.id) ?? null;
            const shown = this.foeRoll !== null;
            return { id: p.id, roll: shown || this.phase === 'roll' ? roll : null, hit: shown && roll !== null ? (roll === 20 ? 2 : roll > this.foeRoll! ? 1 : 0) : 0 };
          })
        : null,
      foeRoll: this.foeRoll,
      lines: this.phase === 'narrate' ? this.lines.slice(0, this.page + 1) : [],
      page: this.page,
    };
  }

  /** Autor da resposta vencedora (para o servidor saber quem rola). */
  winnerAuthorId(): string | null { return this.winner()?.authorId ?? null; }

  // ---- internos ----

  private closeWrite(): void {
    for (let i = this.answers.length - 1; i > 0; i--) {
      const j = this.opts.rand(0, i + 1);
      [this.answers[i], this.answers[j]] = [this.answers[j], this.answers[i]];
    }
    for (const a of this.answers) a.id = newToken().slice(0, 8);
    if (this.answers.length === 0) {
      this.narration = `Ninguém disse nada. ${this.step().npc.name} boceja e a cena segue.`;
      this.rolled = true;
      if (this.fight) this.fightBeats += 1;
      this.resolved = this.fight ? this.fightBeats >= MAX_FIGHT_BEATS : this.beat >= MAX_BEATS;
      this.sceneWon = false;
      this.nextPrompt = null;
      this.sceneLog = [...this.sceneLog, 'Mestre: o grupo ficou em silêncio.'].slice(-6);
      return this.enter('result', TIMES.result);
    }
    if (this.fight) return this.enterFightRoll();
    if (this.answers.length === 1) { this.winnerId = this.answers[0].id; return this.enterReveal(); }
    this.enter('vote', TIMES.vote);
  }

  private closeVote(): void {
    const max = Math.max(...this.answers.map((a) => a.votes.length));
    const top = this.answers.filter((a) => a.votes.length === max);
    const pick = top.length > 1 ? top[this.opts.rand(0, top.length)] : top[0];
    this.winnerId = pick.id;
    if (top.length > 1) { this.tiedIds = top.map((a) => a.id); return this.enter('tiebreak', TIMES.tiebreak); }
    this.enterReveal();
  }

  /** Pontua só quando o vencedor aparece (não vaza o sorteio na roleta). */
  private enterReveal(): void {
    const w = this.winner()!;
    this.must(w.authorId).score += w.votes.length;
    const input = this.input();
    this.plan = rules.planSync(input, this.winnerCards().flatMap((c) => c.skills));
    this.enter('reveal', this.winnerCards().length ? TIMES.reveal : TIMES.revealNoCard);
    this.opts.requestPlan?.(this.turn, input);
  }

  /** Entrada do mestre: só heróis, nunca o nome real do jogador. */
  private input(): MasterInput {
    const w = this.winner() ?? {
      id: '', authorId: '', cardIds: [], votes: [],
      text: this.answers.map((a) => `${this.heroOf(a.authorId)}: ${a.text}`).join(' | ').slice(0, 500),
    };
    const st = this.step();
    const card = this.winnerCards()[0];
    const ponte = st.location === 'ponte';
    return {
      v: 1, lang: 'pt-BR', rating: '16', // grupo pediu palavrão liberado; vira opção no lobby depois
      turn: {
        n: this.idx + 1, total: this.queue.length, sceneId: st.location, prompt: this.scenePrompt.slice(0, 300), goal: st.goal.slice(0, 200),
        beat: this.fight ? this.fightBeats + 1 : this.beat, maxBeats: this.fight ? MAX_FIGHT_BEATS : MAX_BEATS, suggestedSkills: st.skills.slice(0, 3),
      },
      scene: {
        catalog: ponte ? SCENE_BRIDGE_CATALOG : {}, current: ponte ? { ...this.layers } : {},
        npc: { id: st.npc.id, name: st.npc.name, mood: ponte && st.npc.id === 'pato' ? this.layers.npc : 'neutro' },
        fight: this.fight,
      },
      party: { hearts: this.hearts, heroes: [...this.players.keys()].map((id) => this.heroOf(id)).slice(0, 8) },
      winner: { hero: w.authorId ? this.heroOf(w.authorId) : 'Grupo', text: w.text.slice(0, 500), card: card ? { id: card.id, name: card.title, type: card.type } : null, absurd: this.isAbsurd(w) },
      recent: this.sceneLog,
      nextScene: this.nextSceneInfo(),
    };
  }

  /** Próxima cena se esta resolver com vitória (sem desvio). Guarda o id para validar a transição. */
  private plannedNext: string | undefined;
  private nextSceneInfo(): MasterInput['nextScene'] {
    const id = this.queue[this.idx + 1];
    this.plannedNext = id;
    const n = id ? stepById(this.mission, id) : undefined;
    return n ? { prompt: n.prompt.slice(0, 300), goal: n.goal.slice(0, 200), npc: n.npc.name, location: n.location } : null;
  }

  /** Herói por ordem de entrada. Até existir escolha de herói (fase 1). */
  private heroOf(id: string): string {
    const i = [...this.players.keys()].indexOf(id);
    const h = HEROES[i % HEROES.length];
    return i < HEROES.length ? h : `${h} ${Math.floor(i / HEROES.length) + 1}`;
  }

  private isAbsurd(w: Answer): boolean { return w.votes.filter((v) => v.absurd).length * 2 > w.votes.length; }

  private checkEarlyEnd(): void {
    const connected = [...this.players.values()].filter((p) => p.connected).map((p) => p.id);
    if (this.phase === 'write' && connected.every((id) => this.done.has(id))) this.closeWrite();
    else if (this.phase === 'vote' && connected.every((id) => this.done.has(id) || !this.answers.some((x) => x.authorId !== id))) this.closeVote(); // quem só tem a própria ideia para votar não trava a votação
    else if (this.phase === 'reveal' && this.winnerCards().length > 0) {
      const author = this.winner()?.authorId;
      if (connected.filter((id) => id !== author).every((id) => this.cardUsed.has(id))) this.lockSkill();
    }
  }

  private cardWasUsed(): boolean {
    const v = [...this.cardUsed.values()];
    return v.length > 0 && v.filter(Boolean).length * 2 > v.length;
  }

  private winner(): Answer | undefined { return this.answers.find((a) => a.id === this.winnerId); }
  private winnerCards(): Card[] {
    return (this.winner()?.cardIds ?? []).map((id) => CARDS.find((c) => c.id === id)!).filter(Boolean);
  }

  private enter(phase: Phase, ms: number | null): void {
    this.phase = phase;
    this.deadline = ms === null ? null : this.opts.now() + ms;
    this.done.clear();
    this.marks[phase] = this.opts.now();
  }

  private emitMetrics(): void {
    const m = this.marks, now = this.opts.now();
    const voteEnd = m.tiebreak ?? m.reveal ?? m.result ?? now;
    this.opts.onMetrics?.({
      writeMs: (m.vote ?? m.reveal ?? m.result ?? now) - (m.write ?? now),
      voteMs: m.vote !== undefined ? voteEnd - m.vote : 0,
      rollThinkMs: m.roll !== undefined && m.result !== undefined ? m.result - m.roll : 0,
      systemWaitMs: this.systemWait(),
      narrateMs: now - (m.narrate ?? now),
      cardUsed: this.cardWasUsed(),
      master: this.planSource,
      voice: this.audioHash !== null,
    });
  }

  /**
   * Espera do sistema: tempo em que ninguém pode agir. Conta desempate, revelação sem carta (ninguém vota),
   * animação do resultado e a voz chegando depois do início da narração. Não conta escrever, votar
   * nem o autor pensando antes de rolar (rollThinkMs).
   */
  private systemWait(): number {
    const m = this.marks, now = this.opts.now();
    let idle = 0;
    if (m.tiebreak !== undefined && m.reveal !== undefined) idle += m.reveal - m.tiebreak;
    if (m.reveal !== undefined && m.roll !== undefined && this.winnerCards().length === 0) idle += m.roll - m.reveal;
    if (m.result !== undefined && m.narrate !== undefined) idle += m.narrate - m.result;
    if (this.voiceAsked && this.textAt !== null && m.narrate !== undefined) {
      const arrived = Math.min(this.voiceAt ?? now, this.textAt + TIMES.voiceTimeout, now);
      idle += Math.max(0, arrived - m.narrate);
    }
    return idle;
  }


  private need(phase: Phase): void { if (this.phase !== phase) throw new TurnError('WRONG_PHASE'); }
  private must(id: string): TPlayer {
    const p = this.players.get(id);
    if (!p) throw new TurnError('NOT_IN_ROOM');
    return p;
  }
}

/**
 * Camadas finais: o servidor vence. A IA só mexe em camada que o resultado/carta não tocaram,
 * e só com valor do catálogo da cena.
 */
function mergeLayers(prev: Layers, server: Layers, card: Card | null, ai: Record<string, string>): Layers {
  const out: Record<string, string> = { ...prev };
  for (const [k, v] of Object.entries(ai)) {
    const allowed = (SCENE_BRIDGE_CATALOG as Record<string, string[]>)[k];
    if (allowed?.includes(v)) out[k] = v;
  }
  for (const k of Object.keys(server) as (keyof Layers)[]) {
    if (server[k] !== prev[k] || (card?.effect && k in card.effect)) out[k] = server[k];
  }
  return out as Layers;
}
