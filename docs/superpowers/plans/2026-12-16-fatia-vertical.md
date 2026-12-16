# DEU RUIM NO DADO! — Fatia vertical (portão da fase 0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um turno completo jogável em rede local com arte provisória: entrar → escrever → votar → d20 → camada da cena muda na TV.

**Architecture:** Monorepo TypeScript com 3 pacotes: `shared` (regras puras + schemas Zod), `server` (Fastify + Socket.IO, estado em memória, servidor é a fonte da verdade) e `client` (Vite + React + Tailwind, rotas `/host`, `/play`, `/gm`). Arte provisória = retângulos/emoji em CSS por camada; nenhuma arte final nesta fatia.

**Tech Stack:** Node 22 LTS, TypeScript 5, npm workspaces, Vitest, Fastify 5, Socket.IO 4, Zod 3, pino, qrcode, Vite 6, React 19, Tailwind 4, Playwright.

**Spec:** `docs/brainstorm.html` (versão 2, aprovada em 16/12/2026) e `DESIGN.md`.

**Escopo:** só a fatia vertical. Fase 0b (arte final), reconexão completa, troca de TV (opção C), anti-troll, sons, turno final e dados do pôster ganham plano próprio **depois** que este portão passar.

## Global Constraints

- Linguagem: TypeScript em tudo, `strict: true`.
- Dado: só no servidor, `crypto.randomInt(1, 21)`. Cliente nunca rola.
- CD = base da cena (8–16) +4 se votada absurda −2 se a carta combina com a perícia; limitada a 8–20.
- Bônus da carta (−2 na CD) só vale se a carta combina com a perícia **e** a maioria dos votos 👍/👎 em "usou a carta?" na resposta vencedora for 👍. É também o `cardUsed` da métrica.
- Absurdo: +4 se a maioria dos votos **recebidos pela resposta vencedora** veio com `absurd: true` (denominador = votos na vencedora).
- Mão: recarrega para 4 cartas no início de cada turno (só na fatia).
- Respostas: servidor embaralha a ordem com `crypto.randomInt` e dá a cada uma um id aleatório (`newToken()` cortado em 8 chars) antes da votação.
- Depois do resultado, a fase é `narrate`: o mestre narra em voz alta e toca "Próximo turno". Esse tempo vai em `narrateMs`, separado de `deadMs`.
- Empate no 1º lugar: sorteio no servidor, mostrado na TV como roleta (≈3 s) entre os empatados antes da revelação.
- Faixas: 20 natural crítico; ≥CD+5 sucesso total; CD..CD+4 sucesso; CD−3..CD−1 sucesso com custo; <CD−3 falha; 1 natural falha crítica ("DEU RUIM").
- Texto livre ≤ 120 caracteres; até 2 cartas por resposta; mão de 4.
- Timers: escrever 60 s, votar 45 s.
- Sem voto em si mesmo. Votação anônima até a revelação.
- Perícias: lista fechada de 12 (`shared/src/skills.ts`).
- Sala: timeout de inatividade de 60 min; sem limite duro de sessão.
- Token de jogador/host: `crypto.randomBytes(32)` em base64url; servidor guarda só SHA-256; token nunca em log.
- Toda entrada de socket validada com Zod; payload inválido = evento `error` com código, sem detalhe interno.
- Paleta e tokens só de `DESIGN.md` (`navy #071A3A`, `orange #F28C28`, `cream #FFF3D6`, `teal #1FB5C1`, `red #E8432E`, `red-ink #B8321F`). `red` nunca como texto sobre `cream`.
- Proibido na TV: botões de controle, moedas, HP numérico grande. Mestre humano usa `/gm` no celular, não a TV.
- Nenhuma API paga, nenhuma dependência fora da lista acima sem perguntar.
- Logs: pino JSON, sem texto das respostas nem tokens; só ids, tempos e contagens.

## Review Focus

1. Jogador cai no meio da votação → a votação fecha por tempo ou quando todos os **conectados** votaram; não trava. Teste: Task 5 `closes vote when remaining connected players voted`.
2. Ninguém (ou só 1) enviou resposta → com 0 respostas o turno pula para a narração "a cena segue"; com 1 resposta ela vence direto sem votação. Teste: Task 5 `zero answers skips` / `single answer wins without vote`.
3. Empate no 1º lugar → desempate com `crypto.randomInt` entre os empatados (decisão do plano). Teste: Task 5 `tie broken among tied only` e `tie goes through tiebreak phase`.
4. Mesmo jogador em duas abas → segunda conexão com o mesmo token substitui a primeira; a antiga recebe `kicked`. Teste: Task 4 `same token replaces old socket`.
5. Texto com 121 caracteres, só espaços ou emoji → 121 rejeitado; só espaços rejeitado (`trim` vazio); emoji conta por code point. Teste: Task 3 `answer text limits`.

---

## File Structure

```
package.json                      workspaces: shared, server, client
tsconfig.base.json
shared/src/rules.ts               computeDC, resolveRoll
shared/src/skills.ts              SKILLS (12), CARDS da fatia (4), SCENE_BRIDGE
shared/src/schemas.ts             Zod dos eventos + tipos inferidos
shared/src/state.ts               tipos PublicRoomState, Phase
shared/test/*.test.ts
server/src/tokens.ts              newToken, hashToken
server/src/rooms.ts               RoomStore
server/src/turn.ts                TurnMachine (máquina de fases pura, relógio injetado)
server/src/app.ts                 Fastify + Socket.IO, liga eventos
server/test/*.test.ts
client/src/routes/Host.tsx        TV
client/src/routes/Play.tsx        celular do jogador
client/src/routes/Gm.tsx          celular do mestre
client/src/scene/Scene.tsx        camadas provisórias
client/src/net.ts                 socket + token no localStorage
e2e/turn.spec.ts                  Playwright: 1 TV + 1 GM + 3 jogadores
```

---

### Task 1: Monorepo e regras do dado

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `shared/package.json`, `shared/tsconfig.json`, `shared/src/rules.ts`, `shared/src/skills.ts`, `.gitignore`
- Test: `shared/test/rules.test.ts`

**Interfaces:**
- Produces: `computeDC(base: number, votedAbsurd: boolean, cardMatchesSkill: boolean): number`; `type Outcome = 'critical' | 'full' | 'success' | 'cost' | 'fail' | 'disaster'`; `resolveRoll(roll: number, dc: number): Outcome`; `SKILLS: readonly string[]` (12); `CARDS: Card[]` com `{id, type: 'acao'|'item'|'emocao'|'reviravolta', title, skills: string[], effect: LayerPatch}`; `SCENE_BRIDGE: {id: 'ponte', baseDC: 12, layers: {bridge: 'inteira'|'rachada'|'quebrada', weather: 'limpo'|'chuva', npc: 'pato_calmo'|'pato_furioso'}}`; `type LayerPatch = Partial<typeof SCENE_BRIDGE.layers>`.

- [ ] **Step 1:** `git init`; npm workspaces `shared`, `server`, `client`; Vitest na raiz; `.gitignore` com `node_modules`, `dist`, `.env`.
- [ ] **Step 2: Write the failing test**

```ts
test('computeDC', () => {
  expect(computeDC(12, false, false)).toBe(12);
  expect(computeDC(12, true, false)).toBe(16);
  expect(computeDC(12, false, true)).toBe(10);
  expect(computeDC(16, true, false)).toBe(20);
  expect(computeDC(8, false, true)).toBe(8);   // clamp
  expect(computeDC(18, true, false)).toBe(20); // clamp
});
test('resolveRoll bands at dc 12', () => {
  expect(resolveRoll(20, 12)).toBe('critical');
  expect(resolveRoll(1, 12)).toBe('disaster');
  expect(resolveRoll(17, 12)).toBe('full');
  expect(resolveRoll(16, 12)).toBe('success');
  expect(resolveRoll(12, 12)).toBe('success');
  expect(resolveRoll(11, 12)).toBe('cost');
  expect(resolveRoll(9, 12)).toBe('cost');
  expect(resolveRoll(8, 12)).toBe('fail');
});
test('1 natural is disaster even when dc is 8', () => {
  expect(resolveRoll(1, 8)).toBe('disaster');
});
test('skills and cards', () => {
  expect(SKILLS).toHaveLength(12);
  expect(CARDS).toHaveLength(4);
});
```

- [ ] **Step 3:** Run `npx vitest run shared` → FAIL (módulo não existe).
- [ ] **Step 4:** Implementar `rules.ts` e `skills.ts`. As 4 cartas cobrem os 4 tipos não-maldição; cada `effect` muda 1 camada da ponte (ex.: "Machado cego" → `{bridge: 'rachada'}`).
- [ ] **Step 5:** Run `npx vitest run shared` → PASS.
- [ ] **Step 6:** Commit `feat(shared): regras do dado e catálogo da fatia`.

### Task 2: Efeito da carta conforme o resultado

**Files:**
- Modify: `shared/src/rules.ts`
- Test: `shared/test/effect.test.ts`

**Interfaces:**
- Consumes: `Outcome`, `LayerPatch`, `SCENE_BRIDGE`.
- Produces: `applyOutcome(layers: Layers, card: Card | null, outcome: Outcome): Layers` (puro).

Regra da fatia (decisão do plano, provisória até o catálogo final): `critical`/`full`/`success` aplicam `card.effect`; `cost` aplica `card.effect` e `npc: 'pato_furioso'`; `fail` não muda nada; `disaster` faz `bridge: 'quebrada'` e `npc: 'pato_furioso'`.

- [ ] **Step 1: Write the failing test** — um `expect` por outcome com `CARDS[0]`; `card = null` com `success` devolve layers iguais.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(shared): efeito da carta por resultado`.

### Task 3: Schemas dos eventos

**Files:**
- Create: `shared/src/schemas.ts`, `shared/src/state.ts`
- Test: `shared/test/schemas.test.ts`

**Interfaces:**
- Produces (Zod + `z.infer`):
  - `RoomJoin {code: string(4, A–Z), name: string(1–16, trim), token?: string}`
  - `TurnSubmit {text: string, cardIds: string[] (0–2, únicos)}` — `text` com `trim`, 1–120 **code points** (`[...text].length`).
  - `TurnVote {answerId: string, absurd: boolean}`
  - `CardUsedVote {used: boolean}` (fase `reveal`, só na vencedora; autor não vota)
  - `DmSkill {skill: enum(SKILLS)}`
  - `DiceRoll {}`
  - `type Phase = 'lobby'|'write'|'vote'|'tiebreak'|'reveal'|'skill'|'roll'|'result'|'narrate'`
  - `PublicRoomState {code, phase, deadline: number|null, players: {id, name, connected, score}[], answers: {id, text, cardIds, authorId?: string, votes?: number}[], winnerId: string|null, tiedIds: string[], dc: number|null, roll: number|null, outcome: Outcome|null, layers: Layers}` — `authorId`/`votes` só preenchidos a partir de `reveal`.

- [ ] **Step 1: Write the failing test** `answer text limits`: 120 code points passa; 121 falha; `'   '` falha; 60 emojis passam; 3 cartas falham; cartas repetidas falham.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(shared): schemas dos eventos`.

### Task 4: Salas e tokens

**Files:**
- Create: `server/package.json`, `server/src/tokens.ts`, `server/src/rooms.ts`
- Test: `server/test/rooms.test.ts`

**Interfaces:**
- Produces: `newToken(): string`; `hashToken(t: string): string` (SHA-256 hex); `class RoomStore(now: () => number)` com `create(): {code: string, hostToken: string}`, `join(code, name, token?): {playerId: string, token: string}`, `attach(code, token, socketId): {kickedSocketId?: string}`, `touch(code)`, `sweep(): string[]` (códigos removidos), `get(code)`.
- Código da sala: 4 letras A–Z sem I/O, gerado com `crypto.randomInt`; colisão = gera de novo.

- [ ] **Step 1: Write the failing tests:**
  - `token is stored hashed` — objeto interno não contém o token em texto.
  - `join with same token returns same player` (reconexão simples).
  - `same token replaces old socket` — `attach` 2× devolve `kickedSocketId` igual ao 1º.
  - `max 6 players` — 7º `join` lança `ROOM_FULL`.
  - `inactivity sweep` — `now` avança 59 min: sala fica; avança para 60 min sem `touch`: `sweep()` remove; com `touch` aos 30 min, fica até 90 min.
- [ ] **Step 2:** Run `npx vitest run server` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(server): salas, tokens e timeout de inatividade`.

### Task 5: Máquina do turno

**Files:**
- Create: `server/src/turn.ts`
- Test: `server/test/turn.test.ts`

**Interfaces:**
- Consumes: `computeDC`, `resolveRoll`, `applyOutcome`, schemas da Task 3.
- Produces: `class TurnMachine(opts: {now: () => number, rand: (min: number, max: number) => number})` com `start(playerIds)`, `submit(playerId, TurnSubmit)`, `vote(playerId, TurnVote)`, `setConnected(playerId, bool)`, `cardUsedVote(playerId, used)`, `nextTurn()`, `tick()` (fecha fases vencidas), `chooseSkill(skill)`, `roll(playerId)`, `publicState(): PublicRoomState`. `rand` em produção = `crypto.randomInt`.

- [ ] **Step 1: Write the failing tests:**
  - `write phase lasts 60s` — `tick()` aos 59 s fica em `write`; aos 60 s vai para `vote`.
  - `all submitted ends write early`.
  - `cannot vote for own answer` → erro `SELF_VOTE`.
  - `vote phase lasts 45s`.
  - `closes vote when remaining connected players voted` — 3 jogadores, 1 desconecta, 2 votam → `reveal`.
  - `zero answers skips` → fase `result`, layers iguais.
  - `single answer wins without vote` → `reveal` com esse vencedor.
  - `tie broken among tied only` — `rand` falso escolhe índice; vencedor é um dos empatados.
  - `absurd majority adds 4 to dc` — vencedora com 3 votos, 2 `absurd` → CD 16 na base 12; com 1 de 3 → CD 12.
  - `absurd denominator is winner votes only` — 5 votantes, vencedora com 2 votos ambos `absurd`, outros 3 sem → CD 16.
  - `card bonus needs thumbs up majority` — carta combina com a perícia: 2 👍 de 3 → CD 10; 1 👍 de 3 → CD 12; carta não combina com 3 👍 → CD 12.
  - `answers shuffled with random ids` — com `rand` controlado, ordem em `vote` difere da ordem de envio e nenhum id é `0..n`.
  - `hand refills to 4 each turn` — gastar 2 cartas, `nextTurn()` → mão com 4.
  - `tie goes through tiebreak phase` — empate → fase `tiebreak` com `tiedIds`, dura 3 s, depois `reveal`.
  - `result then narrate waits for gm` — após `result` (2 s) vai para `narrate`; `tick()` não sai de `narrate`; `nextTurn()` volta a `write`.
  - `authors hidden until reveal` — `publicState().answers[*].authorId` undefined em `vote`.
  - `only winner can roll` → outro jogador recebe `NOT_YOUR_ROLL`.
  - `roll 1 is disaster` — `rand` retorna 1 → `outcome 'disaster'`, `layers.bridge 'quebrada'`.
  - `winner scores 1 point per vote`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar. Carta que combina = alguma carta da resposta vencedora tem a perícia escolhida em `skills`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(server): máquina do turno`.

### Task 6: Servidor em tempo real

**Files:**
- Create: `server/src/app.ts`, `server/src/main.ts`
- Test: `server/test/app.test.ts` (socket.io-client contra porta efêmera)

**Interfaces:**
- Consumes: `RoomStore`, `TurnMachine`, schemas.
- Produces: `buildApp(): Promise<{fastify, io}>`. REST: `POST /rooms` → `{code, hostToken, qrDataUrl}`; `GET /health` → `{ok: true}`. Socket (cliente→servidor): `room:join`, `gm:join {code, hostToken}`, `turn:start`, `turn:submit`, `turn:vote`, `dm:skill`, `dice:roll`. Cliente→servidor também: `turn:cardUsed`, `dm:next`. Servidor→cliente: `state:update PublicRoomState` (broadcast para a sala, a cada mudança e a cada `tick`), `hand:update {cards: Card[]}` (só para o dono), `error {code}`, `kicked`. `setInterval(tick, 250)` por sala; `sweep` a cada 60 s.
- Mestre da fatia: o aparelho que tem o `hostToken` abre `/gm`; a TV também usa o `hostToken` só para assistir. (Separar token de mestre fica para o plano da troca de TV.)

- [ ] **Step 1: Write the failing tests:**
  - `health ok`.
  - `invalid payload returns error code` — `turn:submit` com 121 chars → `error {code: 'INVALID'}` e nada muda.
  - `full turn over sockets` — cria sala, 3 jogadores entram, GM inicia, todos enviam, votam, GM escolhe perícia, vencedor rola → último `state:update` tem `phase 'result'` e `roll` entre 1 e 20.
  - `hand is private` — `hand:update` chega só ao socket do dono.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar; rate limit simples por socket: 20 eventos/s, excedente ignorado.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(server): fastify + socket.io`.

### Task 7: Telas provisórias (TV, jogador, mestre)

**Files:**
- Create: `client/` (Vite React TS + Tailwind), `client/src/net.ts`, `client/src/routes/Host.tsx`, `Play.tsx`, `Gm.tsx`, `client/src/scene/Scene.tsx`, `client/src/theme.css`
- Test: `client/src/scene/Scene.test.tsx` (Vitest + Testing Library)

**Interfaces:**
- Consumes: eventos da Task 6, tipos da Task 3.
- Produces: rotas `/host`, `/play?code=XXXX`, `/gm?code=XXXX`; `Scene({layers}: {layers: Layers})` com `data-layer-bridge`, `data-layer-weather`, `data-layer-npc` no DOM.

Telas (conteúdo mínimo, tokens da paleta em `theme.css`):
- **TV:** código grande + QR no lobby; cena; timer; respostas sem autor na votação; revelação com autor e votos; "→ [nome] rola o d20"; número do dado grande; no 1 natural, faixa "DEU RUIM!" em `red` sobre `navy`, ≥ 48 px.
- **Jogador:** entrar (código + apelido); mão de 4; texto com contador 0/120; votar (sem a própria); botão "Rolar" só para o vencedor.
- **Mestre:** iniciar turno; lista das 12 perícias na fase `skill`; botão "Próximo turno" na fase `narrate`.
- **TV `tiebreak`:** roleta passando pelos empatados e parando no sorteado (o resultado já vem do servidor; a animação só mostra).
- **Jogador `reveal`:** 👍/👎 "usou a carta?" na vencedora (o autor não vê).
- Token salvo em `localStorage` com chave `drnd:token:<code>`.

- [ ] **Step 1: Write the failing test** `Scene renders layers` — `layers.bridge='quebrada'` → elemento com `data-layer-bridge="quebrada"`; muda prop → atributo muda.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementar as 3 rotas e a cena (retângulos/emoji por camada; transição CSS de 300 ms; `prefers-reduced-motion` desliga).
- [ ] **Step 4:** Run → PASS; `npm run build -w client` sem erro.
- [ ] **Step 5:** Commit `feat(client): telas provisórias da fatia`.

### Task 8: Teste ponta a ponta e medição do portão

**Files:**
- Create: `e2e/turn.spec.ts`, `playwright.config.ts`, `.claude/launch.json`
- Modify: `server/src/turn.ts` (log pino `turn_metrics`)

**Interfaces:**
- Consumes: tudo acima.
- Produces: log `{"msg":"turn_metrics","room":"XXXX","writeMs":n,"voteMs":n,"deadMs":n,"narrateMs":n,"cardUsed":bool}`. `deadMs` = tempo em `tiebreak`+`reveal`+`skill`+`roll`+`result` sem nenhum evento de cliente; `narrateMs` = tempo em `narrate` até `dm:next`.

- [ ] **Step 1: Write the failing test** `one full turn` — contextos: TV 1920×1080, GM 390×844, 3 jogadores 360×780 (Chromium) e 1 jogador em WebKit 390×844. Fluxo completo; espera na TV `[data-layer-bridge]` mudar de `inteira`; zero erros no console.
- [ ] **Step 2:** Run `npx playwright test` → FAIL.
- [ ] **Step 3:** Ajustar o que faltar; adicionar log `turn_metrics`.
- [ ] **Step 4:** Run `npx playwright test` → PASS; screenshots de TV e celular salvos em `e2e/out/`.
- [ ] **Step 5:** Commit `test(e2e): turno completo da fatia`.

---

**Execução:** nativa, com revisão independente depois da Task 5 e depois da Task 6.

## Portão (fim do plano)

Teste em rede local com 3–6 pessoas reais, 3 turnos seguidos (o mestre reinicia o turno). Passa se:
- nenhum travamento nem dessincronia entre TV e celulares;
- latência percebida do clique até a TV < 300 ms em Wi-Fi doméstico;
- `deadMs` mediano < 10 s;
- grupo pede outro turno sem ser convidado;
- carta vencedora usada (maioria 👍) em pelo menos 2 de 3 turnos (adicionado em 16/12/2026);
- TV sem corte nem placar escondido em 720p, 1080p e 4K (teste automático, feito) e jogável num navegador de TV de verdade (smart TV, Fire Stick ou Android TV) (adicionado em 16/12/2026).

Roteiro e ficha de anotação: `docs/PLAYTEST.md`.

Passou: escrever o plano da fase 0b (arte final) + fase 1. Não passou: anotar o motivo e ajustar o loop antes de qualquer arte.
