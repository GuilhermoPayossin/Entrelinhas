import { chromium } from "playwright";
import { preview } from "vite";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import validator from "gltf-validator";
const model = readFileSync("tools/abrams/abrams.glb");
const report = await validator.validateBytes(model);
assert.equal(report.issues.numErrors, 0);
assert.equal(report.issues.numWarnings, 0);

const host = await preview({ preview: { port: 4217 } });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--disable-webgl"],
});
const base = "http://127.0.0.1:4217/";
const errors = [];
const requested = [];
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(4800);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => requested.push(r.url()));
  // Simulate missing local files to exercise the emergency studio copies.
  await p.route("**/wiki/abrams-*", (r) => r.abort("internetdisconnected"));
  await p.goto(base);
  await p.locator(".poster.abrams img.visible").evaluate((el) => el.decode());
  assert.equal(
    await p.locator(".poster img.visible").getAttribute("src"),
    "./art/abrams-select.webp",
  );
  assert.equal(await p.locator("canvas").count(), 0);
  const fallback = p.locator(".face.abrams img:first-child");
  await fallback.evaluate((el) => el.decode());
  assert.equal(
    await fallback.evaluate((el) => getComputedStyle(el).opacity),
    "1",
  );
  assert.equal(await fallback.getAttribute("src"), "./art/abrams-card.webp");
  assert(
    !existsSync("dist/art/abrams.webp") && !existsSync("dist/art/abrams.glb"),
  );
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const sample = async (ms) =>
    p.evaluate(async (duration) => {
      const actor = document.querySelector(".actor.current"),
        other = document.querySelector(".actor:not(.current)");
      const a = actor.querySelector("img"),
        b = other.querySelector("img");
      const start = performance.now(),
        points = [],
        peers = [];
      while (
        performance.now() - start < duration &&
        actor.classList.contains("current")
      ) {
        points.push(a.getBoundingClientRect().top);
        peers.push(b.getBoundingClientRect().top);
        await new Promise(requestAnimationFrame);
      }
      const delta = (arr) => Math.max(...arr) - Math.min(...arr);
      return {
        name: actor.className,
        delta: delta(points),
        other: delta(peers),
        frames: points.length,
      };
    }, ms);
  async function moving(ms) {
    await p.waitForFunction(
      () =>
        +document
          .querySelector(".actor.current")
          .style.getPropertyValue("--voice") > 0.07,
    );
    const m = await sample(ms);
    console.log(m);
    assert(m.delta > 0.15 && m.delta <= 12 && m.frames >= 3);
    assert.equal(m.other, 0);
  }
  const stationary = async () => {
    assert.equal(await p.locator(".actor[style*='--voice']").count(), 0);
    assert.equal((await sample(160)).delta, 0);
  };
  await p.unroute("**/wiki/abrams-*");
  const checkSide = async (side) => {
    const pic = p.locator(".actor." + side + ".abrams img");
    assert.equal(await pic.getAttribute("src"), "./wiki/abrams-poster.png");
    await pic.evaluate((el) => el.decode());
    assert.equal(
      await pic.evaluate((el) => getComputedStyle(el).transform),
      "none",
    );
  };
  await p.goto(base + "#/abrams/geist/2/1");
  await checkSide("left");
  await stationary();
  await btn("Reproduzir").click();
  await moving(410);
  await btn("Pausar").click();
  await stationary();
  await btn("Próxima fala").click();
  await btn("Reproduzir").click();
  await moving(390);
  await btn("Configurações").click();
  await btn("Silenciar").click();
  await btn("Fechar").click();
  await stationary();
  await btn("Configurações").click();
  await btn("Ativar som").click();
  await btn("Fechar").click();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(base + "#/geist/abrams/2/1");
  await checkSide("right");
  assert.equal(await p.locator(".speed").count(), 0);
  assert.equal(
    await p.locator("audio[data-main]").evaluate((el) => el.playbackRate),
    1,
  );
  await btn("Reproduzir").click();
  await moving(380);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.waitForFunction(
    () => !document.querySelector(".actor[style*='--voice']"),
  );
  await stationary();
  await p.goto(base + "#/wraith/geist/1/1");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await btn("Reproduzir").click();
  await moving(420);
  assert(
    !requested.some(
      (url) => url.endsWith(".glb") || url.endsWith("/abrams.webp"),
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Renders, fallback, both sides, audio response, pause, mute, speed and reduced motion OK with WebGL disabled.",
  );
} finally {
  await browser.close();
  await host.close();
}
