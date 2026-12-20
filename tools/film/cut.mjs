// Run from the project root after the browser takes. Nothing goes to the network.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { once } from "node:events";
const sharp = createRequire(new URL("../abrams/package.json", import.meta.url))(
  "sharp",
);
import { locate } from "../../local/library.mjs";
import fs from "node:fs";
import path from "node:path";
const root = locate(),
  indexBuffer = fs.readFileSync(path.join(root, "pak01_dir.vpk"));
let p = 28;
function word() {
  let start = p;
  p = indexBuffer.indexOf(0, start) + 1;
  if (!p) throw Error("VPK");
  return indexBuffer.toString("utf8", start, p - 1);
}
function menu() {
  for (let ext; (ext = word());)
    for (let folder; (folder = word());)
      for (let name; (name = word());) {
        const pre = indexBuffer.readUInt16LE(p + 4),
          bank = indexBuffer.readUInt16LE(p + 6),
          offset = indexBuffer.readUInt32LE(p + 8),
          len = indexBuffer.readUInt32LE(p + 12);
        p += 18 + pre;
        if (
          ext !== "vsnd_c" ||
          folder !== "sounds/music" ||
          name !== "music_menu_lp"
        )
          continue;
        const buf = Buffer.alloc(len),
          fd = fs.openSync(
            path.join(root, "pak01_" + String(bank).padStart(3, "0") + ".vpk"),
            "r",
          );
        fs.readSync(fd, buf, 0, len, offset);
        fs.closeSync(fd);
        return buf.subarray(buf.readUInt32LE(0));
      }
  throw Error("No music");
}
const song = menu();
import { ffmpeg as ff } from "../ffmpeg.mjs";
const dir = path.resolve(process.env.TAKES || "../studio/takes");
const output = path.resolve(process.env.MOVIE || "../Entrelinhas.mp4");
const fps = 60,
  duration = 31;
const edit = [
  ["start", 444],
  ["menus", 423],
  ["mobile", 300],
  ["joke", 484],
  ["end", 209],
];
const clips = [],
  images = [];
const ease = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
for (const [name, count] of edit) {
  const folder = path.join(dir, name);
  const { frames, cues, start } = JSON.parse(
    fs.readFileSync(path.join(folder, "frames.json"), "utf8"),
  );
  const base = (images.length * 1000) / fps;
  if (name === "start" || name === "joke") {
    const selected = cues.filter((c) => c.t < start + (count * 1000) / fps);
    if (selected.length !== (name === "start" ? 2 : 4))
      throw Error("Unexpected audio cue count " + name);
    for (const { t, src } of selected) {
      if (!/^\.\/audio\/[0-9a-f]{24}\.mp3$/.test(src))
        throw Error("Invalid audio");
      clips.push({
        file: path.join("web", src),
        at: Math.round(base + t - start),
      });
    }
  }
  let f = 0;
  for (let i = 0; i < count; i++) {
    const ms = (i * 1000) / fps;
    while (f < frames.length - 1 && frames[f + 1].time <= start + ms) f++;
    const push = (t0, t1, t2, t3) =>
      ease((ms - t0) / (t1 - t0)) * (1 - ease((ms - t2) / (t3 - t2)));
    let zoom = 1;
    if (name === "menus")
      zoom +=
        0.59 * push(1020, 1460, 3070, 3460) +
        0.37 * push(4580, 4970, 6330, 6660);
    images.push([path.join(folder, frames[f].file), zoom]);
  }
}
if (images.length !== fps * duration) throw Error("Check EDL");
const videoArgs = [
  "-hide_banner",
  "-loglevel",
  "warning",
  "-y",
  "-f",
  "image2pipe",
  "-framerate",
  String(fps),
  "-vcodec",
  "mjpeg",
  "-i",
  "pipe:0",
];
const audioPath = path.join(dir, "mix.wav");
const args = ["-y", "-loglevel", "error", "-f", "mp3", "-i", "pipe:0"];
for (const c of clips) args.push("-i", c.file);
// Let the music open up during the interface tour, then tuck it under the dialogue.
const ramp = (a, b) => "clip((t-" + a + ")/" + (b - a).toFixed(3) + ",0,1)";
const gain =
  "0.105+0.36*" +
  ramp(2.06, 2.72) +
  "-0.12*" +
  ramp(14.2, 17.5) +
  "-0.26*" +
  ramp(18.64, 19.54) +
  "+0.32*" +
  ramp(26.97, 27.98);
const filters = [
  "[0:a]atrim=start=21.95:duration=31,asetpts=PTS-STARTPTS,aresample=48000,volume='" +
    gain +
    "':eval=frame,afade=in:st=0:d=0.34,afade=out:st=29.42:d=1.58[m]",
];
const gains = [0.93, 0.91, 0.76, 0.89, 0.73, 0.9];
clips.forEach(({ at }, i) =>
  filters.push(
    "[" +
      (1 + i) +
      ":a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=" +
      gains[i] +
      ",adelay=" +
      at +
      "|" +
      at +
      ",apad[d" +
      i +
      "]",
  ),
);
filters.push(
  "[m]" +
    clips.map((c, i) => "[d" + i + "]").join("") +
    "amix=inputs=7:duration=first,volume=7,alimiter=limit=0.72:attack=4:release=60:level=0[master]",
);
args.push(
  "-filter_complex",
  filters.join(";"),
  "-map",
  "[master]",
  "-t",
  "31",
  "-c:a",
  "pcm_s24le",
  audioPath,
);
const mix = spawn(ff, args, {
  windowsHide: true,
  stdio: ["pipe", "ignore", "inherit"],
});
const mixed = once(mix, "close");
mix.stdin.on("error", () => {});
mix.stdin.end(song);
if ((await mixed)[0]) throw Error("Sound mix failed");
videoArgs.push(
  "-i",
  audioPath,
  "-map",
  "0:v",
  "-map",
  "1:a",
  "-vf",
  "scale=1920:1080:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1,fade=t=out:st=30.68:d=0.32",
  "-colorspace",
  "bt709",
  "-color_primaries",
  "bt709",
  "-color_trc",
  "bt709",
  "-c:v",
  "libx264",
  "-threads",
  "8",
  "-preset",
  "veryfast",
  "-crf",
  "16",
  "-maxrate",
  "18M",
  "-bufsize",
  "32M",
  "-g",
  "120",
  "-c:a",
  "aac",
  "-ar",
  "48000",
  "-b:a",
  "224k",
  "-movflags",
  "+faststart",
  "-t",
  String(duration),
  "-metadata",
  "title=Entrelinhas | Conversas de Deadlock",
  "-metadata",
  "artist=Guilhermo Payossin",
  output,
);
const proc = spawn(ff, videoArgs, {
  windowsHide: true,
  stdio: ["pipe", "ignore", "pipe"],
});
let log = "";
proc.stderr.on("data", (b) => (log = (log + b).slice(-1400)));
const exit = once(proc, "close");

proc.stdin.on("error", () => {});
let previous = "",
  bytes;
console.log(
  "Voice onsets (ms)",
  clips.map((c) => c.at),
);
for (const [file, zoom] of images) {
  const w = 2 * Math.round(960 / zoom),
    h = 2 * Math.round(540 / zoom);
  const key = file + "-" + w;
  if (key !== previous) {
    bytes =
      zoom === 1
        ? fs.readFileSync(file)
        : await sharp(file)
            .extract({
              left: 960 - w / 2,
              top: 540 - h / 2,
              width: w,
              height: h,
            })
            .resize(1920, 1080)
            .jpeg({ quality: 96 })
            .toBuffer();
    previous = key;
  }
  if (proc.stdin.destroyed) break;
  if (!proc.stdin.write(bytes)) {
    try {
      await once(proc.stdin, "drain");
    } catch {
      break;
    }
  }
}
proc.stdin.end();
const [status] = await exit;
if (status) throw Error(log);
console.log(output, fs.statSync(output).size, "bytes", images.length, "frames");
