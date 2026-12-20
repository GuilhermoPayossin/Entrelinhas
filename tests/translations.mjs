import assert from "node:assert/strict";
import approved from "../src/pt-BR.json" with { type: "json" };
import { applyPortugueseReview } from "../src/translations.ts";
import { library } from "../local/library.mjs";

const source = library().data;
const original = structuredClone(source);
const reviewed = applyPortugueseReview(source);
assert.deepEqual(source, original);
assert.equal(approved.length, 117);
assert.equal(new Set(approved.map((x) => x.code)).size, 117);
assert.equal(new Set(approved.map((x) => x.id + "/" + x.turn)).size, 117);
assert(!approved.some((x) => ["PT020", "PT024"].includes(x.code)));
for (const { id, turn, pt, code, original: before, who } of approved) {
  const line = original[id]?.[turn - 1];
  assert(line, code + " missing in this installation");
  assert.equal(line.who, who, code);
  assert.equal(line.pt, before, code);
  assert.notEqual(pt, before, code);
  line.pt = pt;
}
assert.deepEqual(reviewed, original);
assert.deepEqual(applyPortugueseReview(reviewed), reviewed);
assert.equal(
  reviewed.match_start_gigawatt_lash_convo03[3].pt,
  "Erros acontecem, lampadão.",
);
assert.equal(
  reviewed.match_start_yamato_haze_convo02[2].pt,
  "Mas se você sair da linha, você vai…",
);
assert.equal(
  reviewed.match_start_nano_orion_convo03[0].pt,
  "Podemos acabar logo com essa palestrinha?",
);
const revised = approved.find((x) => x.code === "PT098");
const first = source[revised.id][0];
for (const changed of [
  {},
  { [revised.id]: [] },
  { [revised.id]: [{ ...first, pt: "Texto atualizado" }] },
  { [revised.id]: [{ ...first, who: "talon" }] },
]) {
  assert.deepEqual(applyPortugueseReview(changed), changed);
}
console.log(
  Object.values(source).flat().length +
    " lines verified. 117 Portuguese changes. PT020, PT024, PT098, other languages, audio and update guards OK.",
);

import { applySpanishReview } from "../src/spanish.ts";
const translated = applySpanishReview(reviewed);
let added = 0,
  corrected = 0;
for (const [id, lines] of Object.entries(reviewed)) {
  for (const [i, line] of lines.entries()) {
    const localized = translated[id][i];
    assert(localized.es?.trim(), id);
    assert(!/[<>\uFFFD]/.test(localized.es), id);
    assert.deepEqual({ ...line, es: localized.es }, localized);
    if (!line.es) added++;
    else if (line.es !== localized.es) corrected++;
  }
}
assert.deepEqual(applySpanishReview(translated), translated);
const testId = "match_start_necro_dynamo_convo03";
assert.equal(translated[testId][3].es, "¿Eres amigo de mis padres?");
assert.equal(
  translated.match_start_nano_orion_convo03[0].es,
  "¿Podemos acabar ya con este sermoncito?",
);
for (const patch of [
  { es: "Texto nuevo" },
  { en: "Changed" },
  { who: "ivy" },
]) {
  const version = structuredClone({ [testId]: reviewed[testId] });
  Object.assign(version[testId][3], patch);
  assert.deepEqual(applySpanishReview(version)[testId][3], version[testId][3]);
}
console.log({ added, corrected });
