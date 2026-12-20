import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const sharp = createRequire(
  new URL("../tools/abrams/package.json", import.meta.url),
)("sharp");
const cast = JSON.parse(fs.readFileSync("src/cast.json"));
const list = Object.keys(cast);
fs.mkdirSync(".qa/screenshots", { recursive: true });
const files = fs.readdirSync("dist/art");
assert.equal(list.length, 44);
assert.equal(files.length, 4 * list.length);
for (const id of list)
  for (const view of ["select", "card", "left", "right"]) {
    const name = id + "-" + view + ".webp";
    const info = await sharp("dist/art/" + name).metadata();
    assert(info.hasAlpha && info.width >= (view === "card" ? 440 : 1400), name);
  }
const site = await preview({ preview: { port: 4229 } });
const url = "http://127.0.0.1:4229/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--disable-webgl"],
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => errors.push(e.message));
  const p = (sel) => page.locator(sel);
  const press = (key) => page.keyboard.press(key);
  const hero = (h) => p("[data-hero=" + h + "]");
  const search = p("input[type=search]");
  const playing = () =>
    page.waitForFunction(
      () => document.querySelector("audio[data-main]")?.currentTime > 0.025,
    );
  async function shot(id) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(480);
    await page.screenshot({ path: ".qa/screenshots/" + id + ".png" });
  }
  await page.goto(url);
  await p(".mystery:enabled").waitFor();
  const metrics = await page.evaluate(async () => {
    const catalog = await (await fetch("./__player/catalog")).json();
    const groups = new Map();
    for (const lines of Object.values(catalog)) {
      const k = [...new Set(lines.map((l) => l.who))].sort().join("/");
      groups.set(k, 1 + (groups.get(k) ?? 0));
    }
    return { pairs: groups.size, scenes: Object.keys(catalog).length };
  });
  console.log(metrics);
  assert(metrics.pairs > 3);
  await shot("roster-home");
  const clipping = await page.evaluate(async () => {
    await document.fonts.ready;
    const bad = [];
    for (const btn of document.querySelectorAll(".cards [data-hero]")) {
      btn.focus({ preventScroll: true });
      const hero = btn.dataset.hero;
      const limit = performance.now() + 3500;
      const get = (kind) => document.querySelector(".wiki-" + kind);
      while (
        !get("poster")?.src.endsWith(hero + "-poster.png") ||
        !get("name")?.src.endsWith(hero + "-name-pt.svg")
      ) {
        if (performance.now() > limit) throw Error("preview " + hero);
        await new Promise(requestAnimationFrame);
      }
      await Promise.all([get("poster").decode(), get("name").decode()]);
      const text = get("name"),
        slot = document.querySelector(".caption");
      if (text.clientWidth > slot.clientWidth + 1)
        bad.push([hero, text.clientWidth, slot.clientWidth]);
    }
    return bad;
  });
  console.log("Title overflows", clipping);
  assert(
    await p(".cards").evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
  );
  await hero("geist").hover();
  await shot("roster-geist");
  await search.fill("warDeN");
  assert.equal(await p(".portrait").count(), 1);
  await hero("warden").click();
  assert.equal(await p(".confirm").isDisabled(), true);
  await search.fill("yamato");
  await press("Enter");
  await press("Enter");
  await search.fill("abrams");
  await hero("abrams").click();
  await p(".confirm").click();
  await playing();
  assert(page.url().endsWith("#/yamato/abrams/1/1"));
  await p("[aria-label=Pausar]").click();
  await shot("yamato-stage");
  await p(".return").click();
  await p(".cards").waitFor();
  await page.goto(url + "#/apollo/abrams/4/1");
  await p(".index").waitFor();
  assert.match(await p(".index").textContent(), /04 \/ 04/);
  await p(".index").click();
  assert.equal(await p("dialog .entry").count(), 4);
  await press("Escape");
  await p("[aria-label=Reproduzir]").click();
  await playing();
  await p('[aria-label="Favoritar conversa"]').click();
  await p(".return").click();
  await page.getByText("Favoritos", { exact: true }).click();
  await p("dialog .transcript").click();
  await playing();
  assert(page.url().endsWith("/4/1"));
  await page.goto(url + "#/warden/sinclair/1/1");
  await p(".cards").waitFor();
  assert.equal(await p(".confirm").isDisabled(), true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + "#/danny/violet/1/1");
  await page.reload();
  await p(".duo").waitFor();
  await shot("violet-stage");
  const box = await p(".duo h1").boundingBox();
  assert(box.x >= 0 && box.x + box.width <= 391);
  await page.goto(url);
  await p(".mystery:enabled").waitFor();
  await page.getByRole("button", { name: "Próximos heróis" }).click();
  await page.waitForFunction(
    () => document.querySelector(".cards").scrollTop > 40,
  );
  await search.fill("Violet");
  await hero("violet").click();
  await search.fill("Deadman Danny");
  await hero("danny").click();
  await p(".confirm").click();
  await playing();
  assert.deepEqual(errors, []);
  console.log(
    "176 assets, WebGL off, 44 previews, search, invalid pair, keyboard, playback, favorite, chapter 4 and mobile OK",
  );
} finally {
  await browser.close();
  await site.close();
}
