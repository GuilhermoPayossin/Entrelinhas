import { chromium } from "playwright";
import { preview } from "vite";
import { staticSite } from "../local/web.mjs";
const web = process.argv.includes("--web");
import assert from "node:assert/strict";
const server = web
  ? staticSite().listen(4228, "127.0.0.1")
  : await preview({ preview: { port: 4228 } });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (m.type() === "log") console.log(m.text());
  });
  await page.goto("http://127.0.0.1:4228/");
  const report = await page.evaluate(async (standalone) => {
    const ctx = new AudioContext();
    const data = await (
      await fetch(standalone ? "/catalog.json" : "/__player/catalog")
    ).json();
    const queue = Object.values(data).flat(),
      total = queue.length;
    let seconds = 0,
      read = 0;
    const failed = [],
      empty = [];
    async function decode() {
      while (queue.length) {
        const { audio } = queue.pop();
        try {
          const response = await fetch(audio);
          if (!response.ok) throw new Error(String(response.status));
          const buffer = await ctx.decodeAudioData(
            await response.arrayBuffer(),
          );
          seconds += buffer.duration;
          if (!buffer.getChannelData(0).some((n) => Math.abs(n) > 0.003))
            empty.push(audio);
        } catch (e) {
          failed.push([audio, String(e)]);
        }
        if (++read % 1000 === 0) console.log(read + " / " + total);
      }
    }
    await Promise.all(Array.from({ length: 5 }, decode));
    await ctx.close();
    return { total, seconds, failed, empty };
  }, web);
  console.log(JSON.stringify(report).slice(0, 650));
  assert(report.total > 0 && !report.failed.length && !report.empty.length);
} finally {
  await browser.close();
  await server.close();
}
