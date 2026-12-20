import { chromium } from "playwright";
import { preview } from "vite";
import fs from "node:fs";
import path from "node:path";
const site = await preview({ preview: { port: 4198 } });
const base = "http://127.0.0.1:4198/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
const shots = path.resolve(".qa/screenshots");
fs.mkdirSync(shots, { recursive: true });
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e));
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  for (const item of process.argv.slice(2)) {
    const [dim, view, kind] = item.split("-");
    const [width, height] = dim.split("x").map(Number);
    await page.setViewportSize({ width, height });
    await page.goto(
      base +
        (view === "left"
          ? "#/abrams/geist/2/1"
          : view === "right"
            ? "#/geist/abrams/2/1"
            : view === "play"
              ? "#/abrams/geist/2/2"
              : view === "long"
                ? "#/wraith/abrams/1/5"
                : ""),
    );
    await page.waitForSelector(
      ["play", "long", "left", "right"].includes(view) ? ".bubble" : ".cards",
    );
    if (kind === "picked") {
      await page.click("[data-hero=abrams]");
      await page.click("[data-hero=geist]");
    }
    if (view === "wraith" || view === "abrams")
      await page.hover("[data-hero=" + view + "]");
    await page.mouse.move(1, 1);
    if (view === "wraith" || view === "abrams")
      await page
        .locator(".poster." + view + " .wiki-poster[data-ready]")
        .waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter(
            (animation) =>
              animation.effect?.getTiming().iterations !== Infinity,
          )
          .map((animation) => animation.finished.catch(() => {})),
      ),
    );
    const card = await page.evaluate(async () => {
      await Promise.all(
        [...document.images].map((img) => img.decode().catch(() => {})),
      );
      const card = document.querySelector(".wiki-card");
      return (
        card && [card.naturalWidth, card.naturalHeight, card.dataset.ready]
      );
    });
    console.log("Abrams card", card);
    await page.screenshot({
      path: path.join(shots, item + ".png"),
      fullPage: true,
    });
    console.log(
      item,
      await page.evaluate(() => [
        document.body.scrollHeight,
        document.querySelector(".head h1")?.scrollWidth,
        document.querySelector(".head h1")?.offsetWidth,
      ]),
    );
  }
} finally {
  await browser.close();
  await site.close();
}
