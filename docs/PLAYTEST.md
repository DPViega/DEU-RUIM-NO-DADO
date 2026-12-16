# Playtest do portão — fatia vertical

Objetivo: descobrir se o loop diverte **antes** de qualquer arte. Os mockups em `docs/ref/mockups/` são só referência de layout para depois do portão. Não mostre os mockups antes do teste, para não influenciar o grupo.

## Antes de começar

- 3 a 6 pessoas, todos na mesma rede Wi-Fi. Não há mestre humano: o mestre é a IA (ou o bot de regras).
- No `.env`: `MASTER=gemini` e `VOICE=elevenlabs` para testar com IA e voz; `MASTER=rules` e `VOICE=none` para testar sem nada pago.
- PC ligado na TV. No PC, em dois terminais, a partir de `jogo-festa-rpg`:

```powershell
npm run dev -w server 2>&1 | Tee-Object docs/playtest.log
```

```powershell
npm run dev -w client
```

- Abra `http://localhost:5173/host` na TV. Os jogadores escaneiam o QR grande.
- Quando todos entrarem, toque **Começar** na TV. O toque libera o som e põe a TV em tela cheia.
- Mestre humano só para depuração: abra `/host?debug=1`.
- Avise o grupo: com `MASTER=gemini`, o texto das ideias vai para o Google (Gemini) e a narração para o ElevenLabs. Os nomes dos jogadores não vão (viram Grik, Bloop…), mas nome escrito dentro da ideia vai.
- Não explique as regras além de uma frase: "Escrevam o que o grupo faz, votem na melhor, o autor rola o dado."

## Durante (3 turnos seguidos)

Uma pessoa que **não joga** anota esta tabela.

| Turno | Risadas altas | Alguém parado no celular sem nada para fazer? | Travou ou dessincronizou? | Comentários soltos |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

Os turnos seguem sozinhos. A métrica de um turno é gravada quando a narração termina. Depois, observe sem perguntar: o grupo pede outro turno sozinho?

## Depois: ler as métricas

```powershell
Select-String turn_metrics,match_cost docs/playtest.log
```

Cada linha traz:

- `writeMs`: tempo escrevendo.
- `voteMs`: tempo votando.
- `rollThinkMs`: tempo do autor pensando antes de rolar o dado. Não conta no portão.
- `systemWaitMs`: tempo em que ninguém pode agir: desempate, revelação sem carta, animação do resultado e voz chegando atrasada. **É a métrica do portão.**
- `narrateMs`: tempo da narração na TV.
- `master` / `voice`: qual mestre narrou (`rules` ou `gemini:…`) e se teve voz.
- `match_cost` (no fim da sala): chamadas, falhas, tokens do Gemini e caracteres do ElevenLabs.
- `cardUsed`: se a carta vencedora foi usada (maioria 👍).

`docs/playtest.log` fica fora do git (`.gitignore`). Ele grava código da sala, tempos e as requisições HTTP com o IP local de cada aparelho. Não grava o texto das respostas nem tokens. Apague o arquivo depois de anotar os números.

## Passa no portão se

- nenhum travamento nem dessincronia entre TV e celulares;
- clique no celular aparece na TV em menos de 300 ms (percepção do grupo);
- `systemWaitMs` mediano < 10 s (hoje 7 s são fixos: 5 s de revelação sem carta e 2 s de resultado);
- `cardUsed` verdadeiro em pelo menos 2 de 3 turnos (a carta não é enfeite);
- o grupo pede outro turno sem ser convidado;
- a TV funciona num navegador de TV de verdade (smart TV, Fire Stick ou Android TV): abre, lê bem de longe, sem travar.

Na rede local por `http://` a TV não consegue impedir o descanso de tela (Wake Lock exige HTTPS). Desligue o descanso de tela do PC/TV antes de começar.

Passou: escrever o plano da fase 0b (arte) + fase 1 usando os mockups. Não passou: anotar o motivo e ajustar o loop antes de qualquer arte.
