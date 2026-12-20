# Entrelinhas na web

A pasta local `web` contém a edição estática após a preparação. O pacote de mídia é privado. Ele contém as 1.515 conversas completas de início de partida que o projeto indexou, as 6.641 falas com voz em inglês e legendas nos três idiomas e as artes dos 44 heróis. A seleção tem 515 duplas com diálogo. Warden e Sinclair continuam indisponíveis porque faltam respostas para formar conversas completas nessa versão. Não é um catálogo de todas as falas de combate do jogo.

O navegador baixa as imagens exibidas, o catálogo e os clipes conforme a reprodução avança. O player antecipa a fala seguinte. Não há conexão com Steam, VPK, servidor doméstico ou banco de dados. O link de uma fala usa um fragmento como `#/graves/dynamo/3/4`. Isso permite abrir a mesma URL sem configurar redirecionamentos.

## Acesso pela Azure

A [política de vídeos da Valve](https://store.steampowered.com/video_policy) permite vídeos gratuitos com conteúdo do jogo e se opõe expressamente à distribuição separada de vozes, música e outros assets. A exportação inclui 6.641 arquivos de áudio individuais. Por esse motivo, a configuração inicial do Azure Static Web Apps exige a função `entrelinhas_owner` para todas as rotas do projeto. O acesso usa o GitHub e um convite individual. Não publique o acervo nem o ZIP em um repositório aberto. Para divulgar o site completo ao público, confirme previamente as permissões com a Valve e com os titulares das artes.

O controle de acesso depende do Azure Static Web Apps. Um servidor de arquivos comum ignora `staticwebapp.config.json`. Os servidores locais do projeto escutam apenas no próprio PC.

Acesse a edição privada aceitando o convite da Azure na conta GitHub indicada. Após a autenticação, abra o endereço da aplicação. As preferências da prévia local e as do site na Azure são independentes.

## Testar no PC sem a instalação

Com o projeto em `site` e Node.js 24 atualizado, execute `npm run start:web`. Se estiver usando uma cópia do projeto sem a pasta `web`, extraia **Entrelinhas-Web.zip** nessa pasta. O arquivo `index.html` deve ficar diretamente em `web`. Acesse [a prévia da versão independente](http://127.0.0.1:4187/#/graves/dynamo/3/4). O player abre em pausa. O servidor fica restrito ao próprio PC. Um duplo clique no HTML não fornece o protocolo HTTP necessário para carregar o catálogo.

Também é possível testar somente o ZIP extraído com um servidor estático. Com Python 3, abra o terminal na pasta do `index.html` e execute `python -m http.server 4187 --bind 127.0.0.1`. Use a mesma URL.

## Azure Static Web Apps

A edição atual ocupa aproximadamente 211 MB descompactada, com 6.883 arquivos. O [plano Free](https://learn.microsoft.com/en-us/azure/static-web-apps/quotas) prevê 250 MB por ambiente, 500 MB somando os ambientes, 15.000 arquivos e 100 GB de tráfego mensal incluído. Não é necessário provisionar uma API, um Blob Storage ou um serviço de conversão de mídia. Acompanhe as cotas se o tráfego crescer. O endereço padrão da Azure evita a compra de um domínio.

### Envio restrito

O script `tools/azure.ps1` confere tamanho, quantidade, caminhos, existência dos clipes e proteção de todas as rotas. Sem parâmetros ele não cria nem altera recursos. Use PowerShell 7. A publicação exige uma sessão ativa do Azure CLI da conta de estudante e a [CLI oficial do Static Web Apps](https://learn.microsoft.com/en-us/azure/static-web-apps/static-web-apps-cli-deploy). O script procura a CLI do projeto ou o comando swa.cmd no PATH. Os tokens ficam somente no processo de envio.

1. Na raiz do projeto, execute `./tools/azure.ps1` para validar o conteúdo da pasta `web`.
2. Após autenticar a conta de estudante com Azure CLI, confira o nome e o ID da assinatura. O comando de implantação é `./tools/azure.ps1 -Deploy -SubscriptionId ID_DA_ASSINATURA`. O aplicativo usa Central US. Para implantação em outra região, use o parâmetro Location. O grupo dedicado é RG-Entrelinhas e o aplicativo chama-se entrelinhas. O script solicita a camada Free, sem alterar recursos do Liquid.
3. No portal do recurso, abra a área de gerenciamento de funções, gere um convite do provedor `github` em minúsculas para sua conta e use o papel `entrelinhas_owner`. Abra o link de convite e aceite com a conta correta. Guarde o convite em local privado. Consulte a [autenticação do Static Web Apps](https://learn.microsoft.com/en-us/azure/static-web-apps/authentication-authorization).
4. Verifique se as requisições anônimas para a raiz, catálogo e um MP3 são redirecionadas para o login ou recusadas. Após entrar como proprietário, abra `/#/graves/dynamo/3/4`, confira o som e as legendas e teste o celular. O pacote contém todos os áudios. Nenhuma chamada a `/__player/` deve ser feita.

## Atualizar o catálogo

Para gerar outra edição, a máquina de compilação precisa da instalação de origem, Node 24 recente, FFmpeg com libmp3lame e as dependências locais. O visitante não precisa de nada disso. Com o FFmpeg no PATH ou em `FFMPEG_PATH`, execute na raiz do projeto

```powershell
npm ci
npm ci --prefix tools/abrams
npm run assets
npm run build:web
npm run qa:web
node tests/decode.mjs --web
```

O exportador lê a instalação sem alterá-la. Gera cópias MP3 mono a 80 kbps e WebP para os pôsteres e cards. Calcula os tamanhos e interrompe a preparação se ultrapassar o limite configurado. As vozes podem apresentar alguma perda em relação às originais. Os clipes recebem nomes derivados do conteúdo. Na Azure, esses arquivos têm cache privado de uma hora. O catálogo é revalidado. As traduções complementares só são aplicadas às falas de origem correspondentes. Depois de atualizações do jogo, confira as novas falas e as cotas antes de publicar outra edição.
