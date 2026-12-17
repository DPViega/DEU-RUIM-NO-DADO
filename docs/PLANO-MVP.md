# Plano do MVP

Objetivo do MVP: responder UMA pergunta: **o loop diverte?** Tudo que não ajuda a responder isso fica fora.

## Escopo

| Item | MVP |
|---|---|
| Jogadores | 3–6 |
| Quest | 1, 8 turnos, ~20 min |
| Cenas | 4, cada uma com ~5 efeitos visuais (~20 camadas de arte) |
| Cartas | ~40 (5 tipos × 8) + 10 complicações |
| Mão | 4 cartas, compra 1 por turno, joga até 2 |
| Mestre | **Fase 1: humano.** Fase 2: IA local |
| Modos | TV + sem TV. Stream fica para depois |
| Fora | Combate por iniciativa, XP, desenho, conta, loja, audiência |

## Loop do turno

1. **Cena** (TV): mestre descreve cena + problema. Efeitos ativos visíveis.
2. **Escrever** (celular, 60s): até 2 cartas + texto livre (≤120 caracteres). Carta é opcional.
3. **Votar** (celular, 45s): respostas anônimas, 1 voto, não vota na própria. 👍/👎 "usou a carta?" na resposta votada.
4. **Revelação** (TV): vencedor + autor; pontos = votos recebidos.
5. **Teste**: mestre escolhe a perícia de uma lista fechada; o **sistema** calcula a DC.
6. **Rolar** (celular do autor): servidor sorteia o d20. Celular só anima.
7. **Carta voa** (TV): efeito da carta aplicado conforme o resultado.
8. **Narração**: mestre narra respeitando o resultado. Estado salvo. Próximo turno.

## Regra do dado

- `total = d20 + atributo + carta + item ± situação`. Vantagem/desvantagem: rola 2, fica com o maior/menor.
- **DC calculada pelo sistema, nunca pela IA:**
  `DC = base da cena (8–16) + 4 se o grupo votou "absurdo" − 2 se a carta combina com a perícia`, limitada a 8–20.
- Bônus da carta só vale se a maioria marcou 👍 "usou a carta".

| Total | Resultado | Efeito |
|---|---|---|
| 20 natural | Crítico | Efeito da carta + bônus extra |
| ≥ DC + 5 | Sucesso pleno | Efeito da carta |
| DC a DC + 4 | Sucesso | Efeito da carta |
| DC − 3 a DC − 1 | Sucesso com custo | Efeito da carta + 1 complicação leve |
| < DC − 3 | Falha | Efeito contrário; história avança |
| 1 natural | Falha crítica | Efeito contrário + carta de complicação na mão do autor |

Atributos: Força, Destreza, Constituição, Inteligência, Sabedoria, Carisma (−1 a +3 no MVP).
Perícias (lista oficial desde 16/12/2026 = `shared/src/skills.ts`): Atletismo, Furtividade, Acrobacia, Arcanismo, Medicina, Percepção, Persuasão, Intimidação, Enganação, Performance, Sobrevivência, Engenhoca. Missão com perícia fora da lista é rejeitada pelo schema.
Vantagem: rola 2 d20 e fica com o maior. Só vem de desvio ou evento; no máximo 1 pendente, nunca acumula.
HP do grupo: 5 corações (confirmado em 16/12/2026). −1 só em 1 natural, em falha abaixo de CD−3, ou quando a cena mandar. Sucesso com custo nunca tira coração sozinho. Zerou = missão falhou, mesmo antes do turno final, com cena final cômica.

## Catálogo de efeitos (exemplo: cena "Ponte")

Atualizado em 16/12/2026 para a lista de camadas que a missão A usa (ver "Palco e cenários").

```json
{
  "scene": "bridge",
  "baseDC": 12,
  "layers": {
    "weather": ["clear", "rain", "fog"],
    "bridge": ["intact", "cracked", "broken"],
    "gate": ["closed", "open"],
    "props": ["toll_sign", "backpack_in_river", "fish_stall"]
  },
  "npcSlot": {
    "duck": ["calm", "curious", "angry"],
    "fisher": ["calm", "grumpy"]
  }
}
```

Carta → efeito: `{ "id": "broken-bridge", "type": "twist", "onSuccess": ["bridge:broken"], "onFail": ["bridge:cracked", "hp:-1"] }`.
Efeito sem arte no catálogo = só narração. Ninguém inventa camada nova durante o jogo.

## Estado da sala (fonte da verdade)

```json
{
  "room": "ABCD",
  "turn": 3,
  "scene": "bridge",
  "objective": "Atravessar a ponte",
  "hp": 4,
  "layers": { "weather": "rain", "bridge": "cracked", "npc_mood": "angry" },
  "npcs": [{ "id": "guard", "name": "Brudger", "mood": "angry" }],
  "items": ["rubber-duck-cursed"],
  "history": [{ "turn": 2, "action": "...", "card": "rubber-duck", "roll": 9, "dc": 12, "result": "fail" }],
  "players": [{ "id": "p1", "hero": "grik", "hand": ["..."], "score": 3 }]
}
```

A IA (fase 2) recebe só: estado + ação vencedora + autor + perícia + DC + rolagem + resultado. Devolve JSON validado:
`{ "narration": "...", "layers": { "npc_mood": "scared" } }`. Camada fora do catálogo é descartada.

## Arquitetura e stack: por quê

| Parte | Escolha | Pra que serve | Por que não a alternativa |
|---|---|---|---|
| Plataforma | **Web no navegador** (TV e celular); PWA do host depois | Entrar em 10 s pelo QR, sem instalar, sem conta | App em loja: atrito mata a festa. Tauri/Electron só com gatilho (seção "Plataforma") |
| Linguagem | TypeScript | Tipos de carta, estado e eventos compartilhados entre servidor e cliente | JS puro: erro de formato só aparece no meio da partida |
| Front e back | **Separados no deploy, mesmo repositório** (monorepo `client/`, `server/`, `shared/`) | Front estático; servidor guarda conexões abertas | Juntos no Next.js/Vercel: funções serverless não seguram WebSocket |
| Front | Vite + React + Tailwind | TV e celular são SPA | Next.js: SSR não ajuda num jogo |
| Tempo real | Fastify + Socket.IO | Salas, reconexão, eventos | Supabase Realtime: lógica de jogo ficaria espalhada entre cliente e banco |
| Hospedagem | staycloud (Node + front estático) | Custo zero/baixo, sem limite de tempo de conexão | Vercel: sem WebSocket persistente. Render free: dorme e derruba a sala |
| Estado | Memória do processo | Sala dura ~20 min | Banco agora: complexidade sem ganho |
| Banco | Nenhum no MVP. Depois: PostgreSQL (Supabase) para histórico e cartas | — | — |
| IA mestre (fase 2) | Ollama + modelo 7–8B (Qwen 2.5 / Llama 3.1) na staycloud, **se tiver GPU** | Narração | API paga: só com aval. Sem GPU: CPU leva dezenas de segundos por narração [SUPOSIÇÃO] |
| Voz | Piper TTS pt_BR (fase 2); fase 1 sem voz ou `speechSynthesis` | Ler narração | TTS pago: custo por sessão |
| Dado | Sorteado no servidor (`crypto.randomInt`) | Ninguém trapaceia | No celular: dá para forjar |
| Métricas | Logs JSON do Node (pino) em arquivo, 14 dias; contador de salas, turnos, tempo por turno, erros | Saber se roda e onde trava | Ferramenta paga: desnecessária no MVP |

**Limite em escala:** estado em memória = 1 processo, sem várias cópias. Gatilho para mudar: mais de ~1 máquina ou necessidade de sobreviver a reinício → Redis para salas.

**Regras de negócio principais:** só o host precisa do jogo; convidado entra sem conta; voto anônimo até a revelação; não vota em si mesmo; dado só no servidor; IA nunca decide resultado nem DC; efeito visual só do catálogo.

## Fases

Atualizado em 16/12/2026 (substitui a tabela anterior; mesma ordem do brainstorm).

| Fase | Entrega | Esforço |
|---|---|---|
| 0 · fatia | 1 turno completo, arte provisória. **Feito.** Falta o portão (playtest) | M |
| 0b | Palco em tela cheia (estilo cena 2D: NPC à esquerda, pergaminho, grupo embaixo, HUD). Ponte em camadas PNG (PixelLab + limpeza Piskel/Aseprite) com Pato e Pescador. Kit de interface: pergaminho, corações, impacto, d20, carta voando. 20 cartas + 6 complicações, 4 heróis | G |
| 1 · primeiro | **Mestre IA** (antes da arte): turno roda sem mestre humano, Gemini narra e fala, bot de regras é o fallback. Plano: `docs/superpowers/plans/2026-12-16-mestre-ia.md`. Depois, novo playtest | M |
| 1 | 1 missão completa em dados (desvios, curta 8 / longa 12, 5 corações), voto de missão no lobby, reconexão, troca de TV (C), anti-troll, sons, turno final, turno em equipe, 2º lugar, botão "Começar" na TV (tela cheia + Wake Lock + áudio) | G |
| 2 | Playtest 4–6 amigos × 3 sessões; pôster final; objetivos secretos; PWA do host; mais missões nos mesmos locais | M |
| 3 | IA local como mestre + Piper TTS (só se a fase 2 divertir) | M |
| 4 | Novos locais, +20 cartas, +2 heróis, modo Stream, Redis | G |

Nada da fase 0b em diante é codado antes do portão do playtest passar.

## Plataforma (decisão fechada em 16/12/2026)

- Web primeiro. Jogo na staycloud com domínio próprio. Servidor continua a fonte da verdade.
- TV: navegador da TV, PC/notebook no HDMI, Fire Stick ou Android TV, em tela cheia.
- Celulares: QR code + navegador. Sem instalar, sem conta, sem loja.
- PWA depois, para o host, mesmo código.
- Tauri (preferido) ou Electron: não agora. Só embrulha a tela do host no PC. Gatilhos: vender na Steam, precisar de offline/servidor local, ou navegador de TV ruim no teste real. Sem reescrever.
- App Android TV: só se o navegador das TVs for ruim no teste real. App de celular em loja: quase nunca.
- Código só com web padrão: Fullscreen API, Screen Wake Lock, Web Audio.
- Limites: Wake Lock só em HTTPS ou localhost (no playtest em rede local por http ele não liga); tela cheia e áudio só depois de um toque/clique, por isso a TV precisa de um botão "Começar" na fase 1.

## Cenas (decisão fechada em 16/12/2026)

- Cada cena = PNGs alinhados e do mesmo tamanho que o estado troca (base/rachada/quebrada, clima, expressão do NPC, props). Nunca imagem única.
- Pipeline: mockup de referência → PixelLab gera base e variantes → limpeza no Piskel/Aseprite com a paleta do DESIGN.md → exporta camada por camada.
- Prova só com a ponte. PixelLab pago só depois do portão, 1 mês.

## Pendências

- [ ] Configuração da staycloud: GPU? RAM? (decide a fase 3)
- [ ] Nome do jogo
- [ ] Refazer mockup do lobby e da tela de fim
- [ ] Checklist de segurança 40 itens antes do 1º deploy público (LGPD: só nome/apelido, sala apagada ao fim)

## Eventos aleatórios (d100)

- Gatilhos: início de cena (só comuns), 20/1 natural, carta de Reviravolta vencedora. **Máximo 1 por turno, 2 por cena.**
- Faixas: 01–60 comum (clima/humor) · 61–90 incomum (objeto/personagem) · 91–99 raro (muda o rumo) · 100 lendário.
- MVP: 24 eventos (14/7/2/1). Cresce até 100 depois.
- Todo evento aponta para camadas do catálogo ou efeito genérico de tela. Sem arte = não entra.
- Evento entra no estado; a IA é obrigada a narrar com ele.

```json
{ "id": "sudden-rain", "d100": [1, 12], "rarity": "common", "layers": ["weather:rain"], "dcMod": 1 }
```

## Ideias extras (16/12/2026) e corte de escopo

### Corte da fase 0 (substitui o escopo anterior)
- 1 cena (a ponte), ~5 camadas de efeito.
- 20 cartas + 6 complicações.
- 4 heróis jogáveis (Grik, Bramble, Sir Pipsqueak, Bloop). Os outros 2 entram depois.
- Quando expandir: só depois de um playtest bater as metas da seção "Métricas de playtest".

### Regras novas
| Ideia | Regra | Fase |
|---|---|---|
| Turno final | Turno 8 é o chefe/escolha final. As complicações em jogo voltam todas, no máximo 3, para não travar o turno. | 1 |
| 2º lugar vale | A ideia em 2º lugar vira carta de complicação da cena. Empate no 2º: nenhuma vira. | 1 |
| Resumo final | Tela final gera um pôster/HQ de 3-4 quadros com o título da noite. Montado no navegador (canvas) com as camadas já existentes; sem API de imagem. Botão de baixar PNG. | 2 |
| Objetivos secretos | Cada celular recebe 1. Só objetivos que o sistema confere (ex.: "vença com uma carta de Maldição"). Objetivos de fala ("faça alguém dizer banana") ficam fora: o sistema não verifica. | 2 |
| Reconexão | O servidor é dono do estado. TV ou celular que cai volta com o código da sala + token salvo no localStorage. Sala vive 10 min sem TV. | 1 |
| Migração de host | O host é só uma tela; trocar = outra TV entra com o código. Risco real é o servidor reiniciar: estado em memória some. Gatilho para Redis: primeiro playtest público. | 1 / 3 |
| Anti-troll | Filtro de palavras (lista local), host pode ocultar uma resposta antes da votação, classificação da sala (livre / +16). No modo Stream o filtro fica sempre ligado. | 1 |
| Som | Virar carta, rolar d20, alarme do d100, "oooh" da plateia, fanfarra de crítico. Sons com licença CC0, registrados (item 29 da checklist). | 1 |

### Métricas de playtest
Registradas no log (pino), sem dado pessoal:
- Tempo morto por turno (ninguém agindo), meta < 10 s.
- % de turnos em que a carta vencedora foi usada (maioria 👍), meta > 60%.
- "Jogar de novo?" sim/não no fim, meta > 70% sim.
- Duração total da partida, meta 25-35 min.

## Missões e decisões dos mockups (16/12/2026)

### Estrutura de missões (decisão do Filipe)
- No lobby, o grupo vota 1 missão entre 3 na TV.
- Missão é **arquivo de dados, não código**: objetivo, número de turnos, sequência de cenas, NPCs, situações, cenas de desvio e final.
- **Desvio é o coração:** falha ou ideia absurda leva a uma cena lateral (ex.: vender peixe em vez de ir ao farol) e depois volta ao objetivo, com as consequências guardadas no estado.
- **Locais reutilizáveis** entre missões (ponte, taverna, caverna, salão), com NPCs e situações diferentes em cada missão. Missão nova = escrita + poucas camadas no PixelLab, sem redesenhar o local.
- Começa com **1 missão completa** para provar o formato.
- Duração escolhível: **curta 8 turnos**, **longa 12 turnos**.
- Meta de longo prazo: muitas missões, para não ficar monótono e demorar para zerar.

Proposta técnica (revisável): `shared/content/locations/<id>.json` (camadas e vagas de NPC do local) e `shared/content/missions/<id>.json` (referencia locais por id e traz objetivo, NPCs, situações, desvios e final), validados com Zod no servidor ao carregar. A missão nunca inventa camada: só usa as que o local declara.

Fechado em 16/12/2026:
- **Corações:** os 5 corações ficam. −1 só em 1 natural, em falha abaixo de CD−3, ou quando a cena mandar. Sucesso com custo nunca tira coração sozinho. Um 1 natural que também é falha conta uma vez só.
- **Com 1 missão só:** pula a votação de missão, mostra a carta única e o grupo vota só a duração (8 ou 12 turnos). Com 3 missões prontas, a votação 1 de 3 liga sozinha.
- **Duração estimada:** turno ≈ 2,5–3 min; curta ≈ 20–25 min, longa ≈ 30–36 min. Conferir no playtest.

Primeira missão: **"O Pato Cobrou Pedágio" aprovada** em 16/12/2026 como conteúdo da fase 1 (`docs/missoes/A-pato-cobrou-pedagio.md`). Implementar só depois do portão. Regras que ela fixou para todas as missões:
- **Desvio** é jogado logo depois do turno que o disparou. Na curta, ocupa o lugar do próximo turno marcado `optional` (que sai da missão); turnos de objetivo e o final nunca são opcionais; sem opcional restante, vira narração + carta Complicação. Na longa, adiciona um turno.
- **Coração da cena** (`heartsOnFail`) é extra sobre a regra geral, padrão 0.
- **Turno em equipe:** rola quem rolou menos vezes na missão; empate, roleta visível na TV.

### Os 4 conflitos dos mockups
1. **Corações ficam.** Vida do grupo = 5 corações (já estava neste plano). Zerou = missão falhou, mesmo antes do turno final.
2. **Heróis canônicos vencem:** Grik, Bramble (troll bibliotecário), Sir Pipsqueak (cavaleiro minúsculo), Bloop. Personagens dos mockups (Raposinha, Slime, elfos, mago, Pato jogável) são só referência de layout.
3. **👍/👎 sem contador ao vivo.** Contagem só aparece depois da revelação. (Já é assim no código da fatia.)
4. **Frase do Pato Rei** no jogo base: "O rei exige uma reverência de respeito." A versão alternativa só se um dia existir sala +16.

### Portão e testes
- Critério extra do portão aprovado: carta usada (maioria 👍) em pelo menos 2 de 3 turnos.
- TV testada no e2e em 1280×720, 1920×1080 e 3840×2160 (placar visível e nada cortado na área do turno). Feito em 16/12/2026.

## Cenas, personagens e lutas (decisão fechada em 16/12/2026)

- Referência de formato: fundo 2D ilustrado com NPC grande por cima, sem mapa explorável e sem personagem andando. Mesmo caminho, em pixel art.
- **Cena** = PNGs em camadas alinhadas: fundo, clima, estado do local (ponte intacta/rachada/quebrada), props. O estado do jogo troca a camada.
- **Personagens** = sprites pixel com expressões (Pato calmo/furioso/curioso, heróis, NPCs), gerados no PixelLab e limpos no Piskel/Aseprite com a paleta do DESIGN.md.
- **Luta não é sistema separado:** é um turno de cena com texto livre + carta, votação, d20 no servidor, camada mudando e coração se mexendo. Chefão final = turno em equipe.
- **Só 2D pixel no MVP, nada de 3D:** 3D quebra o sistema de camadas e custa dias por cena.
- Prova primeiro só com a cena da ponte, depois do portão do playtest.

Lista canônica de perícias resolvida: vale a do código (`shared/src/skills.ts`).

## Palco e cenários (decisão fechada em 16/12/2026)

Origem: `docs/missoes/locais-e-missoes-B-C.md`.

Decisões do Filipe:
- **Um palco só, o jogo inteiro:** cena 2D em tela cheia, com NPC grande à esquerda, pergaminho de narração, grupo embaixo, turno, timer e corações. Só as camadas do local mudam. A referência é o palco de jogos de cena 2D como o DungeonBox. Não copiar heróis, missões, nomes nem arte de lá.
- **Luta não muda de tela:** mesma cena, NPC furioso, carta voando e batendo na cena, d20 grande, coração tremendo e som de impacto. O chefão final é o turno em equipe.
- **Arte final:** PixelLab a partir dos mockups, com limpeza no Piskel/Aseprite.
- **Pato oficial (16/12/2026):** pato branco, colete laranja, taco no ombro e sino na mão, cara de bravo. Referência em `art/ref/pato-referencia.jpg`. Substitui o pato amarelo de borracha do mockup 05 e do logo (logo a refazer).
- **Ordem:** primeiro o playtest. Na fase 0b, a prova de arte é só na Ponte. Depois vêm Taverna, Caverna e Salão. O PixelLab pago só entra depois do portão.

Consequências técnicas (registradas para a fase 0b, sem código antes do portão):
- **A TV muda de layout.** Hoje a cena ocupa uma faixa de 44vh, com o conteúdo embaixo (`client/src/scene/Scene.tsx`). O palco passa a ser o fundo em tela cheia. Votação, revelação e placar viram painéis por cima, com o fundo escurecido. O teste e2e em 720p, 1080p e 4K continua valendo.
- **Impacto da luta sem arte nova por NPC.** O tremor e o clarão vêm do CSS sobre o sprite atual. Há um sprite genérico de impacto, com 4 quadros, usado por todos os locais.
- **Tamanho base (proposta, a validar na 0b):** a tela tem 640×360 px de arte, escalada por inteiro: ×2 em 720p, ×3 em 1080p e ×6 em 4K. Sprites ficam na grade de 16 px. No teste grátis do PixelLab, conferir o tamanho máximo de saída. Se não chegar a 640×360, o fundo é montado em partes ou cai para 320×180.

Camadas da Ponte para a missão A:
- **Ficam:** fundo rio/céu; ponte intacta/rachada/quebrada; clima limpo/chuva/neblina (a chuva é usada pelo d100); cancela fechada/aberta; placa de pedágio; mochila no rio.
- **Faltavam:** o **Pescador**, NPC do desvio "vender peixe", com 2 expressões, e a **barraca de peixe**. A barraca também serve ao turno longo 4b, "Feirinha da Ponte".
- **Saem da 0b:** o baú da Ponte (na missão A, o baú está na Caverna) e o Pato molhado (a missão A não usa).
- **Pato:** calmo, curioso e furioso.

O kit de interface é comum a todos os locais e entra na 0b: moldura do pergaminho (9-slice), coração cheio e vazio, impacto (4 quadros), d20 rolando, carta voando com o ícone da carta e retrato do herói. Corações são do grupo: nada de barra de vida por herói, ao contrário do mockup da ponte.

Aprovado pelo Filipe em 16/12/2026:
- **Pescador e barraca de peixe entram na 0b.** Também entram o kit de interface comum e o palco em tela cheia, com votação e placar em painéis por cima. A arte de 640×360 vai ser conferida no teste grátis do PixelLab.
- **Os turnos longos da missão A ficam nos 4 locais.** Os turnos 4b a 7b viram props em locais que já existem:
  - 4b: Ponte, com a barraca de peixe.
  - 5b: Caverna, com as pinturas de reverência na parede. Substitui a "Biblioteca do Bramble".
  - 6b: Caverna, com barco e água.
  - 7b: Salão, com o banquete.
- **Herói jogável nunca é NPC nem tema de missão.**
  - Bramble deixa de ser NPC na missão B e no turno 5b.
  - A ideia H ("O Julgamento do Grik") morre ou troca de personagem.
  - O local futuro "Biblioteca do Bramble" e a ideia F só voltam com um dono que não seja herói.

Lacunas que seguem como nota:
- **Arte nova das missões B e C**, além dos 4 locais:
  - B: disfarce do Pato como camada por cima dos sprites que já existem, mais o prop "dado viciado aberto".
  - C: mensageiro com 2 expressões, placa em branco com o texto em HTML por cima, e peixe falante (sai da barraca de peixe).
  - Pescador e barraca já vêm da missão A.
- **Missão C e palavrão:** a piada depende do filtro anti-troll da fase 1. Em sala livre, o Eco repete com "piii" em cima da palavra.
- **Locais futuros:** nenhum é antecipado. Todos esperam a fase 2 ou uma missão que exija o local.

## Mestre IA (decisão fechada em 16/12/2026)

Motivo: no playtest de 16/12/2026, o único turno registrado teve **83 s de tempo morto** com mestre humano (`deadMs: 83130`, `narrateMs: 23351`). Esperar o mestre trava o ritmo. O mestre humano valeu só para a fatia. Agora o jogo funciona como uma cena 2D de verdade, em que ninguém fica de fora escolhendo perícia.

- **Ordem:** o mestre IA é o primeiro item da fase 1, antes da arte. Depois dele, o playtest é refeito e medido. Plano de implementação: `docs/superpowers/plans/2026-12-16-mestre-ia.md`.
- **Mestres:**
  - `RuleMaster`: bot de regras, sempre disponível, sem IA. É o fallback.
  - `GeminiMaster`: agora, pela API do Gemini, por decisão do Filipe.
  - `OllamaMaster`: depois, rodando na staycloud.
  - Os três seguem o mesmo contrato Zod em `shared/`. A troca é feita por `MASTER=rules|gemini|ollama` e `VOICE=none|elevenlabs|piper`.
- **Medição (tarefa 0, 16/12/2026):** texto `gemini-3.5-flash-lite` com mediana ~2,0 s e as 6 faixas válidas (o `gemini-3.8-flash` deu 503 e timeout no preview). Voz ElevenLabs `eleven_flash_v2_5` em 0,63 a 0,69 s por fala. Elenco em `server/content/cast.json`: narrador George, Pato Callum, Pato Rei Bill, Dona Marmita Jessica, Eco River.
- **Uma chamada de texto por turno.** Ela sai quando a votação fecha e tem prazo até o início da rolagem. Devolve a perícia e as narrações das 6 faixas. Quando o dado cai, o servidor só escolhe a faixa, sem esperar nova chamada.
- **Voz:** ElevenLabs (não Gemini TTS), sai depois do dado. Narrador e Pato têm vozes diferentes. Teto por sala conta tokens do Gemini e caracteres do ElevenLabs, com disjuntor separado para texto e voz. O prazo é 6 s; se estourar, fica só o texto no pergaminho. Falas fixas ficam em cache em disco: abertura, situações da missão, 1 e 20 naturais e as frases-modelo.
- **Perícia sem IA (fallback):** as perícias sugeridas pelo turno somam 2 pontos por palavra-chave encontrada, e as outras somam 1. O texto é comparado sem acento. Em empate, vence a primeira sugerida. Nada é sorteado.
- **Falhas:**
  - Prazo estourado, JSON inválido ou erro da API: entra o `RuleMaster`.
  - 3 falhas seguidas: a sala fica só no `RuleMaster` até o fim da partida.
  - Teto de tokens atingido: só `RuleMaster` e áudio em cache.
  - Sem chave: só `RuleMaster`.
- **Logs:** `master_call` e `match_cost` registram tempo e tokens. Nunca registram o texto das respostas nem a chave.
- **Mestre humano** sai do fluxo normal. A tela do mestre vira debug (pausar, pular, esconder resposta) e só aparece com `?debug=1`. A TV ganha o botão "Começar".

Travas (Filipe, 16/12/2026):
1. A perícia trava no início da rolagem. Se o Gemini responder depois, entrega só as narrações e não muda a perícia.
2. No plano grátis, o Gemini recebe só nome de herói, nunca o nome real do jogador. Antes de abrir ao público, a cobrança fica ativada no projeto Google e a tela mostra um aviso de IA (itens 20 e 30 da checklist).
3. O tempo morto é medido em duas partes: espera do sistema (`systemWaitMs`) e tempo do autor pensando antes de rolar (`rollThinkMs`). O critério do portão é a mediana de `systemWaitMs` abaixo de 10 s.

Dado, CD, corações, flags e desvios nunca vêm da IA. A chave fica só no `.env` do servidor, nunca com prefixo `VITE_`.

Latência esperada:
- Texto: cerca de 1 a 4 s, escondido na revelação. [PROVÁVEL]
- Voz: cerca de 3 a 6 s depois do dado. [SUPOSIÇÃO]
- O spike da Tarefa 0 mede os dois antes de codar.
