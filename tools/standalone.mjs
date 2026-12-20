import { applySpanishReview } from "../src/spanish.ts";
import { applyPortugueseReview } from "../src/translations.ts";
import { library } from "../local/library.mjs";
import { createRequire } from "node:module";
import {
  readFileSync,
  writeFileSync,
  renameSync,
  closeSync,
  openSync,
  readSync,
  existsSync,
  statSync,
  mkdirSync,
  copyFileSync,
  readdirSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { availableParallelism } from "node:os";
const sharp = createRequire(new URL("./abrams/package.json", import.meta.url))(
  "sharp",
);
const base = fileURLToPath(new URL("../", import.meta.url)),
  dist = join(base, "dist"),
  out = join(base, "web");
import { ffmpeg } from "./ffmpeg.mjs";
const { tracks, data: raw } = library();
const data = applySpanishReview(applyPortugueseReview(raw));
if (!tracks.size) throw Error("No game audio found for export");
const cache = join(base, "node_modules/.cache/entrelinhas-mp3-80");
const dir = (p) => {
  mkdirSync(p, { recursive: true });
  return p;
};
dir(cache);
dir(out);
dir(join(out, "wiki"));
dir(join(out, "assets"));
dir(join(out, "audio"));
const copy = (f) => copyFileSync(join(dist, f), join(out, f));
const fds = new Map();
function encode(input, path) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      ffmpeg,
      [
        "-v",
        "error",
        "-nostdin",
        "-f",
        "mp3",
        "-i",
        "pipe:0",
        "-ac",
        "1",
        "-ar",
        "44100",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "80k",
        "-map_metadata",
        "-1",
        "-y",
        path,
      ],
      { windowsHide: true, stdio: ["pipe", "ignore", "pipe"] },
    );
    let log = "";
    proc.stderr.on("data", (d) => (log += d));
    proc.on("error", reject);
    proc.stdin.on("error", reject);
    proc.on("close", (code) =>
      code === 0 ? resolve() : reject(Error(log || "ffmpeg " + code)),
    );
    proc.stdin.end(input);
  });
}
let done = 0;
async function pack({ line, scene, turn }) {
  const { start, end, file } = tracks.get(line.audio);
  if (!fds.has(file)) fds.set(file, openSync(file, "r"));
  const src = Buffer.allocUnsafe(end - start + 1);
  if (readSync(fds.get(file), src, 0, src.length, start) !== src.length)
    throw Error(scene);
  const hash = createHash("sha256").update(src).digest("hex").slice(0, 24);
  const name = hash + ".mp3",
    dest = join(cache, name);
  if (!existsSync(dest) || statSync(dest).size < 400) {
    const scratch = join(cache, scene + "-" + turn + ".mp3");
    await encode(src, scratch);
    renameSync(scratch, dest);
  }
  line.audio = "./audio/" + name;
  copyFileSync(dest, join(out, "audio", name));
  if (++done % 1000 === 0) console.log(done, "lines");
}
const jobs = Object.entries(data).flatMap(([scene, lines]) =>
  lines.map((line, turn) => ({ line, scene, turn })),
);
try {
  await Promise.all(
    Array.from(
      { length: Math.min(6, Math.max(1, availableParallelism() - 2)) },
      async () => {
        while (jobs.length) await pack(jobs.pop());
      },
    ),
  );
} finally {
  for (const fd of fds.values()) closeSync(fd);
}
writeFileSync(join(out, "catalog.json"), JSON.stringify(data));
for (const f of readdirSync(join(dist, "wiki"))) {
  if (!f.endsWith(".png")) {
    copy("wiki/" + f);
    continue;
  }
  const src = join(dist, "wiki", f);
  const dest = join(out, "wiki", f.replace(/\.png$/, ".webp"));
  if (!existsSync(dest) || statSync(dest).mtimeMs < statSync(src).mtimeMs)
    await sharp(src)
      .webp({ quality: 90, alphaQuality: 93, effort: 4 })
      .toFile(dest);
}
// Only prune old hashed files produced by this exporter.
const currentAssets = new Set(
  readdirSync(join(dist, "assets")).filter((f) => !/^spanish-.*\.js$/.test(f)),
);
const currentAudio = new Set(
  Object.values(data)
    .flat()
    .map((l) => l.audio.slice(8)),
);
for (const [folder, pattern, current] of [
  ["assets", /^(index|spanish)-[\w-]+\.(css|js)$/, currentAssets],
  ["audio", /^[0-9a-f]{24}\.mp3$/, currentAudio],
]) {
  for (const file of readdirSync(join(out, folder))) {
    if (pattern.test(file) && !current.has(file))
      unlinkSync(join(out, folder, file));
  }
}
for (const f of currentAssets) copy("assets/" + f);
for (const f of ["noise.svg", "sigil.svg"]) copy(f);
const licenses = join(base, "licenses");
const credits = {
  project: "Entrelinhas — Guilhermo Payossin",
  rights:
    "Independent fan project. Deadlock, original dialogue, game art and recordings belong to Valve. No official affiliation.",
  illustrations: JSON.parse(
    readFileSync(join(licenses, "wiki-assets.json"), "utf8"),
  ),
  subtitles:
    "Portuguese revisions and supplementary Spanish subtitles by Entrelinhas. Additional Spanish translations assisted by Argos Translate.",
  licenses: Object.fromEntries(
    readdirSync(licenses)
      .filter((file) => file.endsWith(".txt"))
      .map((file) => [
        file.slice(0, -4),
        readFileSync(join(licenses, file), "utf8"),
      ]),
  ),
};
writeFileSync(
  join(out, "assets/credits.json"),
  JSON.stringify(credits, null, 2),
);
const html = readFileSync(join(dist, "index.html"), "utf8").replace(
  "<html lang=",
  '<html data-archive="web" lang=',
);
writeFileSync(join(out, "index.html"), html);
writeFileSync(
  join(out, "staticwebapp.config.json"),
  JSON.stringify(
    {
      routes: [
        {
          route: "/audio/*",
          allowedRoles: ["entrelinhas_owner"],
          headers: { "Cache-Control": "private, max-age=3600" },
        },
        {
          route: "/*",
          allowedRoles: ["entrelinhas_owner"],
          headers: { "Cache-Control": "private, no-cache" },
        },
      ],
      responseOverrides: {
        401: {
          redirect: "/.auth/login/github?post_login_redirect_uri=.referrer",
          statusCode: 302,
        },
      },
      mimeTypes: { ".mp3": "audio/mpeg", ".webp": "image/webp" },
    },
    null,
    2,
  ),
);
const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter(
  (f) => f.isFile(),
);
const bytes = files.reduce(
  (s, f) => s + statSync(join(f.parentPath, f.name)).size,
  0,
);
console.log({ lines: done, files: files.length, bytes });
if (bytes >= 250000000 || files.length > 15000)
  throw Error("Azure Free capacity");
