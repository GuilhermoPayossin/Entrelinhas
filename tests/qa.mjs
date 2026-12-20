import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { library, reel } from "../local/library.mjs";
const local = library();
const all = reel.flatMap((id) => local.data[id] ?? []);
assert.equal(
  all.length,
  39,
  "The 9-scene pilot needs a supported local installation",
);
assert.equal(local.tracks.size, Object.values(local.data).flat().length);
assert.ok(
  reel.every((scene) =>
    local.data[scene]?.every((l) => l.en && l.pt && l.audio),
  ),
);
const server = await preview({ preview: { port: 4197 } });
const url = "http://127.0.0.1:4197/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-write"],
  });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const hero = (id) => page.locator("[data-hero=" + id + "]");
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const play = page.locator("audio[data-main]");
  const time = () => play.evaluate((el) => el.currentTime);
  const playing = () =>
    page.waitForFunction(() => {
      const el = document.querySelector("audio[data-main]");
      return el && !el.paused && el.currentTime > 0.02;
    });
  const quiet = () =>
    page.waitForFunction(() =>
      Array.from(document.querySelectorAll("audio")).every((a) => a.paused),
    );
  await page.goto(url);
  assert.equal(await page.locator(".confirm").isDisabled(), true);
  assert.equal(await page.locator(".cards [data-hero]").count(), 44);
  // Exercise Chrome's real audio decoder for each media range. No audio is persisted.
  const durations = await page.evaluate(
    async (urls) => {
      const ctx = new AudioContext();
      const durations = [];
      for (const path of urls) {
        const res = await fetch(path);
        const audio = await ctx.decodeAudioData(await res.arrayBuffer());
        durations.push([
          audio.duration,
          audio.getChannelData(0).some((v) => Math.abs(v) > 0.005),
        ]);
      }
      await ctx.close();
      return durations;
    },
    all.map((l) => l.audio),
  );
  assert.ok(durations.every(([d, s]) => d > 0 && s));
  console.log(
    "Decoded " +
      durations.length +
      " voices, " +
      durations.reduce((n, d) => n + d[0], 0).toFixed(2) +
      " s. Spanish captions " +
      all.filter((l) => l.es).length,
  );
  assert.equal(
    (
      await page.request.get(url + "__player/catalog", {
        headers: { origin: "https://invalid.example" },
      })
    ).status(),
    403,
  );
  assert.equal((await page.request.get(url + "__player/other")).status(), 404);
  await hero("abrams").click();
  await hero("geist").click();
  await page.locator(".confirm").click();
  await playing();
  await page.keyboard.press("Escape");
  await quiet();
  assert.equal(
    await page.evaluate(() => document.activeElement.dataset.hero),
    "geist",
  );
  await page.locator(".confirm").click();
  await playing();
  assert.equal(
    await page
      .locator(".credit strong")
      .innerText()
      .then((x) => x.toLowerCase()),
    "lady geist",
  );
  await btn("Pausar").click();
  await quiet();
  const t = await time();
  await page.locator(".lang").click();
  await page.getByText("English", { exact: true }).click();
  assert.match(await page.locator(".pane p").innerText(), /alongside a brute/);
  assert.ok(Math.abs((await time()) - t) < 0.025);
  await btn("Play").click();
  await playing();
  await btn("Conversations").click();
  await page.getByText("A compliment for a compliment").click();
  await playing();
  assert.match(await page.locator(".pane p").innerText(), /Nice arm/);
  await page.waitForFunction(() => location.hash.endsWith("2/2"));
  assert.match(await page.locator(".pane p").innerText(), /malevolent spirit/);
  await btn("Pause").click();
  await btn("Favorite conversation").click();
  await btn("Copy link").click();
  const copied = page.url();
  assert.ok(copied.endsWith("#/abrams/geist/2/2"));
  await btn("Read conversation").click();
  assert.equal(await page.locator(".transcript").count(), 3);
  await page.locator(".transcript").last().click();
  await quiet();
  await btn("Play").click();
  await page.locator(".countdown").waitFor();
  await btn("Next conversation").click();
  await playing();
  await page.locator(".duo h1 button").last().click();
  await quiet();
  await hero("wraith").click();
  await page.locator(".confirm").click();
  await playing();
  await page.locator(".lang").click();
  await page.getByText("Español latinoamericano").click();
  assert.equal(await page.locator(".credit small").count(), 0);
  assert.equal(await page.locator(".pane p").getAttribute("lang"), "es-419");
  await page.locator(".lang").click();
  await page.getByText("Português brasileiro").click();
  await page.locator(".return").click();
  await page.getByText("Favoritos", { exact: true }).click();
  await page.locator(".transcript").click();
  await playing();
  await page.goto(copied.replace("abrams/geist", "geist/abrams"));
  await page.waitForFunction(() => location.hash.endsWith("2/2"));
  await quiet();
  assert.equal(
    await page
      .locator(".actor.current")
      .getAttribute("class")
      .then((s) => s.includes("left geist")),
    true,
  );
  await page.reload();
  await page.locator(".credit").waitFor();
  await quiet();
  assert.equal(
    await page
      .locator(".credit strong")
      .innerText()
      .then((x) => x.toLowerCase()),
    "lady geist",
  );
  await page.keyboard.press("Space");
  await playing();
  await page.keyboard.press("Space");
  await quiet();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await hero("abrams").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await playing();
  await page.keyboard.press("Escape");
  await btn("Sortear dupla").click();
  await page.locator(".confirm").click();
  await playing();
  console.log(
    "Desktop interactions, language, history, favorites, keyboard, timing OK",
  );
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  for (const pair of ["abrams/geist", "abrams/wraith", "geist/wraith"]) {
    for (let scene = 1; scene <= 3; scene++) {
      await page.goto(url + "#/" + pair + "/" + scene + "/1");
      await page.waitForFunction(
        () =>
          document
            .querySelector(".timeline button[aria-current=true]")
            ?.getAttribute("aria-label") === "Fala 1",
      );
      const n = await page.locator(".track button").count();
      await page.locator(".track button").last().click();
      await page.waitForFunction(
        (i) =>
          document
            .querySelector(".timeline button[aria-current=true]")
            ?.getAttribute("aria-label") ===
          "Fala " + i,
        n,
      );
      await btn("Reproduzir").click();
      await playing();
      await btn("Reiniciar conversa").click();
      await playing();
      assert.equal(
        await page.evaluate(
          () =>
            [...document.querySelectorAll("audio")].filter((a) => !a.paused)
              .length,
        ),
        1,
      );
      await btn("Pausar").click();
    }
  }
  console.log("9 conversations traversed");
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  phone.on("pageerror", (e) => errors.push(e.message));
  phone.setDefaultTimeout(5000);
  await phone.goto(url);
  await phone.locator("[data-hero=wraith]").tap();
  await phone.locator("[data-hero=abrams]").tap();
  await phone.locator(".confirm").tap();
  await phone.waitForFunction(
    () => document.querySelector("audio[data-main]")?.currentTime > 0,
  );
  await phone.locator(".track button").nth(4).tap();
  await phone.locator(".tool[aria-label=Pausar]").tap();
  await phone.getByRole("button", { name: "Configurações", exact: true }).tap();
  await phone.getByRole("button", { name: "Silenciar" }).tap();
  await phone.getByRole("button", { name: "Fechar" }).tap();
  assert.equal(
    await phone.locator("audio[data-main]").evaluate((el) => el.volume),
    0,
  );
  await phone.locator(".return").tap();
  await phone.route("**/__player/catalog", (route) =>
    route.fulfill({ json: {} }),
  );
  await phone.reload();
  await phone.locator(".mystery").tap();
  await phone.locator(".confirm").tap();
  await phone.locator(".issue").waitFor();
  assert.match(
    await phone.locator(".issue").getAttribute("href"),
    /^https:\/\/deadlock.vlviewer.com\/conversations\//,
  );
  console.log("Touch, reduced motion, volume, standalone source fallback OK");
  assert.deepEqual(errors, []);
} finally {
  console.log("Browser errors", errors);
  await browser.close();
  await server.close();
}
