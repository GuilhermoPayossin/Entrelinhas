import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import fs from "node:fs";
const dir = ".qa/screenshots/";
fs.mkdirSync(dir, { recursive: true });
const base = "http://127.0.0.1:4237/";
const app = await preview({ preview: { port: 4237, strictPort: true } });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--disable-webgl"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(7000);
  const el = (s) => page.locator(s),
    hero = (id) => el(".cards [data-hero=" + id + "]");
  const lang = async (name, code) => {
    await el(".lang").click();
    await page.getByText(name, { exact: true }).click();
    await el('html[lang="' + code + '"]').waitFor();
  };
  const shot = async (name) => {
    await page.evaluate(() =>
      Promise.all([
        document.fonts.ready,
        ...[...document.images].map((i) => i.decode()),
      ]),
    );
    await page.waitForTimeout(380);
    await page.screenshot({ path: dir + name + ".png" });
  };
  await page.goto(base);
  await el(".mystery:enabled").waitFor();
  const r = await el(".mystery").boundingBox(),
    last = await hero("yamato").boundingBox(),
    end = await hero("doorman").boundingBox();
  assert(Math.abs(r.y - last.y) < 3 && Math.abs(r.x - end.x) < 3);
  const hover = async (h) => {
    await h.hover();
    await page.waitForTimeout(250);
    const [filter, transform, clip] = await h.evaluate((b) => {
      const s = getComputedStyle(b.querySelector(".face"));
      return [
        s.filter,
        s.transform,
        getComputedStyle(document.querySelector(".caption")).clipPath,
      ];
    });
    assert.match(filter, /grayscale\(1\)/);
    assert.notEqual(transform, "none");
    assert.equal(clip, "none");
  };
  await hover(hero("warden"));
  await hero("graves").click();
  await hover(
    el(
      ".cards .unavailable:not([data-hero=sinclair]):not([data-hero=warden])",
    ).first(),
  );
  await hero("dynamo").hover();
  await el(".poster.dynamo").waitFor();
  await shot("idiomas-dupla");
  let lastKey = "";
  for (let i = 0; i < 12; i++) {
    await el(".mystery").click();
    const selected = await el(".cards .selected").evaluateAll((btns) =>
      btns.map((b) => b.dataset.hero),
    );
    assert.equal(selected.length, 2);
    assert.notEqual(lastKey, selected.join("/"));
    lastKey = selected.join("/");
    assert(await el(".confirm").isEnabled());
  }
  await el("input").fill("Paige");
  await el(".wiki-name[alt=Gina]").waitFor();
  await el("input").fill("O Porteiro");
  assert.equal(await hero("doorman").count(), 1);
  await el("input").fill("Morticia");
  assert.equal(await hero("graves").count(), 1);
  await lang("English", "en");
  await el(".wiki-name[alt=Graves]").waitFor();
  assert.equal(await el("input").getAttribute("placeholder"), "Find a hero");
  assert.equal(await el(".mystery").getAttribute("aria-label"), "Random pair");
  await el("input").fill("");
  await hero("paige").focus();
  await el(".wiki-name[alt=Paige]").waitFor();
  await page.reload();
  await el("html[lang=en]").waitFor();
  await shot("idiomas-en");
  await page.setViewportSize({ width: 320, height: 568 });
  await shot("idiomas-en-mobile");
  await el(".mystery").scrollIntoViewIfNeeded();
  await el(".mystery").click();
  assert(await el(".confirm").isEnabled());
  await page.goto(base + "#/graves/dynamo/3/4");
  await el(".actor .wiki-poster[data-ready]").first().waitFor();
  assert.match(await el(".pane p").innerText(), /friend of my parents/);
  await lang("Español latinoamericano", "es-419");
  assert.equal(
    await el(".index").getAttribute("aria-label"),
    "Conversaciones",
  );
  await lang("Português brasileiro", "pt-BR");
  assert.equal(await el(".pane p").innerText(), "Você é amigo dos meus pais?");
  assert.equal(await el(".credit strong").textContent(), "Mortícia");
  assert.equal(await el(".actor img.wiki-poster").count(), 2);
  await shot("idiomas-pt-mobile");
  await page.setViewportSize({ width: 1440, height: 900 });
  await shot("idiomas-conversa");
  await page.goto(base + "#/haze/dynamo/1/1");
  await el(".actor.haze").waitFor();
  await shot("idiomas-bruma");
  assert.deepEqual(errors, []);
  console.log(
    "Random pairs, grayscale, unmasked captions, local posters, cross-language search, session and reviewed PT-BR dialogue OK",
  );
} finally {
  await browser.close();
  await app.close();
}
