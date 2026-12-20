import { chromium } from "playwright";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import fs from "node:fs";
import { preview } from "vite";
const dir = ".qa/screenshots";
fs.mkdirSync(dir, { recursive: true });
const cast = JSON.parse(fs.readFileSync("src/cast.json"));
const manifest = JSON.parse(fs.readFileSync("licenses/wiki-assets.json"));
assert.equal(manifest.images.length, 3 * Object.keys(cast).length);
for (const file of manifest.images) {
  const blob = fs.readFileSync("dist/wiki/" + file.file);
  assert.equal(
    createHash("sha256").update(blob).digest("hex"),
    file.sha256,
    file.file,
  );
}
const server = await preview({ preview: { port: 4226 } });
const b = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--disable-webgl"],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.setDefaultTimeout(16500);
  const origin = "http://127.0.0.1:4226/";
  const external = [],
    old = [],
    artwork = new Set();
  await p.route("**/*", (route) => {
    const url = route.request().url();
    if (!url.startsWith(origin)) {
      external.push(url);
      return route.abort();
    }
    if (url.match(/\/art\/[a-z]+-(card|select)\.webp/)) old.push(url);
    if (url.startsWith(origin + "wiki/")) artwork.add(url);
    return route.continue();
  });
  await p.goto("http://127.0.0.1:4226/");
  await p.waitForFunction(
    () =>
      document.querySelectorAll(".cards .wiki-card[data-ready]").length === 44,
  );
  const allCards = await p
    .locator(".cards .wiki-card")
    .evaluateAll((images) =>
      images.map((i) => [
        i.closest("button").dataset.hero,
        decodeURIComponent(i.src.split("/").pop()),
        i.naturalWidth,
        i.naturalHeight,
        getComputedStyle(i).opacity,
      ]),
    );
  for (const [id, name, w, h, opacity] of allCards) {
    assert.equal(name, id + "-card.png");
    assert(w >= 240 && h >= 320 && opacity === "1");
  }
  console.log("All 44 game cards loaded, dimensions and character mapping OK");
  async function pick(id) {
    const item = p.locator("[data-hero=" + id + "]");
    await item.focus();
    await p.locator(".poster." + id + " .wiki-poster[data-ready]").waitFor();
    await p.locator(".wiki-name[data-ready]").waitFor();
    await p.waitForFunction(() =>
      [...document.querySelectorAll(".wiki-name,.wiki-poster")].every(
        (img) =>
          img.naturalWidth > 0 &&
          getComputedStyle(img).opacity === "1" &&
          getComputedStyle(img).visibility === "visible",
      ),
    );
    await p.waitForTimeout(130);
    const state = await p.evaluate(() =>
      [...document.querySelectorAll(".wiki-name,.wiki-poster")].map((i) => [
        i.naturalWidth,
        decodeURIComponent(i.src.split("/").pop()),
        getComputedStyle(i).opacity,
      ]),
    );
    assert.equal(state[0][1], id + "-poster.png");
    assert.equal(state[1][1], id + "-name-pt.svg");
    assert(
      state.every((x) => x[0] > 0 && x[2] === "1"),
      JSON.stringify(state),
    );
  }
  // Hold one image back while sweeping through the grid. Neither the old
  // studio art nor a late response should take over the visible pair.
  await pick("abrams");
  await p.locator("[data-hero=abrams]").blur();
  let release;
  const delayed = new Promise((resolve) => {
    release = resolve;
  });
  await p.route(
    "**/wiki/dynamo-poster.png",
    async (route) => {
      await delayed;
      await route.fallback().catch(() => {});
    },
    { times: 1 },
  );
  const waiting = p.waitForRequest("**/wiki/dynamo-poster.png");
  await p.locator("[data-hero=dynamo]").hover();
  await waiting;
  await p.waitForTimeout(230);
  assert.equal(
    await p.locator(".wiki-poster").getAttribute("src"),
    "./wiki/abrams-poster.png",
  );
  assert.equal(
    await p.locator(".wiki-name").getAttribute("src"),
    "./wiki/abrams-name-pt.svg",
  );
  await p.locator("[data-hero=haze]").hover();
  await p.locator(".poster.haze .wiki-poster[data-ready]").waitFor();
  release();
  await p.waitForTimeout(100);
  assert.equal(
    await p.locator(".wiki-poster").getAttribute("src"),
    "./wiki/haze-poster.png",
  );
  assert.equal(
    await p.locator(".wiki-name").getAttribute("src"),
    "./wiki/haze-name-pt.svg",
  );
  await p.mouse.move(0, 0);
  console.log("Delayed image and superseded hover OK");
  for (const id of Object.keys(cast)) {
    await pick(id);
    await p.screenshot({ path: dir + "/select-" + id + ".jpg", quality: 85 });
  }
  console.log("All 44 game illustrations and 44 wordmarks available");
  await p.locator("[data-hero=abrams]").focus();
  await p.keyboard.press("ArrowDown");
  assert.equal(
    await p.evaluate(() => document.activeElement.dataset.hero),
    "drifter",
  );
  await p.locator("[data-hero=haze]").focus();
  await p.locator("[data-hero=kelvin]").focus();
  await pick("paradox");
  assert.equal(await p.locator(".wiki-poster").count(), 1);
  const motion = await p
    .locator(".poster")
    .evaluate(
      (el) =>
        el
          .getAnimations({ subtree: true })
          .filter((a) => a.effect.getTiming().iterations === Infinity).length,
    );
  assert(motion > 0);
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await p
      .locator(".poster")
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  );
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
    [1280, 960],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    const layout = await p.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      const pick = rect(".pick-area"),
        head = rect(".head"),
        button = rect(".decision"),
        footer = rect(".bottom"),
        name = rect(".caption");
      const search = document.querySelector("input[type=search]");
      return [
        head.y > 0,
        button.bottom <= footer.top + 1,
        pick.left >= 0,
        name.right <= innerWidth + 1,
        search.clientWidth >= 88,
        innerWidth >= document.documentElement.scrollWidth,
      ];
    });
    console.log(width, height, layout);
    assert(layout.every(Boolean));
  }
  for (const [id, width, height] of [
    ["abrams", 1440, 900],
    ["dynamo", 1440, 900],
    ["haze", 1440, 900],
    ["infernus", 1024, 768],
    ["haze", 390, 844],
    ["wraith", 320, 568],
    ["celeste", 844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await pick(id);
    await p.screenshot({ path: dir + "/stage-" + id + "-" + width + ".png" });
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  for (const [a, d] of [
    ["haze", "dynamo"],
    ["dynamo", "haze"],
    ["paradox", "haze"],
  ]) {
    await p.goto("http://127.0.0.1:4226/#/" + a + "/" + d + "/1/1");
    await p.locator(".actor.left." + a + " img.wiki-poster").waitFor();
    await p.locator(".actor.right." + d + " img.wiki-poster").waitFor();
    await p.evaluate(() =>
      Promise.all([...document.images].map((i) => i.decode())),
    );
    await p.screenshot({ path: dir + "/talk-" + a + "-" + d + ".png" });
    await p.locator("[aria-label=Reproduzir]").click();
    await p.waitForFunction(
      () => document.querySelector("audio[data-main]")?.currentTime > 0.04,
    );
    await p.locator("[aria-label=Pausar]").click();
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.deepEqual(old, []);
  await p.evaluate(async (ids) => {
    for (const ext of ["", "-es"])
      for (const id of ids) {
        const img = new Image();
        img.src = "./wiki/" + id + "-name" + ext + ".svg";
        await img.decode();
        if (!img.naturalWidth) throw Error(img.src);
      }
  }, Object.keys(cast));
  assert.equal(artwork.size, 220);
  console.log(
    "All local file checksums verified. Zero requests to other hosts or legacy portraits.",
  );
  console.log(
    "Keyboard columns, rapid changes, motion preferences and responsive sizes OK",
  );
} finally {
  await b.close();
  await server.close();
}
