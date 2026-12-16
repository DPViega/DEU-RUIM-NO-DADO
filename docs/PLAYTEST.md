# Playtest do portão — fatia vertical

Objetivo: descobrir se o loop diverte **antes** de qualquer arte. Os mockups em `docs/ref/mockups/` são só referência de layout para depois do portão. Não mostre os mockups antes do teste, para não influenciar o grupo.

## Antes de começar

- 3 a 6 pessoas + 1 mestre, todos na mesma rede Wi-Fi.
- PC ligado na TV. No PC, em dois terminais, a partir de `jogo-festa-rpg`:

```powershell
npm run dev -w server 2>&1 | Tee-Object docs/playtest.log
```

```powershell
npm run dev -w client
```

- Abra `http://localhost:5173/host` na TV. Os jogadores escaneiam o QR grande.
- Mestre: segure o botão "Segure para mostrar o QR do mestre" e escaneie com o celular do mestre. Solte logo depois. Quem escanear esse QR controla a partida.
- Não explique as regras além de uma frase: "Escrevam o que o grupo faz, votem na melhor, o autor rola o dado."

## Durante (3 turnos seguidos)

Uma pessoa que **não joga** anota esta tabela.

| Turno | Risadas altas | Alguém parado no celular sem nada para fazer? | Travou ou dessincronizou? | Comentários soltos |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

No fim do 3º turno, o mestre toca **"Próximo turno" mais uma vez**. A métrica de um turno só é gravada quando o próximo começa. Depois, observe sem perguntar: o grupo pede outro turno sozinho?

## Depois: ler as métricas

```powershell
Select-String turn_metrics docs/playtest.log
```

Cada linha traz:

- `writeMs`: tempo escrevendo.
- `voteMs`: tempo votando.
- `deadMs`: tempo entre o fim da votação e o início da narração. **Atenção:** hoje inclui a espera do mestre escolher a perícia e a do autor rolar o dado, então é pessimista. Se passar de 10 s, veja nas anotações quem estava travando.
- `narrateMs`: tempo do mestre narrando.
- `cardUsed`: se a carta vencedora foi usada (maioria 👍).

`docs/playtest.log` fica fora do git (`.gitignore`). Ele grava código da sala, tempos e as requisições HTTP com o IP local de cada aparelho. Não grava o texto das respostas nem tokens. Apague o arquivo depois de anotar os números.

## Passa no portão se

- nenhum travamento nem dessincronia entre TV e celulares;
- clique no celular aparece na TV em menos de 300 ms (percepção do grupo);
- `deadMs` mediano < 10 s;
- `cardUsed` verdadeiro em pelo menos 2 de 3 turnos (a carta não é enfeite);
- o grupo pede outro turno sem ser convidado;
- a TV funciona num navegador de TV de verdade (smart TV, Fire Stick ou Android TV): abre, lê bem de longe, sem travar.

Na rede local por `http://` a TV não consegue impedir o descanso de tela (Wake Lock exige HTTPS). Desligue o descanso de tela do PC/TV antes de começar.

Passou: escrever o plano da fase 0b (arte) + fase 1 usando os mockups. Não passou: anotar o motivo e ajustar o loop antes de qualquer arte.
