# DESIGN.md — DEU RUIM NO DADO! (nome provisório até a busca de marca)

**Tagline:** Você escreve. O grupo vota. O dado estraga tudo. (versão em inglês depois)
**Logo:** `docs/ref/logo-deu-ruim.jpg`: goblin (Grik) segurando um d20 com 1, pato amaldiçoado, ponte quebrando, cartas voando.
**Mascote:** o Pato, NPC da ponte e cara do "deu ruim". Aparece na falha crítica e nos eventos d100 de azar.

Fonte de verdade visual. Conflito: pedido explícito do Filipe > este arquivo > mockups em `docs/ref/`.
Os mockups mostram layout e clima. Texto, números e cores dentro deles NÃO valem: o que vale está aqui.

## Conceito

RPG de festa com cartas vivas. A TV é o palco que todo mundo olha junto. O celular é o controle privado.
Loop: cena → carta + texto livre → votação anônima → autor rola d20 → carta muda a cena → IA narra.

## Identidade

- Pixel art 16-bit, fantasia cômica. Nada de 3D no MVP.
- Mundo, nomes, heróis, cartas e quests originais.
- **Proibido:** nomes ou referências de obras existentes (Tolkien, D&D, DungeonBox, Jackbox). Ex.: "Gandalf", "Gandalfina".
- **Proibido:** botões de controle (A/B/X/Y) na TV, moedas, gemas, loja, "Insert Coin", níveis grandes, HP numérico grande, gradiente roxo, neon.

## Paleta (tirada da logo, 16/12/2026)

| Token | Nome | Hex | Uso |
|---|---|---|---|
| `navy` | Noite | `#071A3A` | Fundo principal, texto sobre claro |
| `orange` | Laranja Dado | `#F28C28` | Títulos, destaque, timer, moldura |
| `cream` | Pergaminho | `#FFF3D6` | Caixas de texto, respostas, cartas |
| `teal` | Água | `#1FB5C1` | Seleção, foco, magia, vencedor |
| `red` | Deu Ruim | `#E8432E` | Perigo, falha, maldição, 1 natural |
| `red-ink` | Deu Ruim escuro | `#B8321F` | Texto vermelho sobre `cream` |

Derivados (só para profundidade): `navy-700 #0E2A57`, `wood #3A2414` para molduras de madeira.

Contraste medido (WCAG): `cream` sobre `navy` 15.6:1; `orange` sobre `navy` 7.0:1; `teal` sobre `navy` 6.9:1; `navy` sobre `orange`/`teal` 7.0/6.9:1; `red` sobre `navy` 4.3:1 (só texto grande, ≥24px); `red` sobre `cream` 3.6:1 (**proibido para texto**, use `red-ink` 5.4:1).

### Cores das cartas (fixas)

| Tipo | Cor | Hex | Ícone |
|---|---|---|---|
| Ação | Azul | `#3A6FD8` | Espadas cruzadas |
| Item | Dourado | `#D9A53A` | Lanterna/poção |
| Emoção | Vermelho | `#C8343B` | Coração |
| Reviravolta | Roxo | `#7B45C4` | Espiral |
| Maldição | Preto | `#1E1A1F` (borda `#6B5F6E`) | Caveira |
| Complicação | Cinza rachado | `#5C5857` | Triângulo de alerta |

Cor nunca é o único sinal: toda carta mostra também ícone e nome do tipo.

## Tipografia

- Títulos e números: fonte pixel com acentos PT-BR (candidatas: "Pixelify Sans", "Silkscreen"). Conferir licença OFL antes.
- Texto livre dos jogadores e narração: fonte legível com acentos (candidata: "VT323" ou "Press Start 2P" só em rótulos curtos).
- TV: corpo mínimo 32px a 1080p. Celular: corpo mínimo 16px.

## Pixel art

- Grade base 16px. Escala inteira (2x, 3x, 4x). `image-rendering: pixelated`.
- Cena = base fixa + camadas ligáveis do catálogo de efeitos (clima, estado, humor do NPC, objetos).
- Arte final de camadas sai de UMA base editada (Piskel/Aseprite), nunca de imagens de IA separadas.
- Fase 0b (decidido 16/12/2026): PixelLab gera rascunhos de heróis, Pato (calmo/furioso/assustado), 20 ícones de carta e variantes da ponte **por inpainting sobre a mesma base** (inteira → rachada → quebrada, chuva, baú). Plano grátis só para teste de estilo; plano pago (1 mês) só depois do portão da fatia. Limpeza final em Piskel/Aseprite: grade 16 px, alinhamento de camadas e paleta deste arquivo. A IA gera, o humano trava o estilo.
- Antes de usar: conferir nos termos do PixelLab a licença comercial do plano usado e registrar no item 29 da checklist. Chave de API fica só em `.env`, nunca no repositório.

## Heróis (ref.: `docs/ref/herois-10.webp`)

Grik (goblin bardo nervoso), Bramble (troll bibliotecário), Sir Pipsqueak (cavaleiro minúsculo), Mossnoodle (druida cogumelo sonolento), Mr. Ribbons (esqueleto mercador entediado), Bloop (sapo alquimista).
Os atributos cômicos da imagem viram os 6 atributos reais da regra do dado.
Fase 0 joga com 4: Grik, Bramble, Sir Pipsqueak e Bloop. Mossnoodle e Mr. Ribbons entram depois.
Estes são os heróis canônicos. Personagens que aparecem nos mockups (`docs/ref/mockups/`) servem só de referência de layout.

## Mockups de referência (16/12/2026)

`docs/ref/mockups/`: lobby, cena, votação, empate, d20, carta viva, turno em equipe, pôster, celular (mão, voto, rolar, mestre), d100, turno final, troca de TV, narração e 4 locais (ponte, taverna, caverna, salão do Pato Rei). Valem para layout e clima, não para regra nem elenco:
- HUD de corações (vida do grupo, 5) fica.
- Contagem de 👍/👎 nunca aparece antes da revelação.
- Texto do Pato Rei no jogo base: "O rei exige uma reverência de respeito."

## Fim de partida e som

- Tela final: pôster/HQ de 3-4 quadros com o título da noite, montado no navegador com as camadas da cena; botão de baixar PNG. Mockup ainda a fazer.
- Sons-assinatura: virar carta, rolar d20, alarme do d100, "oooh" da plateia, fanfarra de crítico. Só CC0.

## Telas — TV (host)

| Tela | Ref. | Conteúdo obrigatório |
|---|---|---|
| Lobby | — (refazer) | Código da sala + QR grandes, vagas com heróis da ref. 10 |
| Cena | `tv-03-cena.webp` | Retrato do NPC + nome, cena, objetivo, turno X/8, timer, avatares com ✓ de quem respondeu, painel de narração |
| Votação | `tv-05-votacao.webp` | Respostas anônimas com etiqueta da carta, sem autor e sem contagem, ✓ de quem votou |
| Revelação | `tv-05b-revelacao.webp` | Vencedor grande + etiqueta da carta + autor; demais com autor e votos; transição "→ [herói] rola o d20" |
| Carta voando | `tv-13-carta-voando.webp` | Carta vencedora voa até a cena; reação dos avatares |
| Dado | `tv-08-dado.webp` | d20 grande, conta `d20 + mod = total vs DC`, faixa de resultado, custo/consequência |
| Fim | — | Missão cumprida/falhou, top respostas, placar, jogar de novo |

TV não tem botão. Mostra só estado ("esperando 2 jogadores…").

## Telas — Celular

| Tela | Ref. | Conteúdo obrigatório |
|---|---|---|
| Entrar | — | Código da sala, nome, escolha de herói |
| Mão + escrever | `cel-14-mao.webp` | Cena pequena no topo (modo sem TV), mão de 4 cartas, até 2 selecionadas (2ª opcional), texto livre 120 caracteres, enviar, objetivo secreto travado |
| Votar | `cel-06-votacao.webp` | Respostas anônimas, 1 voto, a própria travada; 👍/👎 "usou a carta?" só na resposta votada; timer ~45s |
| Rolar d20 | `cel-07-dado.webp` | Ação vencedora, perícia, DC, modificadores separados por origem, tocar/chacoalhar |
| Espera | — | "Olhe para a TV" + o que está acontecendo |

Sem barra de navegação (inventário, equipamento, chat) no MVP.

## Modos

- **TV:** padrão.
- **Sem TV:** cada aparelho mostra a cena compartilhada em janela no topo + controles abaixo. Mesmo componente da TV.
- **Stream:** código escondido; audiência vota separada; voto da audiência pesa no máximo 1 voto de jogador.

## Motion

- Carta voando: 600–900ms, curva ease-out, rastro turquesa.
- d20: 1,2s rolando, para com tremida curta.
- `prefers-reduced-motion`: corta para o resultado, sem rastro nem tremida.

## Acessibilidade e dispositivos

- Foco visível turquesa em tudo que é tocável. Alvo de toque mínimo 44×44px.
- Testar: relógio (~184px, só "olhe para a TV"), celular 360–430px, tablet, 1280px, 1920px, TV 3840px; Chrome e Safari/WebKit.
- Sem rolagem lateral. Texto não pode sair da caixa.
