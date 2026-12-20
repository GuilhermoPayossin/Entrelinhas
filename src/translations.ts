import type { Catalog } from "./catalog";
import approved from "./pt-BR.json" with { type: "json" };

// Match the reviewed line, not just its position. A game update may reorder
// the dialogue or replace an old translation with a new official version.
export function applyPortugueseReview(source: Catalog): Catalog {
  const result = { ...source };
  for (const { id, turn, who, original, pt } of approved) {
    const scene = source[id];
    const index = turn - 1;
    const line = scene?.[index];
    if (!line || line.who !== who || line.pt !== original) continue;
    if (result[id] === scene) result[id] = scene.slice();
    result[id][index] = { ...line, pt };
  }
  return result;
}
