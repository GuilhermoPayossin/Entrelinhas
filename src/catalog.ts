import cast from "./cast.json";
export type Hero = keyof typeof cast;
export const pilot: Hero[] = ["abrams", "geist", "wraith"];
export const roster = Object.keys(cast) as Hero[];
export type Pair = [Hero, Hero];
export type Lang = "pt" | "en" | "es";
export type Line = {
  who: Hero;
  pt: string;
  en: string;
  es?: string;
  audio: string | null;
};
export type Catalog = Record<string, Line[]>;
export const names = Object.fromEntries(
  roster.map((h) => [h, cast[h].name]),
) as Record<Hero, string>;
export const hues = Object.fromEntries(
  roster.map((h) => [h, cast[h].hue]),
) as Record<Hero, string>;
export const locale = { pt: "PT-BR", en: "EN", es: "ES-LATAM" };
export const two = (n: number) => String(n).padStart(2, "0");
export const art = (
  h: Hero,
  view: "select" | "left" | "right" | "card" = "select",
) => "./art/" + h + "-" + view + ".webp";
export const topics = [
  ["Trabalho em equipe", "Um elogio por outro", "Confiança, detetive"],
  ["Uma mão ruim", "Cinquenta paus", "Sem brechas"],
  ["Dinheiro novo", "O alfaiate", "Questão de princípios"],
];
const links = [
  "https://deadlock.vlviewer.com/conversations/c025edfc63385d567f66f2001bf5c507/?version=deadlock-27298488",
  "https://deadlock.vlviewer.com/conversations/b08ab8d46489938f0ffefab78c48c7b1/?version=deadlock-27298488",
  "https://deadlock.vlviewer.com/conversations/344ed8a1a40b16f3a34bdfe38d692451/?version=deadlock-27298488",
  "https://deadlock.vlviewer.com/conversations/ce4a9c2b1e2d293e1897339600c6a7b5/?version=cns-harrow",
  "https://deadlock.vlviewer.com/conversations/9acc8a233892bfbf8b7f3545df3d23e5/?version=cns-harrow",
  "https://deadlock.vlviewer.com/conversations/f8b3b30c60dcd13a97cfcd151b096801/?version=deadlock-27298488",
  "https://deadlock.vlviewer.com/conversations/1fcfa9c4a9ee9a9ac73813bdce83fc8a/?version=cns-harrow",
  "https://deadlock.vlviewer.com/conversations/6e3873ba8ecce3eb2e3e7bd5ca40d42c/?version=deadlock-27298488",
  "https://deadlock.vlviewer.com/conversations/9deaf4d7b209e2c888ee97ef0a588fda/?version=cns-harrow",
];
const key = ["atlas_ghost", "atlas_wraith", "ghost_wraith"];
const chaptersByLang = {
  pt: topics,
  en: [
    ["Teamwork", "A compliment for a compliment", "Trust me, detective"],
    ["A bad hand", "Fifty bucks", "No loopholes"],
    ["New money", "The tailor", "A matter of principle"],
  ],
  es: [
    ["Trabajo en equipo", "Un cumplido por otro", "Confía en mí, detective"],
    ["Una mala mano", "Cincuenta dólares", "Sin escapatorias"],
    ["Nuevos ricos", "El sastre", "Cuestión de principios"],
  ],
};
function pilotChapters(pair: Pair, lang: Lang) {
  const n = pair.includes("abrams") ? (pair.includes("geist") ? 0 : 1) : 2;
  return chaptersByLang[lang][n].map((title, index) => ({
    title,
    index,
    id: "match_start_" + key[n] + "_convo" + two(index + 1),
    url: links[n * 3 + index],
  }));
}
export type Chapter = ReturnType<typeof pilotChapters>[number];
export function makeArchive(catalog: Catalog, lang: Lang = "pt") {
  const pairs: Pair[] = [];
  const counts = new Map<Hero, number>();
  const byPair = new Map<string, Chapter[]>();
  function pairKey(a: Hero, b: Hero) {
    return a < b ? a + "/" + b : b + "/" + a;
  }
  function add(pair: Pair, c: Chapter) {
    const key = pairKey(...pair);
    let list = byPair.get(key);
    if (!list) {
      list = [];
      byPair.set(key, list);
      pairs.push(pair);
    }
    list.push({ ...c, index: list.length });
    for (const h of pair) counts.set(h, (counts.get(h) || 0) + 1);
  }
  const originals = new Map<string, Chapter>();
  for (const pair of [
    ["abrams", "geist"],
    ["abrams", "wraith"],
    ["geist", "wraith"],
  ] as Pair[]) {
    for (const c of pilotChapters(pair, lang)) {
      originals.set(c.id, c);
      if (!Object.keys(catalog).length) add(pair, c);
    }
  }
  for (const [id, lines] of Object.entries(catalog)) {
    const who = [...new Set(lines.map((l) => l.who))];
    if (who.length !== 2 || !who.every(valid)) continue;
    const start = lines[0][lang] || lines[0].en;
    const title =
      start.length > 61
        ? start.slice(0, 58).replace(/\s+\S*$/, "") + "…"
        : start;
    add(
      [who[0], who[1]],
      originals.get(id) ?? { title, index: 0, id, url: "" },
    );
  }
  const chapters = ([a, b]: Pair) => byPair.get(pairKey(a, b)) || [];
  return { pairs, counts, chapters };
}
export const valid = (id: string): id is Hero => roster.some((h) => h === id);
export type Route = { pair: Pair; scene: number; turn: number };
export function readRoute(): Route | null {
  const [a, b, s, t] = location.hash.slice(2).split("/");
  if (!valid(a) || !valid(b) || a === b) return null;
  return {
    pair: [a, b],
    scene: Math.max(1, Number.parseInt(s) || 1) - 1,
    turn: Math.max(1, Number.parseInt(t) || 1) - 1,
  };
}
export function path({ pair, scene, turn }: Route) {
  return "#/" + pair.join("/") + "/" + (scene + 1) + "/" + (turn + 1);
}
export function pref<T>(item: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem("entrelinhas-" + item) ?? "null") ??
      fallback
    );
  } catch {
    return fallback;
  }
}
export function save(item: string, value: unknown) {
  try {
    localStorage.setItem("entrelinhas-" + item, JSON.stringify(value));
  } catch {
    /* private browsing */
  }
}
