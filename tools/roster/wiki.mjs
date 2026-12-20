// One-time import of the same public still images used by the selection page.
// The build and the local viewer never call this tool.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const sharp = createRequire(new URL("../abrams/package.json", import.meta.url))(
  "sharp",
);
const cast = JSON.parse(await readFile("src/cast.json", "utf8"));
const root = "public/wiki";
await mkdir(root, { recursive: true });
const jobs = Object.entries(cast).flatMap(([id, { name }]) =>
  Object.entries({
    card: "_card.png",
    name: "_name.svg",
    poster: "_Render.png",
  }).map(([kind, suffix]) => ({
    kind,
    file: id + "-" + kind + "." + suffix.split(".").pop(),
    url:
      "https://cdn.deadlock.wiki/" +
      encodeURIComponent(name.replaceAll(" ", "_") + suffix),
  })),
);
async function validate(bytes, kind) {
  if (kind === "name") {
    const xml = bytes.toString("utf8");
    if (
      !/<svg\b/i.test(xml) ||
      /<(?:script|iframe|foreignObject|embed|object)\b|\son\w+\s*=|\bhref\s*=\s*["'](?!#)|@import|url\(\s*["']?(?:https?:|\/\/)/i.test(
        xml,
      )
    )
      throw Error("Invalid SVG or non-local dependency");
  } else if (bytes.toString("hex", 0, 8) !== "89504e470d0a1a0a")
    throw Error("Invalid PNG");
  const { width, height, format } = await sharp(bytes).metadata();
  if (
    !width ||
    !height ||
    (kind === "card" && (width < 240 || height < 320)) ||
    (kind === "poster" && height < 1000)
  )
    throw Error("Invalid dimensions: " + width + "x" + height);
  return {
    width,
    height,
    format,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}
const failures = [];
let next = 0,
  done = 0;
async function worker() {
  while (next < jobs.length) {
    const job = jobs[next++];
    const target = root + "/" + job.file;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        let bytes = await readFile(target).catch((e) => {
          if (e.code !== "ENOENT") throw e;
        });
        const local = !!bytes;
        if (!local) {
          const r = await fetch(job.url, {
            signal: AbortSignal.timeout(45000),
            redirect: "error",
            headers: {
              "User-Agent": "Entrelinhas/1.0 (personal offline fan archive)",
            },
          });
          if (!r.ok) throw Error("HTTP " + r.status);
          bytes = Buffer.from(await r.arrayBuffer());
        }
        Object.assign(job, await validate(bytes, job.kind));
        if (!local) await writeFile(target, bytes, { flag: "wx" });
        done++;
        if (done % 22 === 0) console.log(done + "/" + jobs.length);
        break;
      } catch (e) {
        if (attempt === 2) {
          failures.push([job.file, e.message]);
          break;
        }
        await new Promise((resolve) =>
          setTimeout(resolve, 1250 * (attempt + 1)),
        );
      }
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
if (failures.length) {
  console.error(failures);
  process.exitCode = 1;
} else {
  await writeFile(
    "licenses/wiki-assets.json",
    JSON.stringify(
      { source: "Deadlock Wiki", credit: "Deadlock / Valve", images: jobs },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "Verified",
    done,
    "images,",
    jobs.reduce((s, j) => s + j.bytes, 0),
    "bytes",
  );
}
