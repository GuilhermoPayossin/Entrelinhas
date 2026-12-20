import fs from "node:fs";
import path from "node:path";
const out = "../Galeria";
const cast = JSON.parse(fs.readFileSync("src/cast.json"));
const dir = path.join(out, "art");
fs.mkdirSync(dir, { recursive: true });
for (const k in cast)
  for (const shot of ["select", "left", "right", "card"]) {
    const f = k + "-" + shot + ".webp";
    fs.copyFileSync("public/art/" + f, path.join(dir, f));
  }
const fonts = fs
  .readdirSync("dist/assets")
  .filter((f) =>
    /^(anton-latin-400-normal|jost-latin-wght-normal|rye-latin-400-normal)-.*\.woff2/.test(
      f,
    ),
  );
for (const file of fonts) {
  const name = file.split("-")[0];
  fs.copyFileSync("dist/assets/" + file, out + "/" + name + ".woff2");
  fs.copyFileSync("licenses/" + name + ".txt", out + "/" + name + ".txt");
}
fs.writeFileSync(
  out + "/index.html",
  `<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Entrelinhas · Galeria do elenco</title>
<style>
@font-face{font-family:Anton;src:url(anton.woff2)}
@font-face{font-family:Jost;src:url(jost.woff2)}
@font-face{font-family:Rye;src:url(rye.woff2)}
*{box-sizing:border-box}
body{background:#0d1817;color:#ffedcb;font:500 16px Jost, sans-serif;margin:0 auto;padding:0 clamp(16px,5vw,100px) 60px;max-width:2000px}
header,li,.tools,footer{display:flex;align-items:center;justify-content:space-between;gap:14px}
header, footer{padding:24px 0;border-bottom:1px solid #d6c39480}
header span{font:clamp(15px,2vw,26px) Rye;letter-spacing:.05em;text-transform:uppercase}
small{color:#d3bc90;text-transform:uppercase;letter-spacing:.12em}
h1{font:400 clamp(48px,7.6vw,154px)/1.1 Anton;text-transform:uppercase;letter-spacing:.005em;margin:.52em 0 .32em}
.tools{position:sticky;top:0;background:#0d1817f7;z-index:2;padding:15px 0;border-block:1px solid #d6c39480;flex-wrap:wrap}
nav{display:flex;gap:7px;flex-wrap:wrap}
button,input{font:inherit;color:inherit;background:none;border:1px solid #dfc48580;padding:.46em .9em;cursor:pointer}
input{cursor:text;min-width:0}
input::placeholder{color:#e1cfb3}
button[aria-pressed=true],button:hover{background:#a0efca;color:#0a1d19;border-color:#a0efca}
ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:28px 16px;list-style:none;padding:0;margin:28px 0}
li{display:block;max-width:550px}
a{display:block;text-decoration:none;color:inherit}
picture{display:block;aspect-ratio:1.08;position:relative;overflow:hidden;background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--h),#ffdb8a 38%) 0 31%,transparent 31.3%),repeating-conic-gradient(from 12deg at 50% 30%,#fff0c011 0 8deg,transparent 8deg 18deg),linear-gradient(color-mix(in srgb,var(--h) 35%,#142522),#0d1918);box-shadow:inset 0 0 0 1px #eacb893d}
a:hover picture{outline:2px solid #a0efca}
picture img{width:100%;height:100%;display:block;object-fit:contain;object-position:center bottom}
.card picture{aspect-ratio: .737}
strong{display:block;text-transform:uppercase;font:normal clamp(20px,2vw,34px) Anton;letter-spacing:.02em;border-top:1px solid var(--h);padding-top:.2em}
strong span{font:18px Jost;float:right;color:var(--h)}
footer{flex-wrap:wrap;color:#b6bcae}
@media(max-width:650px){ul{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 10px}button{font-size:14px;padding:.5em .56em} input{width:100%}header small{font-size:10px}.tools{gap:9px}strong span{display:none}}
</style>
<header><span>✦ Entrelinhas</span><small>44 heróis · 176 arquivos</small></header>
<h1>Galeria do elenco</h1>
<div class="tools"><nav aria-label="Enquadramento">
<button data-shot="select" aria-pressed="true">Seleção</button><button data-shot="left" aria-pressed="false">Esquerda</button><button data-shot="right" aria-pressed="false">Direita</button><button data-shot="card" aria-pressed="false">Card</button>
</nav><input aria-label="Buscar herói" placeholder="Buscar herói" type="search"></div>
<ul></ul>
<footer><span>Abra um retrato para ver o WebP transparente em tamanho original.</span><span>Estudo de fãs · Personagens de Deadlock, Valve</span></footer>
<script>
const cast=${JSON.stringify(cast)}
let view="select"
const search=document.querySelector('input'), list=document.querySelector('ul')
function render(){
list.replaceChildren()
list.className=view
for(const [id,{name,hue}] of Object.entries(cast)){
if(!name.toLowerCase().includes(search.value.toLowerCase().trim()))continue
const item=document.createElement('li')
item.style.setProperty('--h',hue)
const src='art/'+id+'-'+view+'.webp'
item.innerHTML='<a target="_blank" rel="noopener" href="'+src+'"><picture><img alt="" loading="lazy" src="'+src+'"></picture><strong><span>↗</span>'+name+'</strong></a>'
list.append(item)
}
if(!list.childElementCount)list.textContent='Nenhum herói com esse nome.'
}
for(const btn of document.querySelectorAll('button'))btn.onclick=()=>{view=btn.dataset.shot;for(const b of document.querySelectorAll('button'))b.setAttribute('aria-pressed',b===btn);render()}
search.oninput=render;render()
</script></html>`,
);
