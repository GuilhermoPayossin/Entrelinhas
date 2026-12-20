import fs from "node:fs";
import path from "node:path";
import { locate } from "../../local/library.mjs";
const root = locate();
if (!root) throw Error("Deadlock not found");
const cast = JSON.parse(fs.readFileSync("src/cast.json"));
const aliases = {
  danny: "deadpack",
  talon: "grey_talon",
  geist: "lady_geist",
  krill: "mo_krill",
  harrow: "nurse",
  graves: "necro",
  rem: "familiar",
  apollo: "fencer",
  venator: "priest",
  celeste: "unicorn",
  silver: "werewolf",
};
const labels = {};
for (const [lang, folder] of Object.entries({ pt: "brazilian", es: "latam" })) {
  const tokens = fs.readFileSync(
    path.join(
      root,
      "resource/localization/citadel_gc_hero_names/citadel_gc_hero_names_" +
        folder +
        ".txt",
    ),
    "utf8",
  );
  const names = Object.fromEntries(
    [
      ...tokens.matchAll(
        /"hero_([a-z]+)(?::n)?"\s+"(?:#\|[a-z]+\|#)?([^"]+)"/gi,
      ),
    ].map((m) => [m[1], m[2].replace(/\s+/g, " ")]),
  );
  const archive = root + "_" + folder;
  const dir = fs.readFileSync(path.join(archive, "pak01_dir.vpk"));
  if (dir.readUInt32LE(0) !== 0x55aa1234 || dir.readUInt32LE(4) !== 2)
    throw Error("Unsupported index");
  let pos = 28;
  function word() {
    let start = pos;
    pos = dir.indexOf(0, pos) + 1;
    if (!pos || pos > 28 + dir.readUInt32LE(8)) throw Error("Invalid index");
    return dir.toString("utf8", start, pos - 1);
  }
  const titles = new Map();
  for (let ext; (ext = word());)
    for (let folder; (folder = word());)
      for (let name; (name = word());) {
        const pre = dir.readUInt16LE(pos + 4),
          bank = dir.readUInt16LE(pos + 6),
          offset = dir.readUInt32LE(pos + 8),
          bytes = dir.readUInt32LE(pos + 12);
        pos += 18 + pre;
        if (
          pre ||
          ext !== "vsvg_c" ||
          folder !== "panorama/images/heroes/hero_names" ||
          !name.endsWith("_localized")
        )
          continue;
        const file = fs.openSync(
          path.join(archive, "pak01_" + String(bank).padStart(3, "0") + ".vpk"),
          "r",
        );
        const buf = Buffer.alloc(bytes);
        try {
          fs.readSync(file, buf, 0, bytes, offset);
        } finally {
          fs.closeSync(file);
        }
        const start = buf.indexOf("<svg"),
          end = buf.lastIndexOf("</svg>");
        if (start < 0 || end < start) throw Error(name);
        // Some exported files repeat xmlns on the root element.
        const svg = buf
          .toString("utf8", start, end + 6)
          .replace(/^(<svg [^>]*?)( xmlns="[^"]+")([^>]*?)\2/, "$1$2$3");
        if (
          /<(?:script|iframe|foreignObject|embed|object)\b|\son\w+\s*=|\bhref\s*=\s*["'](?!#)|@import|url\(\s*["']?(?:https?:|\/\/)/i.test(
            svg,
          )
        )
          throw Error(name);
        titles.set(name.slice(0, -10), svg);
      }
  labels[lang] = {};
  for (const [id, h] of Object.entries(cast)) {
    const svg = titles.get(aliases[id] || id);
    if (!svg || !names[h.voice]) throw Error(id);
    labels[lang][id] = names[h.voice];
    fs.writeFileSync("public/wiki/" + id + "-name-" + lang + ".svg", svg);
  }
  console.log(lang, Object.keys(labels[lang]).length);
}
fs.writeFileSync("src/localNames.json", JSON.stringify(labels, null, 2) + "\n");
