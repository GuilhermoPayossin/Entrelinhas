import { createServer } from "vite";
import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const sharp = createRequire(new URL("../abrams/package.json", import.meta.url))(
  "sharp",
);
const args = process.argv.slice(2);
const hi = args.includes("--final");
const list = JSON.parse(fs.readFileSync("tools/roster/roster.json"));
const ids = args.filter((s) => !s.startsWith("--"));
const views = (
  args.find((s) => s.startsWith("--shots="))?.slice(8) ||
  "select,card,left,right"
).split(",");
const base = "../studio/cache/";
const dir = "../studio/" + (hi ? "out" : "proofs");
fs.mkdirSync(dir, { recursive: true });
const port = 4232;
const server = await createServer({
  configFile: false,
  publicDir: false,
  server: { host: "127.0.0.1", strictPort: true, port, hmr: false },
  optimizeDeps: { include: ["three", "three/addons/loaders/GLTFLoader.js"] },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader", "--mute-audio"],
  });
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 185));
  });
  await page.route("**/baked/*", (r) => {
    const f = path.basename(r.request().url());
    if (!/^([a-z]+\.bin|[0-9a-f]{16}\.jpg)$/.test(f)) return r.abort();
    return r.fulfill({ path: base + f });
  });
  await page.route("**/studio.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Estúdio</title>",
    }),
  );
  await page.goto("http://127.0.0.1:" + port + "/studio.html");
  await page.evaluate(async () => {
    window.stage = await import("/tools/roster/scene.js");
  });
  let writing = [];
  for (const hero of list) {
    const id = hero.id;
    if (id === "abrams" || (ids.length && !ids.includes(id))) continue;
    if (
      args.includes("--resume") &&
      views.every((v) => fs.existsSync(dir + "/" + id + "-" + v + ".webp"))
    )
      continue;
    const meta = JSON.parse(fs.readFileSync(base + id + ".json"));
    for (const m of Object.values(meta.materials))
      for (const [k, v] of Object.entries(m))
        if (typeof v === "string" && v.endsWith(".png"))
          m[k] =
            createHash("sha1").update(v).digest("hex").slice(0, 16) + ".jpg";
    await page.evaluate(
      async (args) => {
        window.current = await window.stage.load(...args);
      },
      [meta, hero, hi],
    );
    const angles = [];
    for (const key of views) {
      const [url, yaw] = await page.evaluate(
        (k) => window.current.shot(k),
        key,
      );
      angles.push(yaw);
      const png = Buffer.from(url.split(",")[1], "base64"),
        name = dir + "/" + id + "-" + key;
      if (hi) {
        if (writing.length >= 3) await writing.shift();
        writing.push(
          sharp(png)
            .resize({
              width: key === "select" ? 1792 : key === "card" ? 448 : 1440,
            })
            .webp({
              quality: 93,
              alphaQuality: 100,
              effort: 4,
              smartSubsample: true,
            })
            .toFile(name + ".webp"),
        );
      } else fs.writeFileSync(name + ".png", png);
    }
    await page.evaluate(async () => {
      await window.current.done();
      window.current = null;
    });
    console.log(id, angles.join(" "));
  }
  await Promise.all(writing);
} finally {
  await browser?.close();
  await server.close();
}
