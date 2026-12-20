import assert from "node:assert/strict";
import { chromium } from "playwright";
import { staticSite } from "../local/web.mjs";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
const server = staticSite().listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port + "/";
const shots = ".qa/screenshots/";
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.setDefaultTimeout(5500);
p.on("pageerror", (e) => errors.push(e.message));
const el = (q) => p.locator(q);
const btn = (name) => p.getByRole("button", { name, exact: true });
const shot = async (name) =>
  p.screenshot({ path: shots + "latest-" + name + ".png" });
const press = (k) => p.keyboard.press(k);
const click = (name) => btn(name).click();
const at = async (path) =>
  p.waitForFunction((s) => location.hash.endsWith(s), path);
const goto = async (path) => {
  await p.goto(base + "#/silver/graves/" + path);
  await el(".bubble").waitFor();
  await at(path);
};
const finish = async () => {
  await el("audio[data-main]").evaluate(async (a) => {
    if (a.readyState < 1)
      await new Promise((r) =>
        a.addEventListener("loadedmetadata", r, { once: true }),
      );
    a.onended &&
      a.addEventListener("ended", () => (window.endTime = performance.now()), {
        once: true,
      });
    a.currentTime = a.duration - 0.09;
    await a.play();
  });
};
try {
  await p.goto(base);
  await el(".mystery:enabled").waitFor();
  await p.evaluate(() => document.fonts.ready);
  const rect = async () =>
    p.evaluate(() =>
      [".brand", ".brand svg", ".brand span"].map((s) => {
        const { left, top, width, height } = document
          .querySelector(s)
          .getBoundingClientRect();
        return [left, top, width, height];
      }),
    );
  for (const [width, height] of [
    [1440, 900],
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height });
    await p.mouse.move(1, 1);
    await el(".cards").waitFor();
    const mark = await rect();
    await goto("1/1");
    assert.deepEqual(await rect(), mark, "logo position " + width);
    await el(".duo h1 button").last().click();
    await el(".cards").waitFor();
    assert.deepEqual(
      await el(".portrait.selected").evaluateAll((arr) =>
        arr.map((b) => b.dataset.hero),
      ),
      ["graves"],
    );
    await el("[data-hero=dynamo]").click();
    assert(await el(".confirm").isEnabled());
    await el(".confirm").click();
    await at("/graves/dynamo/1/1");
    await el(".duo h1 button").first().click();
    assert.deepEqual(
      await el(".portrait.selected").evaluateAll((arr) =>
        arr.map((b) => b.dataset.hero),
      ),
      ["graves"],
    );
  }
  console.log("Identical logo bounds and both hero links in 6 viewports");
  await p.setViewportSize({ width: 1440, height: 900 });
  await goto("1/1");
  await press("ArrowDown");
  await at("1/2");
  await press("ArrowUp");
  await at("1/1");
  await press("ArrowRight");
  await at("2/1");
  await press("ArrowLeft");
  await at("1/1");
  await click("Pausar");
  await click("Configurações");
  await click("Atalhos");
  const key = (action) => el(".key-row").filter({ hasText: action });
  await key("Próxima conversa").click();
  await press("j");
  await key("Próxima fala").click();
  await press("ArrowUp");
  assert.equal(await key("Fala anterior").locator("kbd").innerText(), "↓");
  await key("Ler conversa").click();
  await press("Escape");
  assert(await el("dialog").isVisible());
  await shot("keys");
  await click("Fechar");
  await p.reload();
  await el(".bubble").waitFor();
  await press("ArrowUp");
  await at("1/2");
  await press("j");
  await at("2/1");
  await click("Configurações");
  await click("Atalhos");
  await click("Restaurar atalhos padrão");
  await click("Fechar");
  await press("ArrowRight");
  await at("3/1");
  const timer = el(".countdown");
  const delay = p.getByRole("slider", { name: "Intervalo" });
  const advance = p.getByRole("switch", { name: "Entre conversas" });
  const last = () => el(".track button").last().click();
  const elapsed = () => p.evaluate(() => performance.now() - window.endTime);
  const interval = async (value) => {
    await delay.press("Home");
    for (let i = 0; i < value; i++) await delay.press("ArrowRight");
    assert.equal(await delay.inputValue(), String(value));
  };
  await finish();
  await at("/3/2");
  const lineMs = await elapsed();
  assert(lineMs < 550, "extra delay within conversation " + lineMs);
  assert.equal(await timer.count(), 0);
  await press("ArrowLeft");
  await at("/2/1");
  await last();
  await finish();
  await timer.filter({ hasText: "Próxima conversa em 2 s" }).waitFor();
  await shot("wait");
  await timer.filter({ hasText: "1 s" }).waitFor();
  await at("/3/1");
  const defaultMs = await elapsed();
  assert(defaultMs >= 1980 && defaultMs < 2470, "default timer " + defaultMs);
  await last();
  await finish();
  await btn("Repetir conversa").waitFor();
  assert.equal(await timer.count(), 0);
  await click("Configurações");
  assert.equal(await p.getByText("Entre falas", { exact: true }).count(), 0);
  assert.equal(await delay.inputValue(), "2");
  await interval(3);
  await shot("delay");
  await click("Fechar");
  await goto("1/1");
  await p.reload();
  await el(".bubble").waitFor();
  await click("Configurações");
  assert.equal(await delay.inputValue(), "3");
  await click("Fechar");
  await last();
  await click("Reproduzir");
  await finish();
  await timer.filter({ hasText: "3 s" }).waitFor();
  assert.equal(
    await el(".count-ring").evaluate(
      (e) => getComputedStyle(e).animationDuration,
    ),
    "3s",
  );
  await timer.filter({ hasText: "2 s" }).waitFor();
  await timer.filter({ hasText: "1 s" }).waitFor();
  await at("/2/1");
  const customMs = await elapsed();
  assert(customMs >= 2980 && customMs < 3470, "custom timer " + customMs);
  await last();
  await finish();
  await timer.click();
  await p.waitForTimeout(3100);
  assert(p.url().includes("/2/"));
  await btn("Repetir conversa").waitFor();
  await click("Configurações");
  await interval(0);
  await click("Fechar");
  await click("Repetir conversa");
  await last();
  await finish();
  await at("/3/1");
  assert((await elapsed()) < 550);
  assert.equal(await timer.count(), 0);
  await click("Pausar");
  await click("Configurações");
  await advance.click();
  assert(await delay.isDisabled());
  await click("Fechar");
  await goto("1/1");
  await p.evaluate(() => {
    const key = "entrelinhas-player";
    const stored = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(
      key,
      JSON.stringify({ ...stored, autoLines: false, sceneDelay: -10 }),
    );
  });
  await p.reload();
  await el(".bubble").waitFor();
  await click("Configurações");
  assert.equal(await delay.inputValue(), "2");
  assert(await delay.isDisabled());
  await click("Fechar");
  await click("Reproduzir");
  await finish();
  await at("/1/2");
  assert((await elapsed()) < 550);
  assert.equal(await timer.count(), 0);
  await last();
  await finish();
  await btn("Repetir conversa").waitFor();
  assert.equal(await timer.count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Bindings, continuous lines, zero delay, cancellation, final stop, preferences and legacy settings OK",
    { lineMs, defaultMs, customMs },
  );
} finally {
  console.log(p.url(), errors);
  await browser.close();
  server.close();
}
