<p align="center">
  <img src="docs/ref/logo-deu-ruim.jpg" alt="DEU RUIM NO DADO! — goblin segurando um d20 que caiu no 1, um pato amaldiçoado e uma ponte quebrando" width="420">
</p>

<h1 align="center">DEU RUIM NO DADO!</h1>

<p align="center">
  <b>Você escreve. O grupo vota. O dado estraga tudo.</b><br>
  Jogo de festa de RPG para 3 a 6 pessoas na mesma sala. A TV é o palco, o celular é o controle.
</p>

<p align="center">
  <img alt="status" src="https://img.shields.io/badge/status-fatia%20vertical-F28C28?style=flat-square">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-1FB5C1?style=flat-square">
  <img alt="testes" src="https://img.shields.io/badge/testes-Vitest-071A3A?style=flat-square">
</p>

---

## Como funciona

Todo mundo olha a mesma cena na TV. Cada um, no próprio celular, escolhe até 2 cartas e escreve o que o grupo faz. A turma vota sem saber quem escreveu. O autor da ideia vencedora rola o d20, e a carta jogada **muda a cena de verdade**: a ponte racha, começa a chover, o Pato fica furioso.

```
 cena na TV ─► cartas + texto (60 s) ─► votação anônima (45 s) ─► revelação
      ▲                                                               │
      │                                                   "usou a carta?" 👍/👎
      │                                                               │
 narração ◄── a carta muda a cena ◄── autor rola o d20 ◄── mestre IA trava a perícia
```

**Ninguém trapaceia o dado:**

- A votação escolhe a **ideia**. O d20 decide o **resultado**. Quem narra é o mestre IA (ou o bot de regras). A IA nunca decide dado, CD nem quem ganha.
- O dado é rolado **no servidor** (`crypto.randomInt`), nunca no celular.
- A dificuldade (CD) segue uma fórmula aberta: base da cena, **+4** se a maioria achou a ideia absurda, **−2** se a carta combina com a perícia e o grupo confirma que ela foi usada.
- **1 natural = DEU RUIM.** A ponte quebra, o Pato surta e você ganha uma complicação na mão.

| Rolagem | Resultado |
|---|---|
| 20 natural | Crítico + evento d100 |
| ≥ CD+5 | Sucesso total |
| CD … CD+4 | Sucesso |
| CD−3 … CD−1 | Sucesso com custo |
| < CD−3 | Falha (a história anda mesmo assim) |
| **1 natural** | **DEU RUIM!** |

## O que torna o jogo diferente

- **Cartas vivas.** A carta vencedora voa até a TV e troca camadas da cena (clima, ponte, humor do NPC, objetos). A cena só usa um catálogo fechado de efeitos.
- **Votação que esconde o autor.** O servidor embaralha as respostas e dá a cada uma um ID aleatório. Ninguém vota em si mesmo.
- **Empate vira show.** O desempate é sorteado no servidor e aparece na TV como roleta.
- **Partida que não morre.** Quem cai volta com o código da sala. A sala só fecha após 60 min sem nenhuma ação, nunca no meio da partida.
- **O Pato.** Mascote, NPC da ponte e cara oficial do "deu ruim".

## Stack

| Peça | Escolha | Por quê |
|---|---|---|
| Linguagem | TypeScript (strict) | Cartas, estado e eventos tipados de ponta a ponta |
| Regras | `shared/` puro + Zod | O mesmo código valida no servidor e no cliente |
| Servidor | Node + Fastify + Socket.IO | Salas em tempo real; o servidor decide tudo |
| Cliente | Vite + React + Tailwind | Telas `/host` (TV) e `/play` (celular); `/gm` só para depuração |
| Estado | Memória do processo | Redis entra só no primeiro playtest público |
| Testes | Vitest + Playwright | Das regras até o turno completo com TV e celulares |

Mestre: bot de regras sem custo, ou IA (Gemini para texto, ElevenLabs para voz) quando configurada. Copie `.env.example` para `.env` e preencha as chaves; elas ficam só no servidor. `MASTER=rules` e `VOICE=none` jogam sem nada pago.

## Rodando

Requer Node 22 ou mais novo.

```bash
npm install
npm test                      # regras, salas, máquina do turno e sockets
npm run start -w server       # servidor em http://localhost:3001
```

```bash
npm run dev -w client        # TV em http://localhost:5173/host, celular em /play
npm run e2e                  # turno completo no navegador (Chromium + WebKit)
```

## Estrutura

```
shared/   regras do dado, catálogo de cartas, schemas Zod, tipos do estado
server/   salas, tokens, máquina do turno, Fastify + Socket.IO
client/   TV (/host), celular (/play) e mestre (/gm)
docs/     brainstorm, plano, mockups e referências visuais
DESIGN.md fonte de verdade visual: paleta, tipografia, telas
```

## Roadmap

- [x] Regras do dado, efeitos das cartas, schemas
- [x] Salas, tokens com hash, reconexão, timeout por inatividade
- [x] Máquina do turno: timers, votação anônima, empate, absurdo, "usou a carta?"
- [x] Servidor em tempo real
- [x] Telas provisórias (TV, celular, mestre)
- [x] Teste ponta a ponta (TV + mestre + 4 celulares, 1 no WebKit)
- [ ] **Portão da fatia vertical**: 3 turnos com gente de verdade
- [ ] Arte final pixel 16-bit da ponte
- [ ] Quest completa de 8 turnos, troca de TV, turno em equipe, sons, anti-troll
- [ ] Pôster final compartilhável e objetivos secretos
- [x] Mestre IA (Gemini) + voz (ElevenLabs), com bot de regras como reserva
- [ ] Mestre IA local (Ollama) na staycloud

## Documentos

- [Brainstorm (PDF)](docs/DeuRuimNoDado-Brainstorm.pdf)
- [Plano da fatia vertical](docs/superpowers/plans/2026-12-16-fatia-vertical.md)
- [DESIGN.md](DESIGN.md)

---

<p align="center"><sub>Nome provisório até a busca de marca. Mundo, heróis, cartas e arte são originais.</sub></p>
