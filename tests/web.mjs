import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { staticSite } from "../local/web.mjs";
import { once } from "node:events";
const site = staticSite().listen(0, "127.0.0.1");
await once(site, "listening");
const base = "http://127.0.0.1:" + site.address().port + "/";
const directory = ".qa/screenshots/";
mkdirSync(directory, { recursive: true });
const data = JSON.parse(readFileSync("web/catalog.json", "utf8"));
const config = JSON.parse(readFileSync("web/staticwebapp.config.json", "utf8"));
assert.equal(config.routes.at(-1).route, "/*");
for (const rule of config.routes)
  assert.deepEqual(rule.allowedRoles, ["anonymous"]);
assert.equal(config.responseOverrides?.["401"], undefined);
assert.deepEqual(
  config,
  JSON.parse(readFileSync("tools/staticwebapp.config.json", "utf8")),
);
assert(existsSync("web/preview.jpg"));
const lines = Object.values(data).flat();
for (const l of lines) {
  assert(l.pt && l.en && l.es);
  assert(l.audio.startsWith("./audio/") && existsSync("web/" + l.audio));
}
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
const errors = [],
  invalid = [];
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
  });
  p.setDefaultTimeout(6200);
  const el = (selector) => p.locator(selector);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!r.url().startsWith(base) || r.url().includes("__player"))
      invalid.push(r.url());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const toggle = (name) => p.getByRole("switch", { name, exact: true });
  const shot = async (name) => {
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((im) => im.decode()));
    });
    await p.waitForTimeout(240);
    await p.screenshot({ path: directory + "player-" + name + ".png" });
  };
  await p.goto(base);
  await el(".mystery:enabled").waitFor();
  await p.evaluate(() => document.fonts.ready);
  assert.equal(await el(".cards .portrait").count(), 44);
  const mark = () =>
    el(".brand").evaluate((b) => [
      b.offsetWidth,
      b.offsetHeight,
      b.querySelector("svg").clientWidth,
    ]);
  const logo = await mark();
  await el("[data-hero=graves]").click();
  await el("[data-hero=dynamo]").click();
  await el(".confirm").click();
  await button("Pausar").click();
  assert.deepEqual(await mark(), logo);
  assert.equal(await el(".controls button").count(), 5);
  assert.equal(await el(".scene-switch,.speed,.strip,.ribbon").count(), 0);
  await button("Conversa anterior").click();
  await p.waitForFunction(() => location.hash.endsWith("/3/1"));
  await button("Próxima conversa").click();
  await p.waitForFunction(() => location.hash.endsWith("/1/1"));
  await button("Pausar").click();
  await p.goto(base + "#/graves/dynamo/3/4");
  await el(".controls .play").waitFor();
  await shot("desktop");
  const layout = async () => {
    let details = await p.evaluate(() => {
      const get = (s) => document.querySelector(s).getBoundingClientRect();
      const a = get(".actor.left"),
        b = get(".actor.right"),
        box = get(".bubble"),
        mid = get(".controls button:nth-child(3)"),
        title = get(".duo h1"),
        nav = get(".chapters"),
        brand = get(".brand"),
        lang = get(".settings"),
        area = get(".pane p");
      return {
        delta: Math.abs(mid.x + mid.width / 2 - box.x - box.width / 2),
        order: mid.bottom < box.y,
        space: Math.round(mid.y - nav.bottom),
        pair: a.right <= b.left + 0.2,
        visible:
          box.bottom < innerHeight && box.left >= 0 && box.right <= innerWidth,
        header:
          brand.right <= lang.x &&
          (brand.bottom <= title.y + 1 ||
            (brand.right <= title.x && title.right <= lang.x)),
        height: Math.round(area.height),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert(
      details.delta < 1 &&
        details.order &&
        details.pair &&
        details.visible &&
        details.space >= 0 &&
        details.overflow <= 0 &&
        details.header,
      JSON.stringify([p.viewportSize(), details]),
    );
  };
  await layout();
  await button("Reproduzir").click();
  await p.waitForFunction(
    () => document.querySelector("audio").currentTime > 0.04,
  );
  const samples = await p.evaluate(async () => {
    const audio = document.querySelector("audio"),
      fill = document.querySelector(".track [aria-current=true] span");
    let frames = 0,
      max = 0;
    const seen = new Set(),
      start = performance.now();
    while (performance.now() - start < 340) {
      await new Promise(requestAnimationFrame);
      const scale = new DOMMatrix(getComputedStyle(fill).transform).a;
      max = Math.max(max, Math.abs(scale * audio.duration - audio.currentTime));
      seen.add(scale);
      frames++;
    }
    return { frames, unique: seen.size, max, rate: audio.playbackRate };
  });
  console.log("Progress", samples);
  assert(samples.unique >= 3 && samples.max < 0.09 && samples.rate === 1);
  await button("Pausar").click();
  const progress = () =>
    el(".track [aria-current=true] span").getAttribute("style");
  const paused = await progress();
  await p.waitForTimeout(210);
  assert.equal(await progress(), paused);
  await el(".track button").nth(1).click();
  await el(".track button:nth-child(2)[aria-current=true]").waitFor();
  assert.match(await progress(), /scaleX\(0\)/);
  await button("Configurações").click();
  await shot("settings");
  await toggle("Movimento de quem fala").click();
  await toggle("Controles de reprodução").click();
  await toggle("Barra de progresso").click();
  await button("Fechar").click();
  await el(".tap-scene").tap({ position: { x: 240, y: 280 } });
  await p.waitForFunction(
    () => document.querySelector("audio").currentTime > 0.05,
  );
  assert.equal(await el(".actor[style*='--voice']").count(), 0);
  await p.reload();
  await el(".still").waitFor();
  assert(
    !(await el(".controls").isVisible()) &&
      !(await el(".timeline").isVisible()),
  );
  await button("Configurações").click();
  await button("Restaurar aparência padrão").click();
  await button("Ocultar interface").click();
  assert(await el(".bubble").isVisible());
  for (const q of [
    "header",
    ".chapters",
    ".controls",
    ".timeline",
    ".line-tools",
    ".duo h1",
  ])
    assert(!(await el(q).isVisible()));
  await shot("clean");
  await el(".restore-view").tap();
  await el("header").waitFor();
  await p.keyboard.press("h");
  await el(".restore-view").waitFor();
  await p.keyboard.press("Escape");
  await button("Configurações").click();
  await button("Reproduzir do início sem interface").click();
  await p.waitForFunction(
    () =>
      location.hash.endsWith("/3/1") &&
      document.querySelector("audio").currentTime > 0.03,
  );
  await el(".restore-view").click({ position: { x: 100, y: 225 } });
  await button("Voltar").click();
  await el(".mystery").waitFor();
  assert.equal(
    await el(".cards button").evaluateAll(
      (bs) =>
        bs
          .flatMap((b) => b.getAnimations())
          .filter((a) => a.playState === "running" && !a.transitionProperty)
          .length,
    ),
    0,
  );
  await p.goto(base + "#/graves/dynamo/3/4");
  await el(".bubble").waitFor();
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [430, 932],
    [768, 1024],
    [844, 390],
    [667, 375],
    [1280, 720],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width, height });
    await shot(width + "x" + height);
    await layout();
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await el(".lang").tap();
  await p.getByText("Español latinoamericano", { exact: true }).tap();
  assert.equal(await el(".pane p").innerText(), "¿Eres amigo de mis padres?");
  await button("Configuración").tap();
  await shot("settings-mobile");
  await button("Cerrar").tap();
  await button("Reproducir").tap();
  await p.waitForFunction(
    () => document.querySelector("audio").currentTime > 0.12,
  );
  await button("Pausar").tap();
  await p.goto(base + "#/haze/mcginnis/2/4");
  await el(".extended").waitFor();
  await shot("long");
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height });
    await layout();
  }
  console.log(
    lines.length,
    "complete PT/EN/ES lines. Desktop, mobile, recording, settings, navigation, playback OK.",
  );
  assert.deepEqual(invalid, []);
  assert.deepEqual(errors, []);
} finally {
  console.log({ errors, invalid });
  await browser.close();
  site.close();
}
