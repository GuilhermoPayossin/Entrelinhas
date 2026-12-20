# Abrams no Entrelinhas

A conversão usa somente os arquivos descompilados enviados em `dl_models`. Os scripts aceitam a estrutura desse lote, com DMX binário 9 e modelo 22. Os índices, nomes de ossos e correções de roupa são específicos do Abrams.

## Gerar as imagens

O GLB em `tools/abrams` é um arquivo de trabalho. Este repositório não inclui o modelo nem os WebP renderizados. Prepare o GLB conforme a seção seguinte antes de gerar as imagens em `public/art`. Para repetir a renderização a partir da raiz do projeto, use Node 24 e Chrome.

```powershell
npm ci
npm ci --prefix tools/abrams
npm run render:abrams
npm run build
npm run qa:abrams
```

O estúdio em `still.js` usa Three.js com câmera ortográfica, luz principal com sombras, preenchimento azulado, contraluz âmbar e reflexos de duas fontes de estúdio. O shader realça os contornos e preserva a cor dos olhos. O script `render.mjs` abre o estúdio em uma página local temporária, grava PNGs transparentes em `../renders` e reduz os arquivos para a web com Sharp. Para ver uma prova rápida de um ângulo sem alterar o site, use `npm run render:abrams -- --draft left`.

| Imagem | Quadro |
| --- | --- |
| select | Pose de seleção original, ui_pose |
| left | Primeiro quadro de ui_shop_idle, câmera pela esquerda |
| right | ui_shop_idle em 0,65 s, contracampo sem espelhar a anatomia |
| card | Rosto e ombros em ui_shop_idle para o cartão offline |

## Reconstruir o GLB se necessário

Use Python 3 com NumPy, além das dependências acima. Ajuste o diretório para a localização do lote de origem.

```powershell
$dir = 'D:\dl_models\all_wip\models\heroes_wip\abrams'
python -m pip install numpy
node tools/abrams/textures.cjs $dir
python tools/abrams/convert.py $dir tools/abrams/abrams.glb
```

Os dados de origem ficam intactos. O conversor lê os arquivos com prefixo `abrams_` que possuem a hierarquia de 330 ossos correspondente às malhas. Combina corpo, cabeça, rosto, dentes, roupa, livro e arma, converte as coordenadas para Y vertical, incorpora texturas e normaliza as quatro influências de maior peso em cada vértice.

A aba do casaco tinha 4.492 vértices físicos com referências incompatíveis com a reprodução por esqueleto, inclusive pontos presos à arma. A versão web os aproxima por uma mistura gradual de quadril e coxas. Os materiais usam cor, normais, oclusão e máscara emissiva dos olhos quando disponíveis. Os efeitos de tecido e a iluminação do motor original não são simulados integralmente.

O GLB mantém ainda os demais clipes da conversão anterior. A página usa apenas os quadros fixos listados acima.
