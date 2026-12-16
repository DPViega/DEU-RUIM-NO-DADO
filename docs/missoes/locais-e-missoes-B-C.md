> **Status:** lido em 16/12/2026. As decisões e as respostas às 3 perguntas do fim estão em `docs/PLANO-MVP.md`, seção "Palco e cenários". As missões B e C são esqueleto para a fase 2. Nada daqui é codado antes do portão.

# DEU RUIM NO DADO! — Brainstorm de cenários e missões (para o Claude)

> Base: docs/estado.html em 16/12/2026. Motor roda, cara no papel, playtest pendente.
> Regra de ouro: cenário novo só depois do portão. Antes disso, este arquivo é só planejamento.

## 1. A hora dos cenários chegou?

Quase. Ordem certa:
1. Playtest (3 turnos, gente real, navegador de TV de verdade) — agora.
2. Fase 0b: prova de arte só na Ponte (camadas alinhadas no PixelLab + limpeza).
3. Se a ponte provar o pipeline, produzir os outros 3 locais reutilizando o mesmo método.
4. Missão A entra no código na fase 1. Missões B e C na fase 2, nos mesmos locais.

Motivo: se o playtest mostrar que ninguém usa carta ou que esperar irrita, a interface muda antes de desenhar 4 locais.

## 2. Os 4 locais reutilizáveis e suas camadas

Cada local = PNGs alinhados, mesmo tamanho, estado troca a camada. NPC grande à esquerda, pergaminho de narração, grupo embaixo, turno/timer/corações.

### Ponte do Pato (prova da fase 0b)
- Camadas: fundo rio/céu; ponte inteira/rachada/quebrada; clima limpo/chuva/neblina; cancela aberta/fechada; props baú, placa de pedágio, mochila no rio.
- NPC: Pato calmo/curioso/furioso/molhado.
- Serve para: pedágio, travessia, pescador, família de patos, desafio.

### Taverna do Dado Viciado
- Camadas: fundo salão; mesa de dado; porta dos fundos aberta/trancada; cozinha; props caneca, barril, louça suja/limpa, chave.
- NPCs: Dona Marmita (taverneira), cachorro dormindo/acordado. (Bramble saiu: herói jogável nunca é NPC, aprovado em 16/12/2026.)
- Serve para: aposta, dívida, carimbo, louça, fofoca, briga de bar.

### Caverna do Eco
- Camadas: fundo caverna; teto intacto/rachado; eco quieto/coral; baú fechado/aberto/armadilha de penas; props cristal, placa "silêncio".
- NPC: Eco (sombra com boca), morcegos dormindo/acordados.
- Serve para: furtividade, voz roubada, coral, tesouro, segredo gritado.

### Salão do Pato Rei (final)
- Camadas: fundo salão; trono; guardas-pato sérios/emocionados/ofendidos; tapete; props coroa, carimbo real, sino.
- NPC: Pato Rei calmo/furioso/emocionado. Frase base: "O rei exige uma reverência de respeito."
- Serve para: audiência, reverência, julgamento, turno em equipe final.

### Locais futuros (fase 2+, um por vez, só se missão pedir)
- Farol do Pescador (o desvio de vender peixe vira local), Feira da Vila, Biblioteca (dono não pode ser herói), Rio Abaixo (jangada), Torre do Dado (d100 físico gigante).

## 3. Missões

Formato fechado: lobby vota 1 de 3, curta 8 / longa 12, desvio ocupa turno opcional, corações 5, perícias oficiais = 12 do código, vantagem = 2 d20 fica o maior, turno em equipe rola quem rolou menos.

### A — O Pato Cobrou Pedágio (aprovada, docs/missoes/)
Ponte → Taverna → Caverna → Salão. Objetivo: carimbo real + reverência.

### B — A Taverna do Dado Viciado (esqueleto para fase 2)
- Gancho: descobrir quem viciou o dado da taverna antes de o grupo ser expulso por dívida.
- Rota: Taverna → Ponte → Caverna → Taverna (final, revanche).
- NPCs: Dona Marmita, apostador misterioso (é o Pato disfarçado), Eco que repete a confissão.
- Desvios: lavar louça, vender peixe para pagar a dívida, coral do eco cantando a verdade.
- Final em equipe: discurso de acusação em fragmentos, cada um escreve um pedaço da prova.

### C — O Eco Que Responde Besteira (esqueleto para fase 2)
- Gancho: o eco roubou a voz do mensageiro. Recuperar sem ensinar palavrão para a caverna inteira.
- Rota: Caverna → Ponte → Taverna → Caverna (final).
- NPCs: Eco, mensageiro mudo com plaquinhas, Pato que só fala gritando.
- Desvios: concurso de sussurro, louça em silêncio, peixe que aprendeu a falar.
- Final em equipe: frase perfeita em fragmentos para o eco devolver a voz.

### Ideias futuras (uma linha cada, sem compromisso)
- D — O Farol Apagado: acender o farol antes da frota de patos chegar. Local novo: farol.
- E — A Feira do Dado: vender o item mais absurdo da mochila pelo maior preço. Local novo: feira.
- F — A Biblioteca Proibida: o bibliotecário (NPC novo, não herói) perdeu o livro que morde. Local novo: biblioteca.
- G — Jangada Rio Abaixo: descer o rio sem perder os corações nem a dignidade. Local novo: jangada.
- ~~H — O Julgamento do Grik~~: morre ou troca de personagem (herói jogável nunca é tema de missão, 16/12/2026).

## 4. Produção de arte (pipeline fechado)

1. Mockup de referência aprovado (já existe para os 4 locais).
2. PixelLab gera base e variantes (inpainting para ponte quebrada, pato furioso etc.).
3. Limpeza no Piskel/Aseprite: paleta travada no DESIGN.md, grade 16px, escala inteira.
4. Exporta PNG por camada, mesmo tamanho, alinhado. Nome: local/camada_estado.png.
5. Teste: trocar camada no estado muda a tela sem pular pixel.
- PixelLab grátis para teste de estilo agora; pago só depois do portão, 1 mês para gerar tudo.
- Heróis: Grik, Bramble (troll bibliotecário), Sir Pipsqueak (cavaleiro minúsculo), Bloop. Sprites com 2-3 expressões cada.
- Cartas: ícone pixel por carta, 20 + 6 complicações.

## 5. O que falta, em ordem

1. Playtest + teste em navegador de TV real (portão).
2. Fase 0b: ponte em camadas, pato com humores, 4 heróis, logo, carta voando, d20 rolando, sons.
3. Fase 1: missão A no código, corações, heróis com atributo afetando rolagem, 20 cartas + 6 complicações, fim de partida, troca de TV, botão Começar.
4. Fase 2: missões B e C nos mesmos locais, pôster, objetivos secretos.
5. Fase 3: mestre IA local narrando do estado JSON.
6. Produção: staycloud HTTPS, checklist de segurança, INPI/domínio.

## 6. Perguntas para o Claude responder

1. O pipeline de camadas da ponte cabe na fase 0b como está, ou falta alguma camada para a missão A?
2. Missões B e C reusam os 4 locais sem arte nova além de NPC? O que falta?
3. Algum local futuro vale antecipar, ou todos esperam a fase 2?
