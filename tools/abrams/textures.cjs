const fs = require("node:fs"),
  path = require("node:path");
const sharp = require("sharp");
const outputDir = process.argv[3] ?? path.join(__dirname, "maps");
fs.mkdirSync(outputDir, { recursive: true });
const dir = process.argv[2];
async function convert() {
  for (const f of fs
    .readdirSync(dir, { recursive: true })
    .filter((f) => f.endsWith(".png"))) {
    const ao = path.basename(f).match(/^(abrams_.+?)_ao_png_.*\.png$/);
    if (ao)
      await sharp(path.join(dir, f))
        .resize({ width: 1024, withoutEnlargement: true })
        .jpeg({ quality: 82 })
        .toFile(path.join(outputDir, ao[1] + "-AO.jpg"));
    if (f.includes("_SelfIllumMask1.png"))
      await sharp(path.join(dir, f))
        .resize({ width: 1024, withoutEnlargement: true })
        .jpeg({ quality: 96 })
        .toFile(path.join(outputDir, "abrams_head-Glow.jpg"));
    const match = path
      .basename(f)
      .match(
        /^(abrams_.+?)_(?:color|normal)_png_[a-f0-9]+(?:_(Normal1|Color1|SelfIllumMask1))?\.png$/i,
      );
    if (!match) continue;
    const part = match[1],
      type = match[2] ?? (f.includes("_color_png") ? "Color1" : "Normal1");
    const edge =
      type === "Normal1"
        ? 1024
        : part === "abrams_head"
          ? 2048
          : part === "abrams_lower_body"
            ? 1024
            : part === "abrams_gun"
              ? 1024
              : 2048;
    const output = path.join(outputDir, part + "-" + type + ".jpg");
    await sharp(path.join(dir, f))
      .resize({ width: edge, withoutEnlargement: true })
      .jpeg({
        quality: type === "Color1" ? 93 : 90,
        chromaSubsampling: "4:4:4",
      })
      .toFile(output);
    console.log(part, type, fs.statSync(output).size);
  }
}
convert();
