import { createRequire } from "node:module";
import fs from "node:fs";
const sharp = createRequire(new URL("../abrams/package.json", import.meta.url))(
  "sharp",
);
const [mode, keys, siz, cols, ...ids] = process.argv.slice(2);
const list = JSON.parse(fs.readFileSync("tools/roster/roster.json")).filter(
  (c) => (ids.length ? ids.includes(c.id) : c.id !== "abrams"),
);
const views = keys.split(","),
  s = Number(siz),
  n = Number(cols),
  w = s * views.length;
const height = s + 23,
  rows = Math.ceil(list.length / n),
  buf = [];
for (const [i, c] of list.entries()) {
  const x = (i % n) * w,
    y = Math.floor(i / n) * height;
  const label =
    '<svg width="' +
    w +
    '" height="23" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="23" fill="#10201e"/><text x="6" y="16" font-family="Arial" fill="#ffe7b8" font-weight="bold" font-size="13">' +
    c.name.replace("&", "&amp;") +
    "</text></svg>";
  buf.push({ input: Buffer.from(label), left: x, top: y + s });
  for (const [j, k] of views.entries()) {
    const p =
      (c.id === "abrams"
        ? "public/art"
        : mode === "final"
          ? "../studio/out"
          : "../studio/proofs") +
      "/" +
      c.id +
      "-" +
      k +
      (mode === "final" || c.id === "abrams" ? ".webp" : ".png");
    if (!fs.existsSync(p)) continue;
    const img = await sharp(p)
      .resize({
        width: s - 2,
        height: s,
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();
    buf.push({ input: img, left: x + j * s, top: y });
  }
}
await sharp({
  create: {
    width: w * n,
    height: height * rows,
    channels: 3,
    background: "#506664",
  },
})
  .composite(buf)
  .jpeg({ quality: 90 })
  .toFile("../studio/" + mode + ".jpg");
