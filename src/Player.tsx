import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { translate, heroNames, languageTags } from "./i18n";
import { WikiImage } from "./Showcase";
import { I, City } from "./Graphics";
import { actions, keyName, type Bindings } from "./Shortcuts";
import type { Options } from "./Settings";
import { Modal, Tool } from "./components";
import {
  type makeArchive,
  hues,
  path,
  save,
  pref,
  two,
  type Route,
  type Lang,
  type Catalog,
} from "./catalog";
import { useSpeechMotion } from "./useSpeechMotion";
import { useVoice } from "./useVoice";

const none: Catalog[string] = [];
type Props = {
  options: Options;
  bindings: Bindings;
  blocked: boolean;
  clean: boolean;
  setClean: (clean: boolean) => void;
  route: Route;
  catalog: Catalog;
  chapters: ReturnType<typeof makeArchive>["chapters"];
  auto: boolean;
  volume: number;
  lang: Lang;
  back: (replace?: number) => void;
  jump: (route: Route, auto: boolean) => void;
  notify: (s: string) => void;
};
export function Player({
  options,
  bindings,
  blocked,
  clean,
  setClean,
  route,
  catalog,
  chapters,
  auto,
  volume,
  lang,
  back,
  jump,
  notify,
}: Props) {
  const names = heroNames[lang],
    t = translate(lang);
  const { pair, scene } = route;
  const all = chapters(pair);
  const chapter = all[scene];
  const lines = catalog[chapter.id] ?? none;
  const [panel, show] = useState<"scenes" | "reading" | null>(null);
  const v = useVoice(lines, route.turn, auto, volume, {
    sceneDelay: options.sceneDelay,
    scene: options.autoScenes && scene + 1 < all.length,
    blocked: blocked || !!panel,
    nextScene: () => chooseScene(scene + 1),
  });
  const { turn, line, go } = v;
  const [favorites, setFavorites] = useState<string[]>(() => pref("stars", []));
  const active = favorites.includes(chapter.id);
  const [a, b] = pair;
  const portrait = useRef<HTMLDivElement>(null);
  useSpeechMotion(
    portrait,
    v.ref,
    v.revision,
    options.motion && v.playing && volume > 0,
  );
  const record = { ...route, turn };
  useLayoutEffect(() => {
    history.replaceState(history.state, "", path(record));
  }, [turn]);
  useLayoutEffect(() => {
    if (route.turn > Math.max(0, lines.length - 1)) notify(t("missingLine"));
    portrait.current?.focus({ preventScroll: true });
  }, []);
  function open(which: typeof panel) {
    v.pause();
    show(which);
  }
  function step(dir: number) {
    if (turn + dir >= 0 && turn + dir < lines.length) go(turn + dir);
  }
  function chooseScene(index: number, start = true) {
    show(null);
    if (index === scene) go(0, start);
    else jump({ pair, scene: index, turn: 0 }, start);
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.querySelector("dialog[open]")
      )
        return;
      const f = (e.target as HTMLElement).tagName;
      if (f === "INPUT" || f === "SELECT") return;
      if (e.key === "Escape") {
        if (clean) setClean(false);
        else back();
        return;
      }
      if (!line || e.repeat || blocked || panel) return;
      const code = keyName(e);
      if (!code) return;
      const action = actions.find((k) => bindings[k] === code);
      if (!action) return;
      if (
        e.key === " " &&
        !clean &&
        (f === "BUTTON" || f === "A") &&
        (e.target as HTMLElement).matches(":focus-visible") &&
        !(e.target as HTMLElement).closest(".controls,.track,.chapters")
      )
        return;
      e.preventDefault();
      switch (action) {
        case "prevScene":
          if (all.length > 1)
            chooseScene((scene + all.length - 1) % all.length);
          break;
        case "nextScene":
          if (all.length > 1) chooseScene((scene + 1) % all.length);
          break;
        case "prev":
          step(-1);
          break;
        case "next":
          step(1);
          break;
        case "playPause":
          v.toggle();
          break;
        case "clean":
          setClean(!clean);
          break;
        case "restart":
          go(0, true);
          break;
        case "conversations":
          if (!clean) open("scenes");
          break;
        case "read":
          if (!clean) open("reading");
          break;
        case "favorite":
          if (!clean) favorite();
          break;
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  function favorite() {
    const list = active
      ? favorites.filter((f) => f !== chapter.id)
      : [...favorites, chapter.id];
    save("stars", list);
    setFavorites(list);
    notify(active ? t("removed") : t("saved"));
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      notify(t("copied"));
    } catch {
      window.prompt(t("copyPrompt"), location.href);
    }
  }
  return (
    <main
      className={
        "play-screen" +
        (options.motion ? "" : " still") +
        (clean ? " clean" : "")
      }
      tabIndex={-1}
      ref={portrait}
      aria-label={t("conversation")}
    >
      <audio ref={v.ref} preload="auto" data-main="yes" />
      <audio
        ref={v.next}
        preload="auto"
        src={lines[turn + 1]?.audio || undefined}
      />
      {clean ? (
        <button
          className="restore-view"
          aria-label={t("restoreUI")}
          onClick={() => setClean(false)}
        />
      ) : (
        <button
          className="return"
          onClick={() => back()}
          aria-label={t("back")}
        >
          <I k="back" />
          <span>{t("back")}</span>
        </button>
      )}
      <div className="set" aria-hidden="true">
        <City />
        {pair.map((h, i) => (
          <div
            key={h}
            style={{ "--hero": hues[h] } as CSSProperties}
            className={
              "actor " +
              (i ? "right " : "left ") +
              h +
              (line?.who === h ? " current" : "")
            }
          >
            <WikiImage hero={h} kind="poster" />
          </div>
        ))}
      </div>
      <div
        className={
          "duo " + (names[a].length + names[b].length > 17 ? "long" : "")
        }
      >
        <h1 hidden={clean || !options.names}>
          <button
            onClick={() => back(0)}
            title={t("keepHero").replace("{name}", names[a])}
          >
            {names[a]}
          </button>
          <I k="swap" />
          <button
            onClick={() => back(1)}
            title={t("keepHero").replace("{name}", names[b])}
          >
            {names[b]}
          </button>
        </h1>
        <nav
          className="chapters"
          hidden={clean || !options.navigation}
          aria-label={t("conversations")}
        >
          <Tool
            icon="left"
            label={t("prevScene")}
            disabled={all.length < 2}
            action={() => chooseScene((scene + all.length - 1) % all.length)}
          />
          <button
            className="index"
            aria-label={t("conversations")}
            onClick={() => open("scenes")}
          >
            <I k="book" />
            {t("conversations")}
            <span>
              {two(scene + 1)} / {two(all.length)}
            </span>
            <I k="down" />
          </button>
          <Tool
            icon="right"
            label={t("nextScene")}
            disabled={all.length < 2}
            action={() => chooseScene((scene + 1) % all.length)}
          />
        </nav>
        {v.waiting && !clean && (
          <button className="countdown" onClick={v.pause} title={t("cancel")}>
            <span
              className="count-ring"
              aria-hidden="true"
              style={{ animationDuration: options.sceneDelay + "s" }}
            />
            <span role="status">
              {t("countdownScene").replace("{s}", String(v.seconds))}
            </span>
            <I k="close" />
          </button>
        )}
      </div>
      <section
        className="stage"
        style={
          { "--tint": line ? hues[line.who] : "var(--paper)" } as CSSProperties
        }
      >
        {line && (
          <div className="controls" hidden={clean || !options.controls}>
            <Tool
              icon="repeat"
              label={t("restart")}
              action={() => go(0, true)}
            />
            <Tool
              icon="prev"
              label={t("prev")}
              disabled={!turn}
              action={() => step(-1)}
            />
            <Tool
              icon={v.playing || v.waiting ? "pause" : "play"}
              label={
                v.waiting
                  ? t("cancel")
                  : v.playing
                    ? t("pause")
                    : v.done
                      ? t("replay")
                      : t("play")
              }
              disabled={!line.audio}
              action={v.toggle}
            />
            <Tool
              icon="next"
              label={t("next")}
              disabled={turn === lines.length - 1}
              action={() => step(1)}
            />
            <Tool
              icon="text"
              label={t("read")}
              action={() => open("reading")}
            />
          </div>
        )}
        {line && (
          <div className="timeline" hidden={clean || !options.progress}>
            <div className="track">
              {lines.map((l, i) => (
                <button
                  key={i}
                  title={names[l.who] + " · " + t("line") + " " + (i + 1)}
                  aria-label={t("line") + " " + (i + 1)}
                  aria-current={turn === i}
                  onClick={() => go(i)}
                >
                  <span
                    ref={turn === i ? v.progress : undefined}
                    style={{
                      transform:
                        turn === i
                          ? undefined
                          : turn > i
                            ? "scaleX(1)"
                            : "scaleX(0)",
                    }}
                  />
                </button>
              ))}
            </div>
            <span>
              {two(turn + 1)} / {two(lines.length)}
            </span>
          </div>
        )}
        <div className="bubble" hidden={!options.subtitles && !!line}>
          <I k="star" />
          <div className="pane">
            {line ? (
              <>
                <div className="credit">
                  <strong>{names[line.who]}</strong>
                  {!line[lang] && <small>EN</small>}
                  <div
                    hidden={!options.motion}
                    className="meter"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 5 }, (_, i) => (
                      <i key={i} />
                    ))}
                  </div>
                  {options.actions && !clean && (
                    <div className="line-tools">
                      <Tool
                        icon="heart"
                        label={t("favorite")}
                        on={active}
                        action={favorite}
                      />
                      <Tool icon="chain" label={t("share")} action={copy} />
                    </div>
                  )}
                </div>
                <div aria-live="polite" aria-atomic="true">
                  <span className="sr">{names[line.who]}.</span>
                  <p
                    className={
                      (line[lang] || line.en).length > 185
                        ? "extended"
                        : (line[lang] || line.en).length > 95
                          ? "lengthy"
                          : ""
                    }
                    key={turn}
                    lang={line[lang] ? languageTags[lang] : "en"}
                  >
                    {line[lang] || line.en}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="credit">
                  <strong>{chapter.title}</strong>
                </div>
                <p>{t("viewer")}</p>
              </>
            )}
          </div>
        </div>
        {v.error && (
          <button className="issue" onClick={() => go(turn, true)}>
            {t("error")}
          </button>
        )}
        {!line?.audio && (
          <a
            className="issue"
            rel="noreferrer"
            href={chapter.url}
            target="_blank"
          >
            {t("source")} <I k="arrow" />
          </a>
        )}
      </section>
      {!options.controls && !clean && line && (
        <button
          className="tap-scene"
          aria-label={
            v.waiting ? t("cancel") : v.playing ? t("pause") : t("play")
          }
          onClick={v.toggle}
        />
      )}
      {panel && (
        <Modal
          closeLabel={t("close")}
          title={panel === "scenes" ? t("conversations") : chapter.title}
          close={() => show(null)}
        >
          {panel === "scenes" &&
            all.map(({ id, title, index }) => (
              <button
                className="entry"
                key={id}
                aria-current={scene === index}
                onClick={() => chooseScene(index)}
              >
                <small>{two(index + 1)}</small>
                <span>{title}</span>
                {favorites.includes(id) && <I k="heart" />}
                <small>
                  {catalog[id]?.length
                    ? catalog[id].length + " " + t("lines")
                    : t("origin")}
                </small>
                <I k="play" />
              </button>
            ))}
          {panel === "reading" &&
            lines.map((l, i) => (
              <button
                key={i}
                className="entry transcript"
                aria-current={turn === i}
                onClick={() => {
                  go(i, false);
                  show(null);
                }}
              >
                <strong style={{ color: hues[l.who] }}>
                  {two(i + 1)} · {names[l.who]} {!l[lang] && " · EN"}
                </strong>
                <span lang={l[lang] ? languageTags[lang] : "en"}>
                  {l[lang] || l.en}
                </span>
              </button>
            ))}
          {panel === "scenes" && chapter.url && (
            <a
              className="source"
              href={chapter.url}
              target="_blank"
              rel="noreferrer"
            >
              {t("fullSource")} <I k="arrow" />
            </a>
          )}
        </Modal>
      )}
    </main>
  );
}
