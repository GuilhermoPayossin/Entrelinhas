import type { Catalog } from "./catalog";
import supplements from "./es-419.json" with { type: "json" };

// Rows are [zero-based turn, speaker, English, prior Spanish or "", Spanish].
// Require an exact match so new official subtitles take precedence.
export function applySpanishReview(source: Catalog): Catalog {
  const result = { ...source };
  for (const [id, rows] of Object.entries(supplements)) {
    const scene = source[id];
    if (!scene) continue;
    for (const [pos, who, en, before, es] of rows) {
      if (typeof pos !== "number" || typeof es !== "string") continue;
      const line = scene[pos];
      if (
        !line ||
        line.who !== who ||
        line.en !== en ||
        (line.es || "") !== before
      )
        continue;
      if (result[id] === scene) result[id] = scene.slice();
      result[id][pos] = { ...line, es };
    }
  }
  return result;
}
