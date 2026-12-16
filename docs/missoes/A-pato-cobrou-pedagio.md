> **Status:** aprovada em 16/12/2026 como conteúdo da fase 1. Implementar só depois do portão do playtest.
> Origem: `deu-ruim-mission-1-pack-claude.md`, com os 5 ajustes aprovados aplicados no texto (resumo em "Ajustes aprovados", no fim).

# DEU RUIM NO DADO! — Pacote de missões (para o Claude)

> Conteúdo de fase 1, para depois do portão da fatia vertical (3 turnos com gente real).
> Não implementar antes do portão. Missão é arquivo de dados, não código novo por missão.
> Corações: os 5 corações do grupo ficam (decidido em 16/12/2026).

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
| 1 | Ponte, Pato calmo | O Pato cobra pedágio: "Só passa quem me der algo que eu nunca vi." | Persuasão ou Enganação / 12 | Pato curioso (`duck:curious`), cancela abre | Pato furioso (`duck:angry`) |
| 2 | Ponte rachada | A ponte range. Atravessar um de cada vez ou todos de uma vez gritando? | Atletismo ou Acrobacia / 12 | Ponte intacta, grupo do outro lado | Ponte quebra (`bridge:broken`), grupo cai no rio → desvio do Pescador |
| 3 | Taverna do Dado Viciado | Dona Marmita só carimba o passe de quem ganhar dela no dado viciado — ou provar o vício. | Percepção ou Performance / 13 | Carimbo real no inventário do grupo | Dívida na taverna → desvio da Louça |
| 4 | Taverna, cozinha | A saída dos fundos está trancada e o cachorro da taverna guarda a chave dormindo. | Furtividade ou Sobrevivência / 11 | Chave obtida, cachorro roncando | Cachorro acorda a taverna inteira |
| 5 | Caverna do Eco | O Eco repete tudo que o grupo fala, cada vez mais alto. Passar sem acordar o teto. | Furtividade ou Arcanismo / 13 | Eco vira sussurro (`cave:quiet`) | Eco vira coral → desvio do Coral do Eco |
| 6 (opcional) | Caverna, baú | Um baú antigo com o brasão do Pato Rei. Abrir, ignorar ou sentar em cima? | Percepção ou Engenhoca / 12 | Item aleatório entra no inventário (carta Item) | Armadilha de penas, carta Complicação |
| 7 (opcional) | Salão, antessala | Guardas-pato exigem a reverência perfeita antes da audiência. | Performance ou Persuasão / 12 | Guardas emocionados, porta abre | Guardas ofendidos, CD do turno 8 sobe +2 |
| 8 | Salão do Pato Rei — **turno em equipe** | Sem votação. Uma linha pontilhada por jogador, 60 s para o grupo todo, cada um escreve um fragmento da reverência/discurso em ordem. Rola quem rolou menos vezes na missão (empate: roleta visível na TV). | Performance / 14 (+2 se o turno 7 falhou) | Final bom (ver §4) | Final ruim, mas engraçado (ver §4) |

Corações: −1 só em 1 natural, em falha abaixo de CD−3, ou quando a cena mandar (`heartsOnFail`, extra da cena, padrão 0). Sucesso com custo nunca tira coração. 1 natural que também é falha conta uma vez só. Nenhum turno desta missão tem coração extra.

Regras que valem em todos os turnos: voto escolhe a ideia, autor da ideia vencedora rola o d20 no servidor, bônus da carta só com maioria 👍 "usou a carta?", absurdo = maioria dos votos na resposta vencedora (+4 na CD), contador de 👍/👎 escondido até a revelação, mão recarrega para 4 na fatia.

### Desvios (o coração da missão)

Desvio mantém o objetivo e grava uma consequência no estado. É jogado logo depois do turno que o disparou.

- **Missão curta:** o desvio ocupa o lugar do **próximo turno opcional** (6 baú ou 7 antessala), que sai da missão; o total continua 8. Turnos 3 e 8 nunca são opcionais. Sem turno opcional restante, o desvio vira narração + carta Complicação, sem turno extra.
- **Missão longa:** o desvio **adiciona** um turno em vez de substituir.

1. **Vender peixe (depois do turno 2, se cair no rio):** o Pescador resgata o grupo, mas só leva até a margem se venderem o peixe dele na feirinha da ponte. Perícia: Persuasão / 11. Consequência gravada: `flag:fish_sold` — Dona Marmita reconhece o cheiro no turno 3 (CD −2 se usarem isso no texto).
2. **Lavar a louça (depois do turno 3, se perder para Dona Marmita):** pagar a dívida lavando a louça da taverna sem quebrar nada. Perícia: Acrobacia ou Engenhoca / 12. Consequência: `flag:dishes_done` — o cachorro do turno 4 já gosta do grupo (CD −2).
3. **Coral do Eco (depois do turno 5, se o Eco gritar):** acalmar a caverna cantando junto, cada um um pedaço. Perícia: Performance / 13. Consequência: `flag:echo_friend` — o Eco ajuda no turno 8: **vantagem** na rolagem final (rola 2 d20 e fica com o maior).

### Missão longa (+4 turnos, inseridos antes do final)

Aprovado em 16/12/2026: cada turno longo usa um dos 4 locais com 1 prop a mais, sem local novo.

- **4b. Feirinha da Ponte** (Ponte + barraca de peixe): comprar um presente para o Pato Rei com 3 moedas e zero bom senso.
- **5b. Pinturas da Caverna** (Caverna + pinturas na parede): decifrar nas paredes como se faz uma reverência antes que o Eco apague as pinturas repetindo "apaga". Substitui a "Biblioteca do Bramble": herói jogável nunca é NPC.
- **6b. Barco do Pescador** (Caverna + barco e água): atravessar o rio subterrâneo remando em sincronia. Ninguém sabe sincronia.
- **7b. Cozinha do Salão** (Salão + banquete): provar o banquete real sem ser pego pelo chef-pato.

## 3. Formato de dados (proposta, validar no código)

```text
mission: {
  id, title, hook, objective,
  locations: [bridge, tavern, cave, hall],
  npcs: [{ id, name, moods: [calm, angry, scared, curious] }],
  turns: [{
    scene, prompt, suggestedSkill (só as 12 de shared/src/skills.ts), baseDC,
    layersOnSuccess, layersOnFail, heartsOnFail (extra da cena, padrão 0), optional,
    detourTrigger?: { when: fail | critFail | absurd, detourId },
    type: normal | teamwork
  }],
  detours: [{ id, scene, prompt, suggestedSkill, baseDC, flagOnSuccess, grantsAdvantage? }],
  longExtraTurns: [...],
  endings: { win, loseHearts, loseFinale }
}
```

O schema (Zod) rejeita perícia fora da lista oficial, camada que o local não declara e missão sem turno 3/8 obrigatórios.

Estado da sala guarda: missão escolhida, turno, cena/camadas, corações, vantagem pendente (no máximo 1), contagem de rolagens por jogador, inventário do grupo, flags de desvio, histórico de respostas vencedoras e rolagens (dados do pôster desde o dia 1).

## 4. Finais

- **Vitória:** turno 8 com sucesso e corações > 0 → Pato Rei aceita a reverência, carimba a testa de todo mundo. Pôster: "A noite em que o grupo fez reverência e viveu."
- **Corações zeram antes do final:** missão falhou na hora, mesmo sem chegar ao turno 8. Pato da Ponte reboca o grupo de volta. Pôster com o título da derrota.
- **Falha no turno 8:** Pato Rei dorme no meio do discurso. O grupo vira a banda oficial do salão. Derrota engraçada, não punição.

Pontuação individual por votos recebidos continua valendo nos três finais.

## 5. Pendências ligadas a este pacote

1. **Corações:** decidido, 5 corações (regra no topo da tabela de turnos). Entra no motor junto com o fim de partida (turno final → vencedor → placar), não na fatia.
2. **Arte:** começar só pela cena da ponte em camadas PNG alinhadas (base, rachada, quebrada, clima, Pato calmo/furioso/com medo, props), PixelLab para gerar variantes + limpeza em Piskel/Aseprite com paleta travada no `DESIGN.md`. Taverna/caverna/salão só depois que a ponte provar o pipeline. Pagar PixelLab só depois do portão, 1 mês.
3. **Motor que falta para missões:** fim de partida, heróis com atributos afetando rolagem, cartas/complicações completas, d100, turno em equipe, takeover de TV (opção C) com token de mestre separado, pôster/objetivos secretos, deploy na staycloud com HTTPS.
4. **Testes de TV:** 720p, 1080p e 4K já no teste automático; falta navegador de TV de verdade (portão).
5. **Portão continua sendo o próximo passo:** 3 turnos com gente real, medindo tempo morto, uso de carta (critério: carta usada em pelo menos 2 de 3 turnos) e risadas. Este pacote não muda a fatia.

## Ajustes aprovados (16/12/2026)

1. **Desvio:** ocupa o lugar do próximo turno opcional (6 ou 7) na curta; turnos 3 e 8 nunca são opcionais; sem opcional restante, vira narração + carta Complicação; na longa, adiciona turno.
2. **Perícias:** lista oficial = as 12 de `shared/src/skills.ts`. Investigação → Percepção, Prestidigitação → Engenhoca, Lidar com Animais → Sobrevivência, Arcana → Arcanismo. O schema rejeita perícia fora da lista.
3. **Coração da tabela** é extra da cena, padrão 0. Turnos 1, 4 e 6 perdem só pela regra geral. 1 natural que também é falha conta uma vez.
4. **Vantagem:** rola 2 d20 e fica com o maior. Só vem de desvio ou evento; no máximo 1, nunca acumula.
5. **Turno em equipe:** rola quem rolou menos vezes na missão; empate, roleta visível na TV. Perícia: Performance.
