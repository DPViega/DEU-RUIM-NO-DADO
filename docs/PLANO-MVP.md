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
Perícias (lista fechada): Atletismo, Acrobacia, Furtividade, Prestidigitação, Arcanismo, Investigação, Percepção, Intuição, Enganação, Persuasão, Intimidação, Atuação.
HP do grupo: 5 corações. Zerou = missão falhou, com cena final cômica.

## Catálogo de efeitos (exemplo: cena "Ponte")

```json
{
  "scene": "bridge",
  "baseDC": 12,
  "layers": {
    "weather": ["clear", "rain", "fog"],
    "bridge": ["intact", "cracked", "broken"],
    "npc_mood": ["calm", "angry", "scared", "asleep"],
    "props": ["chest", "goblin", "hole"]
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

| Fase | Entrega | Esforço |
|---|---|---|
| 0 | Arte da cena 1 (base + 5 camadas), 20 cartas, 6 heróis em sprite | G |
| 1 | Sala + código/QR, entrar, mão de cartas, escrever, votar, revelar, d20 no servidor, efeitos de camada. **Mestre humano** digita narração e escolhe perícia no celular | G |
| 2 | Teste real com 4–6 amigos, 3 sessões. Medir: risadas, turnos pulados, tempo morto, "jogaria de novo?" | P |
| 3 | IA local como mestre + Piper TTS (só se a fase 2 divertir) | M |
| 4 | Cenas 2–4, modo stream, fim de missão polido | G |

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
