# Entrelinhas

Escolha dois heróis de Deadlock e ouça o que eles conversam antes da partida. O catálogo usado na demonstração reuniu **1.515 conversas entre 515 duplas**. As vozes são em inglês. A interface e as legendas mudam entre português brasileiro, inglês e espanhol latino-americano.

[![Prata e Mortícia no player do Entrelinhas](docs/preview.jpg)](https://github.com/GuilhermoPayossin/Entrelinhas/raw/refs/heads/main/docs/Entrelinhas.mp4)

[Abrir o Entrelinhas](https://thankful-flower-025085210.4.azurestaticapps.net/) · [Assistir à demonstração de 31 segundos](https://github.com/GuilhermoPayossin/Entrelinhas/raw/refs/heads/main/docs/Entrelinhas.mp4) · [Bastidores da gravação](docs/filme.md) · [Publicação na Azure](PUBLICAR.md)

O player foi escrito em React e TypeScript. Um analisador da Web Audio API mede a energia da fala e controla o movimento do retrato. O progresso usa o relógio do áudio em reprodução. Clicar no nome de um dos heróis mantém esse herói na seleção, pronto para a próxima dupla.

## Rodar a partir deste repositório

Use Node.js 24 e uma instalação local de Deadlock. A preparação consulta a Deadlock Wiki para obter os retratos e lê o jogo para montar o catálogo e localizar as artes dos nomes. Se o jogo estiver em uma pasta personalizada, defina `DEADLOCK_CITADEL` antes de começar.

```powershell
npm ci
npm ci --prefix tools/abrams
npm run assets
npm run build
npm start
```

Abra [a seleção local](http://127.0.0.1:4186/). Para trabalhar na interface com recarga automática, use `npm run dev`. Para compilar e checar os tipos sem instalar o jogo, bastam `npm ci` e `npm run build`. Essa compilação sem os recursos locais serve para desenvolvimento.

O repositório inclui o código, a revisão de legendas, as ferramentas de preparação, os testes e o vídeo. O acervo de vozes, música, artes e modelos originais fica fora do Git. As origens das imagens estão no [inventário](licenses/wiki-assets.json). A edição publicada funciona no navegador, sem conta, convite ou instalação do jogo.

## Edição web independente

Para produzir a pasta `web`, instale FFmpeg, execute os passos de preparação acima e rode `npm run build:web`. O arquivo executável pode ser indicado por `FFMPEG_PATH`. Depois disso, rode `npm run start:web` e abra [a prévia independente](http://127.0.0.1:4187/). Essa edição dispensa o jogo no dispositivo que vai reproduzir as conversas.

## Edição local integrada ao jogo no Windows

Com a compilação pronta, `Entrelinhas.cmd` inicia o mesmo servidor que `npm start`. Mantenha o terminal aberto enquanto usa o site. O servidor consulta `src/cast.json` e o índice da instalação.

A ponte procura a pasta do jogo em `D:\SteamLibrary`, `C:\Program Files (x86)\Steam` e `E:\SteamLibrary`. Para usar outra biblioteca, indique o caminho que contém `pak01_dir.vpk` antes de iniciar. Exemplo no PowerShell

```powershell
$env:DEADLOCK_CITADEL = 'D:\SteamLibrary\steamapps\common\Deadlock\game\citadel'
node local/server.mjs
```

O servidor atende apenas o computador local, em 127.0.0.1. Reinicie depois de atualizar o jogo para reler o índice. Ao rodar a edição integrada sem a instalação ou usando só o `dist`, ficam disponíveis os retratos e as nove fichas do piloto com links para o [Deadlock Voice Line Viewer](https://deadlock.vlviewer.com/characters/abrams/).

## Explorar

- Procure pelo nome ou navegue pela grade. Ao escolher um herói, os parceiros com conversas disponíveis continuam em destaque. Use a interrogação no canto inferior direito da grade para sortear uma dupla.
- Em **Ver conversas**, clique no nome que você quer manter. Ele volta sozinho para a grade, pronto para formar outra dupla. O menu **Conversas** lista todas as cenas da dupla. As setas ao lado dele passam de uma conversa à outra, voltando ao começo depois da última. As setas ao redor do Play passam de uma fala à outra. A reprodução é sempre em 1×.
- As setas navegam, Enter confirma e Esc fecha o painel ou volta à seleção. Com o foco no player, a barra de espaço pausa e retoma a voz.
- Clique na linha de progresso para ir a uma fala. O balão mostra a transcrição, o coração salva a conversa e o elo copia o endereço da fala. Links diretos, como [Apollo e Abrams](http://127.0.0.1:4186/#/apollo/abrams/4/1), abrem em pausa.
- O menu **Idioma** troca nomes, artes, busca, menus e legendas entre português brasileiro, inglês e espanhol latino-americano. A busca aceita os nomes nos três idiomas, mesmo sem acentos. A troca preserva a posição do áudio. Volume, idioma, aparência e favoritos ficam no navegador.
- A engrenagem abre **Configurações**. Personalize os controles, os títulos, o progresso, a caixa de fala, os atalhos e o movimento dos retratos. Com os controles ocultos, toque nos retratos para pausar ou continuar. O atalho H esconde a interface temporariamente. Toque na cena ou pressione H ou Esc para voltar. Em **Gravação**, a segunda opção começa a conversa do início com a interface oculta. A gravação de tela é feita pelo seu programa de captura.

## Atalhos e avanço automático

Em **Configurações → Atalhos**, clique na ação e pressione a tecla desejada. Letras, setas, números e espaço podem ser combinados com Shift. Uma tecla já ocupada troca de função com a anterior. Esc cancela a alteração. As preferências ficam salvas por navegador e endereço, inclusive depois de recarregar.

| Ação | Padrão |
| --- | --- |
| Conversa anterior e seguinte | ← e → |
| Fala anterior e seguinte | ↑ e ↓ |
| Reproduzir, pausar ou cancelar a contagem | Espaço |
| Reiniciar a conversa | R |
| Ocultar ou mostrar a interface | H |
| Listar conversas | C |
| Ler a conversa | T |
| Favoritar ou desfavoritar | F |

Cada fala começa assim que termina a anterior, sem espera extra. Em **Configurações → Geral → Avanço automático**, ative ou desative a passagem **Entre conversas**. O intervalo fica salvo neste navegador e vai de 0 a 10 segundos. O padrão é 2 segundos. Com 0, a próxima conversa começa imediatamente. Com o avanço desligado, o player para ao fim da conversa. A última conversa da dupla sempre termina sem reiniciar o ciclo. Clicar no aviso, pausar ou abrir um menu durante a contagem cancela o salto. O aviso fica oculto no modo de gravação.

## Legendas revisadas em português

O site aplica as 117 revisões de `src/pt-BR.json` ao abrir o catálogo. A revisão inclui a versão final de PT098. PT020 e PT024 continuam com a legenda do jogo. A aplicação confere a conversa, o número da fala, o personagem e o texto original em português. Se uma atualização mudar algum desses dados, a fala usa o texto da instalação. O jogo e o catálogo de origem ficam intactos.

Use `npm run qa:translations` para conferir as alterações com a instalação local.

## Catálogo desta instalação

O índice consultado tinha 1.515 conversas completas entre 515 duplas, com 6.641 falas de 42 heróis. Há 44 heróis na seleção. Warden e Sinclair têm retratos, mas suas conversas ficaram sem respostas suficientes para montar uma cena completa. Os números podem mudar com a versão do jogo.

Todas as falas do recorte têm texto em português brasileiro e inglês. A instalação tinha 3.458 legendas em espanhol latino-americano. A edição em `src/es-419.json` complementa as outras 3.183 e revisa 16 já existentes. O rascunho foi feito localmente com Argos Translate, com ajustes de nomes, gênero, contexto e humor orientados pelo inglês e pela revisão em português. A revisão manual do espanhol é parcial. O marcador EN fica reservado para trechos sem tradução em atualizações futuras.

A ponte em `local` lê os índices VPK e as tabelas de localização da instalação em modo de leitura. Para incluir uma conversa, confere os identificadores dos dois participantes, a sequência das falas, as legendas em inglês e a disponibilidade dos clipes. Na edição integrada, o áudio é lido sob demanda e fica fora do ZIP do código. A ordem segue os identificadores das falas. Cada clipe termina antes de começar o próximo, sem reconstrução das pausas internas das cenas do motor.

## Retratos e voz

Cada modelo entregue em `dl_models` recebeu quatro imagens WebP transparentes. O sufixo `select` identifica o pôster, `card` o retrato e `left` e `right` os ângulos de conversa. A grade usa os [cards da Deadlock Wiki](https://deadlock.wiki/Category:Hero_card_images). Depois da preparação, as artes ficam em **public/wiki**. Cada herói tem um card e uma ilustração completa em PNG, além da assinatura em SVG. Os arquivos foram preservados nos formatos e dimensões originais. O [inventário de fontes](licenses/wiki-assets.json) identifica a URL, as dimensões, o tamanho e a soma SHA-256 de cada imagem.

A seleção carrega as artes do próprio servidor. Ao mudar o foco, o navegador mantém o retrato e o nome atuais até decodificar ambos os arquivos do novo herói. Se o cursor seguir para outro card, a última escolha tem prioridade. Os renders do estúdio entram na seleção apenas se um arquivo local falhar. A galeria independente continua exibindo as versões do estúdio.

A conversa usa a mesma ilustração com cenário da seleção. Os WebP ficam como reserva em caso de falha local. Os 88 SVGs adicionais e os nomes em português e espanhol vêm da instalação do jogo, via `node tools/roster/names.mjs`.

A compilação inclui as 220 imagens em `dist/wiki`. Não há consulta à wiki durante a compilação, ao abrir a seleção ou ao reproduzir uma conversa. Para recuperar um arquivo ausente em `public/wiki`, instale as dependências de `tools/abrams`, execute `node tools/roster/wiki.mjs` com conexão à internet e rode `npm run build`. O importador preserva os arquivos já presentes.

O fundo usa um desenho geométrico em SVG, fachos de luz e partículas em CSS, com variações conforme o herói. A ilustração principal permanece fixa. A composição é uma adaptação para o arquivo de conversas. O movimento do cenário respeita a opção de movimento reduzido do sistema. A grade do computador exibe nove colunas. Em telas pequenas há seis colunas, rolagem e botões para avançar.

O arquivo `tools/roster/finishes.js` trata em separado os materiais do Dynamo, da Haze, da Paradox, do Viscous, da Nurse Harrow, do Infernus e do Mirage. Para renderizar novamente só esses heróis depois de preparar o cache, use `npm run render:roster -- dynamo haze paradox viscous harrow infernus mirage`. Copie as imagens correspondentes para `public/art` antes da compilação.

Os estúdios em `tools` usam poses, malhas e texturas fornecidas, com câmeras, luzes e materiais ajustados para a web. Tecidos com física, transparências, brilhos e materiais sem todos os mapas são aproximações. O navegador só precisa carregar as imagens. A página funciona com WebGL desligado.

Durante a conversa, `src/useSpeechMotion.ts` mede a energia da voz com Web Audio. O retrato de quem fala reage suavemente e o outro fica parado. Pausar, silenciar ou mudar de turno devolve o retrato à posição de repouso. O sistema respeita a preferência por movimento reduzido.

## Desenvolvimento

Use `npm ci` na raiz. Com `npm run dev`, abra [a versão de desenvolvimento](http://127.0.0.1:5186/). O comando `npm run build` compila a partir de `src` e `public`.

Para refazer os renders dos 43 personagens adicionais, use Node 24, Chrome, Python 3 com NumPy e o diretório fornecido com as subpastas `all_wip` e `all_staging`. As escolhas de modelo, pose e câmera estão em `tools/roster/roster.json`. O [estúdio do Abrams](tools/abrams/README.md) tem seu próprio processo.

```powershell
npm ci
npm ci --prefix tools/abrams
python -m pip install numpy
$dl = 'D:\dl_models'
python tools/roster/bake.py $dl
node tools/roster/maps.mjs $dl
node tools/roster/run.mjs
npm run render:roster
Get-ChildItem -LiteralPath ../studio/out -Filter *.webp | Copy-Item -Destination public/art
npm run build
node tools/roster/gallery.mjs
```

Os intermediários ficam em `../studio/cache`, as provas em `../studio/proofs` e os finais em `../studio/out`. Para revisar apenas uma pose, use por exemplo `node tools/roster/run.mjs yamato --shots=select`. Para recriar só a galeria offline, bastam os dois últimos comandos. Abra `../Galeria/index.html` e clique em uma imagem para ver o tamanho original.

## Verificação

Use `npm run qa:web` e `node tests/decode.mjs --web` para testar a edição web sem acessar o jogo. Os testes da edição integrada usam Chrome e a instalação local. Rode a compilação primeiro. Para as verificações de imagem, instale também as dependências em `tools/abrams`.

- `npm run qa:shortcuts` confere posição da marca, retorno pelos dois nomes, atalhos, contagem e cancelamento na edição web.
- `npm run qa:roster` verifica transparência e dimensões dos 176 arquivos, prévias dos 44 heróis, busca, seleção, favoritos, teclado e telas pequenas.
- `npm run qa:locale` testa os três idiomas, a busca, os cards indisponíveis e o sorteio de duplas.
- `npm run qa:selection` verifica as 220 artes com as conexões externas bloqueadas, simula atrasos durante a troca de heróis e testa os enquadramentos, o teclado e as conversas com Haze, Dynamo e Paradox.
- `npm run qa:audio` decodifica os clipes do catálogo no Chrome e mede as durações.
- `npm run qa:abrams` verifica o movimento ligado à voz, inclusive com WebGL desligado.
- `npm run qa` cobre o piloto e os controles.
- `node tests/playthrough.mjs` reproduz as nove conversas do piloto e compara a voz, a fala e o retrato destacado.
- `node tests/view.mjs 1440x900-abrams 390x844-play` gera capturas para revisão.

Deadlock, os personagens e os conteúdos do jogo pertencem à Valve. Entrelinhas é um estudo independente de fãs, sem afiliação oficial. As fontes são locais e suas licenças ficam em [licenses](licenses).
