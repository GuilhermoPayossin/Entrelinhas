import { chromium } from "playwright";
import assert from "node:assert/strict";
import { reel } from "../local/library.mjs";
import { preview } from "vite";
import { applyPortugueseReview } from "../src/translations.ts";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--enable-unsafe-swiftshader"],
});
const host = await preview({ preview: { port: 4209 } });
try {
  const base = "http://127.0.0.1:4209/";
  const page = await browser.newPage();
  await page.addInitScript(() =>
    localStorage.setItem(
      "entrelinhas-player",
      JSON.stringify({ autoScenes: false }),
    ),
  );
  await page.goto(base);
  const bank = applyPortugueseReview(
    await page.evaluate(
      async () => await (await fetch("/__player/catalog")).json(),
    ),
  );
  const results = [];
  const paths = ["abrams/geist", "abrams/wraith", "geist/wraith"];
  for (const id of reel) {
    const lines = bank[id];
    const actors = new Set(lines.map((l) => l.who));
    const pair = paths.find((p) => p.split("/").every((h) => actors.has(h)));
    await page.goto(base + "#/" + pair + "/" + Number(id.at(-1)) + "/1");
    await page.waitForFunction(
      (url) =>
        document.querySelector("audio[data-main]")?.getAttribute("src") === url,
      lines[0].audio,
    );
    await page.evaluate(() => {
      window.events = [];
      document
        .querySelector("audio[data-main]")
        .addEventListener("playing", (e) =>
          window.events.push({
            url: e.target.getAttribute("src"),
            text: document.querySelector(".pane p").textContent,
            hero: document.querySelector(".actor.current").className,
            lag: e.target.currentTime,
          }),
        );
    });
    await page.getByRole("button", { name: "Reproduzir", exact: true }).click();
    await page
      .getByRole("button", { name: "Repetir conversa" })
      .waitFor({ timeout: 65000 });
    const events = await page.evaluate(() => window.events);
    assert.equal(events.length, lines.length);
    for (let i = 0; i < lines.length; i++) {
      assert.equal(events[i].url, lines[i].audio);
      assert.equal(events[i].text, lines[i].pt);
      assert.ok(events[i].hero.includes(lines[i].who));
    }
    results.push(...events);
    console.log(id, events.length, "OK");
  }
  assert.equal(results.length, 39);
  console.log(
    "Played through all 39 turns at 1x. Maximum audio position when the playing event fired",
    Math.max(...results.map((e) => e.lag)).toFixed(3),
  );
} finally {
  await browser.close();
  await host.close();
}
