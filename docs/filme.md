# Como foi gravado o Entrelinhas

[Assistir ao vídeo](./Entrelinhas.mp4)

O vídeo tem 31 segundos. A primeira cena mostra o que a Mortícia acha da Prata. Um clique no nome da Mortícia leva de volta à seleção e a mantém na dupla. Depois entra o Dínamo.

| Tempo | Tomada |
| --- | --- |
| 0–3 s | A Prata responde à Mortícia. A luz e a legenda acompanham a voz. |
| 3–7,4 s | Troca de parceiro na seleção e confirmação do Dínamo. |
| 7,4–14,5 s | Lista de conversas e atalhos, com aproximação dos dois menus na edição. |
| 14,5–19,5 s | Três telas de celular com a mesma frase em inglês, português e espanhol. |
| 19,5–27,5 s | A conversa sobre a faculdade, com os controles ocultos pelo atalho H. |
| 27,5–31 s | Retorno à seleção e pergunta de encerramento. |

## Reproduzir a captura

Use a edição estática local preparada conforme o [README](../README.md), Chrome e FFmpeg com suporte a H.264 e AAC. O roteiro depende do catálogo descrito nessa versão. Se uma atualização do jogo mudar a ordem das conversas, confira as falas antes de gravar.

```powershell
npm run film:capture
npm run film:cut
```

O gravador usa o site em um servidor de loopback com uma porta temporária, sem credenciais da Azure. As tomadas usam o Chrome em modo headless, com uma janela de 1920 × 1080. Para a comparação em celular, três instâncias do player usam janelas de 390 × 844. O gravador acrescenta o cursor, a composição dos três celulares e o texto de encerramento apenas na captura. A edição usa os tempos de apresentação dos quadros e os eventos de reprodução de cada fala. O arquivo final tem 60 quadros por segundo.

Os intermediários ficam em `../studio/takes` e a saída padrão é `../Entrelinhas.mp4`. Use `TAKES` e `MOVIE` para alterar os caminhos. O comando `npm run film:capture -- start` repete somente a abertura. As outras tomadas são `menus`, `mobile`, `joke` e `end`.

## Som

As vozes e a música do menu são de Deadlock, da Valve. O tema foi lido da instalação local durante a mixagem. O volume desce ao entrar cada trecho de diálogo. As vozes usam o mesmo áudio do player, em velocidade normal. O repositório distribui apenas o vídeo mixado. Consulte a [política da Valve para vídeos](https://store.steampowered.com/video_policy).
