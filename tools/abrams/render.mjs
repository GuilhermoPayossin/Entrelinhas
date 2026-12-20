import { createServer } from "vite";
import { chromium } from "playwright";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
const sharp = createRequire(import.meta.url)("sharp");
const port = 4231;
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
    if (m.type() === "error") console.error(m.text().slice(0, 240));
  });
  await page.route("**/studio.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Estúdio</title>",
    }),
  );
  await page.goto("http://127.0.0.1:" + port + "/studio.html");
  const shots = await page.evaluate(async () => {
    const studio = await import("/tools/abrams/still.js");
    window.render = await studio.prepare();
    return Object.keys(studio.frames);
  });
  const draft = process.argv.includes("--draft");
  const dest = path.resolve("../renders", draft ? "proofs" : "");
  await fs.mkdir(dest, { recursive: true });
  for (const shot of shots) {
    if (
      process.argv.slice(2).some((arg) => !arg.startsWith("--")) &&
      !process.argv.includes(shot)
    )
      continue;
    const png = await page.evaluate(
      ([key, scale]) => window.render(key, scale),
      [shot, draft ? 0.45 : 1.25],
    );
    const bytes = Buffer.from(png.split(",")[1], "base64");
    const name = "abrams-" + shot;
    await fs.writeFile(path.join(dest, name + ".png"), bytes);
    if (!draft) {
      const img = sharp(bytes);
      const { width } = await img.metadata();
      const info = await img
        .resize(Math.round(width / 1.25))
        .webp({
          quality: 94,
          alphaQuality: 100,
          effort: 6,
          smartSubsample: true,
        })
        .toFile("public/art/" + name + ".webp");
      console.log(name, info.width, info.height, info.size);
    } else console.log(name);
  }
} finally {
  await browser?.close();
  await server.close();
}
