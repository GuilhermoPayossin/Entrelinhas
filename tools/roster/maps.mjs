import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
const sharp = createRequire(new URL("../abrams/package.json", import.meta.url))(
  "sharp",
);
sharp.cache({ memory: 64, files: 8, items: 8 });
sharp.concurrency(2);
const root = path.resolve(process.argv[2]);
const base = "../studio/cache/";
const files = fs
  .readdirSync(base)
  .filter(
    (f) =>
      f.endsWith(".json") &&
      (!process.argv[3] || process.argv.slice(3).includes(f.split(".")[0])),
  );
const maps = new Map();
for (const f of files) {
  const meta = JSON.parse(fs.readFileSync(base + f));
  for (const mat of Object.values(meta.materials)) {
    for (const k of ["map", "normalMap", "aoMap", "alphaMap", "emissiveMap"]) {
      if (!mat[k]) continue;
      const src = path.resolve(root, mat[k]);
      if (!src.startsWith(root + path.sep)) throw new Error(src);
      const hash = createHash("sha1").update(mat[k]).digest("hex").slice(0, 16);
      const dest = base + hash + ".jpg";
      maps.set(dest, { src, k });
    }
  }
}
const q = [...maps];
console.log(q.length, "maps");
let done = 0;
async function worker() {
  while (q.length) {
    const [dst, { src, k }] = q.shift();
    if (
      fs.existsSync(dst) &&
      fs.statSync(dst).mtimeMs > fs.statSync(src).mtimeMs
    )
      continue;
    const edge = k === "map" ? 1536 : k === "normalMap" ? 1024 : 768;
    const img = sharp(src).resize({
      width: edge,
      height: edge,
      fit: "inside",
      withoutEnlargement: true,
    });
    await img
      .removeAlpha()
      .jpeg({ quality: k === "map" ? 94 : 88, chromaSubsampling: "4:4:4" })
      .toFile(dst);
    if (++done % 100 === 0) console.log(done);
  }
}
await Promise.all(Array.from({ length: 3 }, worker));
console.log(done, "updated");
