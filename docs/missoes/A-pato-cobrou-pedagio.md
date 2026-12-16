> **Status:** rascunho, aguardando aprovação do Filipe. Não implementar antes do portão do playtest.
> Copiado de `deu-ruim-mission-1-pack-claude.md` em 16/12/2026. Decisões tomadas depois, que valem sobre o texto abaixo: os 5 corações ficam; regra de perda de coração e missão única em `docs/PLANO-MVP.md` ("Missões e decisões dos mockups"). Pontos a corrigir antes de aprovar estão em "Revisão" no fim do arquivo.

# DEU RUIM NO DADO! — Pacote de missões (para o Claude)

> Conteúdo de fase 1, para depois do portão da fatia vertical (3 turnos com gente real).
> Não implementar antes do portão. Missão é arquivo de dados, não código novo por missão.
> Decisão pendente do Filipe: manter os 5 corações do grupo (ver §5). Se ele tirar os corações, remover `hearts` deste pacote.

## 1. Lobby: o grupo vota 1 missão entre 3

Na TV, 3 cartas de missão. Cada jogador vota no celular. Empate: roleta visível na TV (mesma regra do desempate de respostas).
Duração escolhida pelo grupo antes da votação: **curta = 8 turnos**, **longa = 12 turnos**.

| # | Missão | Gancho na carta | Locais reutilizados |
|---|---|---|---|
| A | **O Pato Cobrou Pedágio** | Atravessar a ponte, conseguir o carimbo real e fazer reverência ao Pato Rei sem perder os 5 corações. | Ponte → Taverna → Caverna → Salão do Pato Rei |
| B | **A Taverna do Dado Viciado** | Descobrir quem viciou o dado da taverna antes que o grupo seja expulso por dívida de jogo. | Taverna → Ponte → Caverna → Taverna (final) |
| C | **O Eco Que Responde Besteira** | O eco da caverna roubou a voz do mensageiro. Recuperar a voz sem ensinar palavrão para a caverna inteira. | Caverna → Ponte → Taverna → Caverna (final) |

Só a missão A está completa abaixo. B e C são esqueleto: mesmo formato de dados, mesmos locais com NPCs/situações diferentes. É assim que teremos muitas missões sem redesenhar tudo: missão nova = escrita + poucas camadas de arte.

## 2. Missão A — O Pato Cobrou Pedágio (completa)

- **Objetivo:** chegar ao Salão do Pato Rei com o carimbo real da taverna e fazer a reverência de respeito.
- **Heróis canônicos:** Grik, Bramble (troll bibliotecário), Sir Pipsqueak (cavaleiro minúsculo), Bloop. Personagens dos mockups são só layout.
- **NPCs:** Pato da Ponte (mascote/logo), Dona Marmita (taverneira), Eco da Caverna, Pato Rei.
- **Frase do Pato Rei (jogo base):** "O rei exige uma reverência de respeito."

### Turnos da missão curta (8)

| Turno | Cena / camada | Situação (prompt na TV) | Perícia sugerida / CD base | Sucesso muda na tela | Falha muda na tela |
|---|---|---|---|---|---|
| 1 | Ponte, Pato calmo | O Pato cobra pedágio: "Só passa quem me der algo que eu nunca vi." | Persuasão ou Enganação / 12 | Pato curioso (`duck:curious`), cancela abre | Pato furioso (`duck:angry`), −1 coração |
| 2 | Ponte rachada | A ponte range. Atravessar um de cada vez ou todos de uma vez gritando? | Atletismo ou Acrobacia / 12 | Ponte intacta, grupo do outro lado | Ponte quebra (`bridge:broken`), grupo cai no rio → desvio do Pescador |
| 3 | Taverna do Dado Viciado | Dona Marmita só carimba o passe de quem ganhar dela no dado viciado — ou provar o vício. | Percepção, Investigação ou Performance / 13 | Carimbo real no inventário do grupo | Dívida na taverna → desvio da Louça |
| 4 | Taverna, cozinha | A saída dos fundos está trancada e o cachorro da taverna guarda a chave dormindo. | Furtividade ou Lidar com Animais / 11 | Chave obtida, cachorro roncando | Cachorro acorda a taverna inteira, −1 coração |
| 5 | Caverna do Eco | O Eco repete tudo que o grupo fala, cada vez mais alto. Passar sem acordar o teto. | Furtividade ou Arcana / 13 | Eco vira sussurro (`cave:quiet`) | Eco vira coral → desvio do Coral do Eco |
| 6 | Caverna, baú | Um baú antigo com o brasão do Pato Rei. Abrir, ignorar ou sentar em cima? | Investigação ou Prestidigitação / 12 | Item aleatório entra no inventário (carta Item) | Armadilha de penas, −1 coração, carta Complicação |
| 7 | Salão, antessala | Guardas-pato exigem a reverência perfeita antes da audiência. | Performance ou Persuasão / 12 | Guardas emocionados, porta abre | Guardas ofendidos, CD do turno 8 sobe +2 |
| 8 | Salão do Pato Rei — **turno em equipe** | Sem votação. Uma linha pontilhada por jogador, 60 s para o grupo todo, cada um escreve um fragmento da reverência/discurso em ordem. Um jogador rotativo rola o d20. | Performance / 14 (± turno 7) | Final bom (ver §4) | Final ruim, mas engraçado (ver §4) |

Regras que valem em todos os turnos: voto escolhe a ideia, autor da ideia vencedora rola o d20 no servidor, bônus da carta só com maioria 👍 "usou a carta?", absurdo = maioria dos votos na resposta vencedora (+4 na CD), contador de 👍/👎 escondido até a revelação, mão recarrega para 4 na fatia.

### Desvios (o coração da missão)

Desvio não aumenta a missão curta: ele **substitui o turno seguinte**, mantém o objetivo e grava uma consequência no estado. Na missão longa, desvio **adiciona** um turno.

1. **Vender peixe (depois do turno 2, se cair no rio):** o Pescador resgata o grupo, mas só leva até a margem se venderem o peixe dele na feirinha da ponte. Perícia: Persuasão / 11. Consequência gravada: `flag:fish_sold` — Dona Marmita reconhece o cheiro no turno 3 (CD −2 se usarem isso no texto).
2. **Lavar a louça (depois do turno 3, se perder para Dona Marmita):** pagar a dívida lavando a louça da taverna sem quebrar nada. Perícia: Acrobacia ou Prestidigitação / 12. Consequência: `flag:dishes_done` — o cachorro do turno 4 já gosta do grupo (CD −2).
3. **Coral do Eco (depois do turno 5, se o Eco gritar):** acalmar a caverna cantando junto, cada um um pedaço. Perícia: Performance / 13. Consequência: `flag:echo_friend` — o Eco ajuda no turno 8 (vantagem na rolagem final).

### Missão longa (+4 turnos, inseridos antes do final)

- **4b. Feirinha da Ponte:** comprar um presente para o Pato Rei com 3 moedas e zero bom senso.
- **5b. Biblioteca do Bramble:** achar o livro "Reverências para Iniciantes" antes que a biblioteca feche (ela fecha quando quer).
- **6b. Barco do Pescador:** atravessar o rio subterrâneo remando em sincronia. Ninguém sabe sincronia.
- **7b. Cozinha do Salão:** provar o banquete real sem ser pego pelo chef-pato.

## 3. Formato de dados (proposta, validar no código)

```text
mission: {
  id, title, hook, objective,
  locations: [bridge, tavern, cave, hall],
  npcs: [{ id, name, moods: [calm, angry, scared, curious] }],
  turns: [{
    scene, prompt, suggestedSkill, baseDC,
    layersOnSuccess, layersOnFail, heartsOnFail,
    detourTrigger?: { when: fail | critFail | absurd, detourId },
    type: normal | teamwork
  }],
  detours: [{ id, scene, prompt, suggestedSkill, baseDC, flagOnSuccess, replacesNextTurnInShort }],
  longExtraTurns: [...],
  endings: { win, loseHearts, loseFinale }
}
```

Estado da sala guarda: missão escolhida, turno, cena/camadas, corações, inventário do grupo, flags de desvio, histórico de respostas vencedoras e rolagens (dados do pôster desde o dia 1).

## 4. Finais

- **Vitória:** turno 8 com sucesso e corações > 0 → Pato Rei aceita a reverência, carimba a testa de todo mundo. Pôster: "A noite em que o grupo fez reverência e viveu."
- **Corações zeram antes do final:** missão falhou na hora, mesmo sem chegar ao turno 8. Pato da Ponte reboca o grupo de volta. Pôster com o título da derrota.
- **Falha no turno 8:** Pato Rei dorme no meio do discurso. O grupo vira a banda oficial do salão. Derrota engraçada, não punição.

Pontuação individual por votos recebidos continua valendo nos três finais.

## 5. Pendências ligadas a este pacote

1. **Corações:** o Claude apontou que a mecânica não existe nas regras/código atuais. Proposta: 5 corações do grupo, −1 nas falhas marcadas acima, zero = missão falhou. **Filipe confirma ou tira.** Se confirmar, entra no motor junto com o fim de partida (turno final → vencedor → placar), não na fatia.
2. **Arte:** começar só pela cena da ponte em camadas PNG alinhadas (base, rachada, quebrada, clima, Pato calmo/furioso/com medo, props), PixelLab para gerar variantes + limpeza em Piskel/Aseprite com paleta travada no `DESIGN.md`. Taverna/caverna/salão só depois que a ponte provar o pipeline. Pagar PixelLab só depois do portão, 1 mês.
3. **Motor que falta para missões:** fim de partida, heróis com atributos afetando rolagem, cartas/complicações completas, d100, turno em equipe, takeover de TV (opção C) com token de mestre separado, pôster/objetivos secretos, deploy na staycloud com HTTPS.
4. **Testes de TV:** adicionar 720p e 4K além do 1080p já testado.
5. **Portão continua sendo o próximo passo:** 3 turnos com gente real, medindo tempo morto, uso de carta (critério: carta usada em pelo menos 2 de 3 turnos) e risadas. Este pacote não muda a fatia.

## Revisão (16/12/2026, antes da aprovação)

1. **Desvio x consequência se anulam.** Na curta, o desvio "substitui o turno seguinte". Mas o desvio 1 (depois do turno 2) substitui o turno 3, e a consequência dele (`flag:fish_sold`, CD −2) vale justamente no turno 3. O mesmo acontece com o desvio 2: ele substitui o turno 4, e a consequência dele vale no turno 4. Pior: sem o turno 3, o grupo nunca pega o carimbo real, que é o objetivo. Proposta: cada turno ganha `optional: true|false`; na curta, o desvio ocupa o lugar do **próximo turno opcional** (candidatos: 6 baú, 7 antessala). Turnos 3 (carimbo) e 8 (final) nunca são opcionais.
2. **Coração contado duas vezes?** A regra geral já tira −1 em 1 natural e em falha abaixo de CD−3. A tabela marca "−1 coração" na falha dos turnos 1, 4 e 6. Proposta: `heartsOnFail` na missão é o **extra** da cena (padrão 0). Assim, esses turnos custam −1 da regra geral e mais nada. Se a intenção é −2 nesses turnos, marcar `heartsOnFail: 1`. 1 natural que também é falha conta −1 uma vez só.
3. **Perícias fora da lista.** O pacote usa Investigação, Prestidigitação, Lidar com Animais e Arcana. O código tem outras 12 (`shared/src/skills.ts`: Atletismo, Furtividade, Acrobacia, Arcanismo, Medicina, Percepção, Persuasão, Intimidação, Enganação, Performance, Sobrevivência, Engenhoca), e o `PLANO-MVP.md` lista uma terceira versão. Precisa de uma lista canônica antes de escrever missão.
4. **"Vantagem na rolagem final"** (desvio 3) não existe nas regras. Proposta: virar CD −2 no turno 8, igual aos outros desvios, ou definir vantagem = rolar 2 d20 e ficar com o maior.
5. **Turno 8 em equipe:** "jogador rotativo rola" precisa de regra de rodízio (ex.: quem rolou menos vezes na partida; empate, sorteio no servidor).
