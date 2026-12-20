import {
  useEffect,
  useMemo,
  useState,
  useRef,
  useLayoutEffect,
  type CSSProperties,
} from "react";
import { heroNames, matchesHero, translate, languageTags } from "./i18n";
import { createRoot } from "react-dom/client";
import {
  makeArchive,
  hues,
  locale,
  path,
  readRoute,
  roster,
  pref,
  save,
  type Hero,
  type Pair,
  type Catalog,
  type Lang,
  type Route,
} from "./catalog";
import { Compass, HeroName, PortraitStage, usePreviewHero } from "./Showcase";
import { Emblem, I } from "./Graphics";
import { Tool, Face, Modal } from "./components";
import { Player } from "./Player";
import { applyPortugueseReview } from "./translations";
import "@fontsource-variable/jost";
import "@fontsource-variable/fraunces";
import "@fontsource/anton/latin-400.css";
import "@fontsource/berkshire-swash/latin-400.css";
import "@fontsource/rye/latin-400.css";
import "@fontsource/yesteryear/latin-400.css";
import "./style.css";
import "./roster.css";
import "./selection.css";
import "./player.css";
import { loadKeys, type Bindings } from "./Shortcuts";
import { Settings, loadOptions, type Options } from "./Settings";
import { standalone } from "./Showcase";

const home = readRoute();
const langs = Object.keys(locale) as Lang[];
function App() {
  const [lang, language] = useState<Lang>(
    () => langs.find((l) => l === pref("lang", "pt" as string)) ?? "pt",
  );
  const t = translate(lang),
    names = heroNames[lang];
  useLayoutEffect(() => {
    document.documentElement.lang = languageTags[lang];
    document.title = t("title");
  }, [lang]);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [catalog, load] = useState<Catalog | null>(null);

  const [query, filter] = useState("");
  const [requested, setRoute] = useState(home);
  const { pairs, counts, chapters } = useMemo(
    () => makeArchive(catalog ?? {}, lang),
    [catalog, lang],
  );
  const total = requested ? chapters(requested.pair).length : 0;
  const route = useMemo(
    () =>
      requested && catalog && total
        ? { ...requested, scene: Math.min(requested.scene, total - 1) }
        : null,
    [requested, catalog, total],
  );
  const matching = roster.filter((h) => matchesHero(h, query));
  useEffect(() => {
    if (requested && catalog && !total) {
      setRoute(null);
      setPicked([]);
      notify(t("missing"));
      history.replaceState(null, "", location.pathname);
    }
  }, [requested, catalog, total]);

  const [auto, play] = useState(false);
  const [historyKey, reload] = useState(0);
  const [picked, setPicked] = useState<Hero[]>(home?.pair ?? []);
  const [focus, look] = useState<Hero>(home?.pair[0] ?? "abrams");
  const preview = usePreviewHero(
    focus,
    !route && !(requested && !catalog),
    lang,
  );

  const [vol, volume] = useState<number>(() => {
    const v = pref<number>("volume", 0.78);
    return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 0.78;
  });
  const last = useRef(vol || 0.78);
  const [bindings, setKeys] = useState(loadKeys);
  function bind(next: Bindings) {
    setKeys(next);
    save("keys", next);
  }
  const [options, setOptions] = useState(loadOptions);
  const [clean, setClean] = useState(false);
  function update(next: Options) {
    setOptions(next);
    save("player", next);
  }
  const [modal, popup] = useState<
    "about" | "settings" | "language" | "saved" | null
  >(null);
  const [toast, send] = useState("");
  const timeout = useRef(0);
  const prior = useRef<Hero | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLButtonElement>(null);
  const enterReady = useRef(false);
  useLayoutEffect(() => {
    if (enterReady.current) {
      target.current?.focus();
      enterReady.current = false;
    }
  }, [picked]);
  const [reopening, restore] = useState(false);
  function scrollCards(direction: number) {
    const area = grid.current;
    if (!area) return;
    const rows = Math.round(
      area.clientHeight / (area.querySelector("button")?.offsetHeight || 1),
    );
    const gap = Number.parseFloat(getComputedStyle(area).rowGap);
    const step =
      rows * ((area.querySelector("button")?.offsetHeight || 0) + gap);
    const end = area.scrollHeight - area.clientHeight;
    const top =
      direction > 0 && area.scrollTop >= end - 2
        ? 0
        : direction < 0 && area.scrollTop <= 2
          ? end
          : area.scrollTop + step * direction;
    area.scrollTo({
      top,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const ready = picked.length === 2 && chapters(picked as Pair).length > 0;
  const index = matching.indexOf(focus);
  const hero = (n: number) =>
    matching[((n % matching.length) + matching.length) % matching.length];
  const available = ready ? chapters(picked as Pair) : [];

  const anchor = picked[0];
  const partner =
    anchor === preview ? picked.find((h) => h !== preview) : anchor;
  const count = partner
    ? chapters([partner, preview]).length
    : (counts.get(preview) ?? 0);
  const unavailable = (h: Hero) =>
    !!catalog &&
    (!counts.has(h) ||
      !!(anchor && h !== anchor && !chapters([anchor, h]).length));

  const storage = Object.keys(catalog ?? {}).length;
  const notify = (msg: string) => {
    send(msg);
    clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => send(""), 2350);
  };
  useEffect(() => {
    const source = fetch(standalone ? "./catalog.json" : "./__player/catalog")
      .then((r) => (r.ok ? r.json() : {}))
      .then(applyPortugueseReview);
    // Parallelize the supplement and the catalogue. The web export already
    // contains the localized text, so it makes only one request.
    (standalone
      ? source
      : Promise.all([source, import("./spanish").catch(() => null)]).then(
          ([raw, locale]) => locale?.applySpanishReview(raw) ?? raw,
        )
    ).then(
      (result) => {
        if (standalone && !Object.keys(result).length) setCatalogFailed(true);
        else load(result);
      },
      () => {
        if (standalone) setCatalogFailed(true);
        else load({});
      },
    );
    if (!home && location.hash.length > 1) {
      notify(t("invalid"));
      history.replaceState(null, "", location.pathname);
    }
    const pop = () => {
      setClean(false);
      send("");
      filter("");
      const r = readRoute();
      reload((k) => k + 1);
      play(false);
      setRoute(r);
      popup(null);

      if (r) setPicked(r.pair);
      else restore(true);
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  function focusHero(h: Hero) {
    look(h);
    grid.current
      ?.querySelector<HTMLButtonElement>('[data-hero="' + h + '"]')
      ?.focus({ preventScroll: true });
    grid.current
      ?.querySelector('[data-hero="' + h + '"]')
      ?.scrollIntoView({ block: "nearest" });
  }
  useLayoutEffect(() => {
    if (route || !reopening) return;
    focusHero(prior.current ?? focus);
    // Keep ambient motion and later hover feedback. Finish only the finite
    // selection effects attached during this mount, before the first paint.
    for (const a of document
      .querySelector(".choose")
      ?.getAnimations({ subtree: true }) ?? []) {
      if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
    }
    restore(false);
  }, [reopening, route]);
  function setVolume(value: number) {
    if (value) last.current = value;
    volume(value);
    save("volume", value);
  }
  function mute() {
    setVolume(vol ? 0 : last.current);
  }
  function choose(h: Hero) {
    look(h);
    if (!catalog) return;
    if (unavailable(h)) {
      notify(counts.has(h) ? t("noWith") + names[anchor] + "." : t("noStart"));
      return;
    }
    filter("");
    send("");
    if (picked.includes(h)) {
      setPicked(picked.filter((x) => x !== h));
      return;
    }
    setPicked([...picked.slice(0, 1), h]);
  }
  function random() {
    filter("");
    send("");

    const pool =
      pairs.length > 1
        ? pairs.filter((p) => !p.every((h) => picked.includes(h)))
        : pairs;
    if (!pool.length) return;
    const pair = pool[Math.floor(Math.random() * pool.length)];
    setPicked(pair);
    look(pair[1]);
    requestAnimationFrame(() =>
      grid.current
        ?.querySelector('[data-hero="' + pair[1] + '"]')
        ?.scrollIntoView({ block: "nearest" }),
    );
  }
  function jump(r: Route, start = true) {
    send("");
    if (!route) {
      prior.current = focus;
      if (history.state?.restored)
        history.replaceState({ fromSelection: true }, "", path(r));
      else history.pushState({ fromSelection: true }, "", path(r));
    } else history.replaceState(history.state, "", path(r));
    filter("");
    setPicked(r.pair);

    play(start);
    setRoute(r);
    popup(null);
  }
  function open() {
    if (ready && !modal && catalog)
      jump({ pair: picked as Pair, scene: 0, turn: 0 });
  }
  function back(keep?: number) {
    setClean(false);
    send("");
    if (route) {
      if (keep !== undefined) {
        const hero = route.pair[keep];
        prior.current = hero;
        look(hero);
        setPicked([hero]);
      } else {
        prior.current ??= route.pair[1];
        setPicked(route.pair);
      }
    }

    history.replaceState(
      { restored: !!history.state?.fromSelection },
      "",
      location.pathname + location.search,
    );
    setRoute(null);
    restore(true);
  }
  function undo() {
    setPicked(picked.slice(0, -1));
  }
  useEffect(() => {
    if (route) return;
    function key(e: KeyboardEvent) {
      if (
        (e.target as HTMLElement).tagName === "INPUT" ||
        modal ||
        !matching.length ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      if (e.key === "Escape") undo();
      if (e.key.startsWith("Arrow")) {
        const cols =
          Number(
            grid.current &&
              getComputedStyle(grid.current).getPropertyValue("--columns"),
          ) || 9;
        e.preventDefault();
        focusHero(
          hero(
            index +
              ({
                ArrowRight: 1,
                ArrowDown: cols,
                ArrowLeft: -1,
                ArrowUp: -cols,
              }[e.key] ?? 0),
          ),
        );
      }
      if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "BUTTON") {
        e.preventDefault();
        if (ready) open();
        else choose(focus);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const saved = pref<string[]>("stars", []);
  const favorites =
    modal === "saved"
      ? pairs.flatMap((pair) =>
          chapters(pair)
            .filter((c) => saved.includes(c.id))
            .map((c) => ({ ...c, pair })),
        )
      : [];
  return (
    <div
      className={"app " + (route ? "theatre" : "selector")}
      style={{ "--accent": hues[preview] } as CSSProperties}
    >
      <header hidden={clean}>
        <button
          className="brand"
          title={route ? t("selection") : t("info")}
          onClick={() => (route ? back() : popup("about"))}
        >
          <Emblem />
          <span>{t("brand")}</span>
        </button>
        <div className="settings">
          <button
            onClick={() => popup("language")}
            className="lang"
            aria-label={t("language") + " " + locale[lang]}
          >
            <span>{t("language")}</span> {lang === "es" ? "ES" : locale[lang]}{" "}
            <I k="down" />
          </button>
          <div className="volume">
            <Tool
              icon="gear"
              action={() => popup("settings")}
              label={t("settings")}
            />
          </div>
        </div>
      </header>
      {catalogFailed ? (
        <button className="loading" onClick={() => location.reload()}>
          {t("retryCatalog")}
        </button>
      ) : !route && !(requested && !catalog) ? (
        <main className="choose">
          <Compass />
          <PortraitStage hero={preview} />
          <div className="caption">
            <HeroName key={preview} hero={preview} lang={lang} />
            <div className="tags">
              <span>{partner ? names[partner] : t("start")}</span>
              <span>
                {catalog
                  ? count
                    ? count +
                      " " +
                      t(count === 1 ? "conversation" : "conversations")
                    : t("emptyPair")
                  : t("loading")}
              </span>
            </div>
          </div>
          <section className="pick-area">
            <div className="head">
              <h1>{t("select")}</h1>
            </div>
            <div className="searchline">
              <label>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="10" cy="10" r="6.8" />
                  <path d="m15 15 6 6" />
                </svg>
                <input
                  type="search"
                  aria-label={t("search")}
                  placeholder={t("search")}
                  spellCheck={false}
                  value={query}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      filter("");
                      e.currentTarget.blur();
                    }
                    if (
                      (e.key === "ArrowDown" || e.key === "Enter") &&
                      matching.length
                    ) {
                      e.preventDefault();
                      focusHero(matching[0]);
                    }
                  }}
                  onChange={(e) => {
                    const term = e.target.value;
                    filter(term);
                    const hit = roster.find((h) => matchesHero(h, term));
                    if (hit) look(hit);
                    grid.current?.scrollTo(0, 0);
                  }}
                />
              </label>
              <small>
                {query
                  ? matching.length + " " + t("of") + " " + roster.length
                  : anchor
                    ? roster.filter((h) => h !== anchor && !unavailable(h))
                        .length +
                      " " +
                      t("partners")
                    : roster.length + " " + t("heroes")}
              </small>
              {matching.length >= 12 && (
                <div className="browse-cards">
                  <button
                    aria-label={t("prevPage")}
                    onClick={() => scrollCards(-1)}
                  >
                    <I k="down" />
                  </button>
                  <button
                    aria-label={t("nextPage")}
                    onClick={() => scrollCards(1)}
                  >
                    <I k="down" />
                  </button>
                </div>
              )}
            </div>
            <div
              ref={grid}
              className="cards"
              role="group"
              aria-label={t("heroes")}
            >
              {!matching.length && <p className="empty">{t("emptySearch")}</p>}
              {matching.map((h) => (
                <button
                  key={h}
                  data-hero={h}
                  tabIndex={h === focus ? 0 : -1}
                  aria-label={names[h]}
                  aria-pressed={picked.includes(h)}
                  className={
                    "portrait " +
                    (h === focus ? "inspected " : "") +
                    (unavailable(h) ? "unavailable " : "") +
                    (picked.includes(h) ? "selected" : "")
                  }
                  onMouseEnter={() => look(h)}
                  onFocus={() => look(h)}
                  onClick={(e) => {
                    choose(h);
                    if (
                      !e.detail &&
                      !unavailable(h) &&
                      picked.length === 1 &&
                      !picked.includes(h)
                    )
                      enterReady.current = true;
                  }}
                >
                  <Face hero={h} num={picked.indexOf(h) + 1} />
                </button>
              ))}
              <button
                className="mystery"
                aria-label={t("random")}
                title={t("random")}
                disabled={!catalog || !pairs.length}
                onClick={random}
              >
                ?
              </button>
            </div>
            <div className="status" aria-live="polite">
              {ready ? (
                <>
                  <b>{names[picked[0]]}</b>
                  <I k="swap" />
                  <b>{names[picked[1]]}</b>
                </>
              ) : picked.length ? (
                <>
                  <b>{names[picked[0]]}</b>
                  <I k="swap" />
                  <span>{t("chooseOther")}</span>
                </>
              ) : (
                <span>{t("hint")}</span>
              )}
            </div>
            <div className="decision">
              <button
                ref={target}
                className="confirm"
                disabled={!ready || !catalog}
                onClick={open}
              >
                <I k="star" />
                {t("show")}
                {ready && <small>{available.length}</small>}
              </button>
            </div>
          </section>
          <footer className="bottom">
            <div>
              {picked.length ? (
                <button onClick={undo}>
                  <kbd>Esc</kbd> {t("undo")}
                </button>
              ) : (
                <button onClick={() => popup("about")}>
                  <I k="book" /> {t("about")}
                </button>
              )}
              <button onClick={() => popup("saved")}>
                <I k="heart" /> {t("favorites")}
              </button>
            </div>
          </footer>
        </main>
      ) : catalog && route ? (
        <Player
          key={route.pair.join("-") + route.scene + "-" + historyKey}
          {...{
            route,
            catalog,
            chapters,
            auto,
            lang,
            volume: vol,
            options,
            bindings,
            blocked: modal !== null,
            clean,
            setClean,
            back,
            jump,
            notify,
          }}
        />
      ) : (
        <div className="loading">{t("opening")}</div>
      )}
      {modal && (
        <Modal
          closeLabel={t("close")}
          title={
            {
              about: t("brand"),
              saved: t("favorites"),
              language: t("language"),
              settings: t("settings"),
            }[modal]
          }
          close={() => popup(null)}
        >
          {modal === "language" &&
            langs.map((l) => (
              <button
                key={l}
                className="entry"
                aria-current={l === lang}
                onClick={() => {
                  send("");
                  language(l);
                  save("lang", l);
                  popup(null);
                }}
              >
                <span>
                  {
                    {
                      pt: "Português brasileiro",
                      en: "English",
                      es: "Español latinoamericano",
                    }[l]
                  }
                </span>
                <small>{locale[l]}</small>
              </button>
            ))}
          {modal === "language" && <p>{t("audioNote")}</p>}
          {modal === "settings" && (
            <Settings
              {...{
                lang,
                vol,
                setVolume,
                mute,
                options,
                update,
                bindings,
                bind,
              }}
              record={
                route && storage
                  ? (restart) => {
                      if (restart) {
                        setRoute({ ...route, turn: 0 });
                        play(true);
                        reload((k) => k + 1);
                      }
                      popup(null);
                      send("");
                      setClean(true);
                    }
                  : undefined
              }
            />
          )}
          {modal === "saved" &&
            (favorites.length ? (
              favorites.map((c) => (
                <button
                  key={c.id}
                  className="entry transcript"
                  onClick={() =>
                    jump({ pair: c.pair, scene: c.index, turn: 0 })
                  }
                >
                  <strong>{c.pair.map((h) => names[h]).join(" & ")}</strong>
                  <span>{c.title}</span>
                </button>
              ))
            ) : (
              <p>{t("emptySaved")}</p>
            ))}
          {modal === "about" && (
            <>
              <p>{t("intro")}</p>
              <p>
                {t("aboutRoster").replace("{n}", String(roster.length))}{" "}
                {storage
                  ? t("aboutCount")
                      .replace("{n}", String(storage))
                      .replace("{p}", String(pairs.length))
                  : t("offline")}
              </p>
              <p>{t("keys")}</p>
              <p className="small">{t("rights")}</p>
              <p className="small">
                {t("sources")}
                <a
                  href="https://deadlock.wiki/Category:Hero_card_images"
                  target="_blank"
                  rel="noreferrer"
                >
                  Deadlock Wiki
                </a>
                .
              </p>
              {standalone && (
                <a
                  className="source"
                  href="./assets/credits.json"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("credits")}
                  <I k="arrow" />
                </a>
              )}
            </>
          )}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
