// Personal playback adapter. Only verified two-person match-start scenes.
// All operations touch the local installation read-only. Nothing is unpacked to disk.
import {
  openSync,
  readSync,
  closeSync,
  readFileSync,
  existsSync,
} from "node:fs";
import path from "node:path";
const cast = JSON.parse(
  readFileSync(new URL("../src/cast.json", import.meta.url), "utf8"),
);
const ids = Object.fromEntries(
  Object.entries(cast).map(([k, v]) => [v.voice, k]),
);
const known = (id) => Object.hasOwn(ids, id);
function supports(scene) {
  const m = /^match_start_([a-z]+)_([a-z]+)_convo\d\d$/.exec(scene);
  return !!m && m[1] !== m[2] && known(m[1]) && known(m[2]);
}
const pairs = ["atlas_ghost", "atlas_wraith", "ghost_wraith"];
export const reel = pairs.flatMap((pair) =>
  [1, 2, 3].map((n) => "match_start_" + pair + "_convo0" + n),
);

export function locate() {
  const candidates = [
    process.env.DEADLOCK_CITADEL,
    ...[
      "D:/SteamLibrary",
      "C:/Program Files (x86)/Steam",
      "E:/SteamLibrary",
    ].map((root) => path.join(root, "steamapps/common/Deadlock/game/citadel")),
  ];
  return candidates.find(
    (dir) => dir && existsSync(path.join(dir, "pak01_dir.vpk")),
  );
}
function textBank(root, lang) {
  const map = new Map();
  try {
    const file = readFileSync(
      path.join(
        root,
        "resource/localization/citadel_generated_vo",
        "citadel_generated_vo_" + lang + ".txt",
      ),
      "utf8",
    );
    for (const [, key, value] of file.matchAll(
      /^[ \t]*"([a-z]+_match_start_[^"]+?)_hero_zipline_3d"[ \t]+"(.*)"[ \t]*\r?$/gim,
    )) {
      if (value.trim())
        map.set(
          key.toLowerCase(),
          value.trim().replace(/\s+/g, " ").replace(/\\"/g, '"'),
        );
    }
  } catch {
    /* A missing language never blocks the other two. */
  }
  return map;
}
function indexScenes(root) {
  const files = new Map();
  try {
    return readScenes(root, files);
  } finally {
    for (const fd of files.values()) closeSync(fd);
  }
}
function readScenes(root, files) {
  const dir = readFileSync(path.join(root, "pak01_dir.vpk"));
  if (dir.readUInt32LE(0) !== 0x55aa1234 || dir.readUInt32LE(4) !== 2)
    throw Error("VPK version");
  const limit = dir.readUInt32LE(8) + 28;
  let pos = 28;
  function word() {
    const end = dir.indexOf(0, pos);
    if (end < pos || end >= limit) throw Error("VPK directory");
    const str = dir.toString("utf8", pos, end);
    pos = end + 1;
    return str;
  }
  const scenes = new Set(),
    clips = [];
  for (let ext; (ext = word());) {
    for (let folder; (folder = word());) {
      for (let name; (name = word());) {
        const pre = dir.readUInt16LE(pos + 4);
        const bank = dir.readUInt16LE(pos + 6);
        const offset = dir.readUInt32LE(pos + 8);
        const bytes = dir.readUInt32LE(pos + 12);
        if (dir.readUInt16LE(pos + 16) !== 65535) throw Error("VPK entry");
        pos += 18 + pre;
        if (
          ext === "vcd_c" &&
          folder === "scenes/conversations" &&
          supports(name)
        )
          scenes.add(name);
        if (ext !== "vsnd_c" || !folder.startsWith("sounds/vo/")) continue;
        const m = /^([a-z]+)_(match_start_\w+_convo\d+)_(\d+)$/.exec(name);
        if (
          !m ||
          !known(m[1]) ||
          !supports(m[2]) ||
          folder !== "sounds/vo/" + m[1]
        )
          continue;
        const file = path.join(
          root,
          "pak01_" + String(bank).padStart(3, "0") + ".vpk",
        );
        let track = null;
        if (
          !pre &&
          bytes < 2000000 &&
          bytes > 16 &&
          (files.has(file) || existsSync(file))
        ) {
          if (!files.has(file)) files.set(file, openSync(file, "r"));
          const fd = files.get(file),
            header = Buffer.alloc(8);
          readSync(fd, header, 0, 8, offset);
          const skip = header.readUInt32LE(0);
          if (
            skip > 8 &&
            skip < bytes - 8 &&
            readSync(fd, header, 0, 3, offset + skip) === 3 &&
            ((header[0] === 255 && (header[1] & 224) === 224) ||
              header.toString("ascii", 0, 3) === "ID3")
          ) {
            track = { file, start: offset + skip, end: offset + bytes - 1 };
          }
        }
        clips.push({
          key: name,
          scene: m[2],
          turn: Number(m[3]),
          who: ids[m[1]],
          track,
        });
      }
    }
  }
  return { scenes, clips };
}
export function library(root = locate()) {
  const tracks = new Map(),
    data = {};
  if (root) {
    const { clips, scenes } = indexScenes(root);
    const [pt, en, es] = ["brazilian", "english", "latam"].map((lang) =>
      textBank(root, lang),
    );
    const byScene = Map.groupBy(clips, (c) => c.scene);
    for (const scene of [...scenes].sort()) {
      const lines = (byScene.get(scene) ?? []).sort((a, b) => a.turn - b.turn);
      const pair = scene
        .slice(12, -8)
        .split("_")
        .map((k) => ids[k]);
      if (
        !lines.length ||
        lines.some(
          (line, i) =>
            line.turn !== i + 1 ||
            !pair.includes(line.who) ||
            !en.has(line.key) ||
            !line.track,
        ) ||
        new Set(lines.map((l) => l.who)).size !== 2
      )
        continue;
      data[scene] = lines.map(({ who, key, turn, track }) => {
        const url = "/__player/" + scene + "/" + turn;
        if (track) tracks.set(url, track);
        return {
          who,
          pt: pt.get(key) || "",
          en: en.get(key),
          es: es.get(key),
          audio: track ? url : null,
        };
      });
    }
  }
  return { tracks, data };
}
