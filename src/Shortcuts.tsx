import { useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { pref, type Lang } from "./catalog";
import { translate } from "./i18n";

export const keyDefaults = {
  prevScene: "ArrowLeft",
  nextScene: "ArrowRight",
  prev: "ArrowUp",
  next: "ArrowDown",
  playPause: "Space",
  restart: "R",
  clean: "H",
  conversations: "C",
  read: "T",
  favorite: "F",
};
export type Bindings = typeof keyDefaults;
type Action = keyof Bindings;
export const actions = Object.keys(keyDefaults) as Action[];
const valid = /^(?:Shift\+)?(?:Arrow(?:Up|Down|Right|Left)|Space|[A-Z0-9])$/;

export function loadKeys() {
  const stored = pref<Bindings>("keys", keyDefaults);
  if (
    actions.every(
      (k) => typeof stored?.[k] === "string" && valid.test(stored[k]),
    ) &&
    new Set(actions.map((k) => stored[k])).size === actions.length
  )
    return stored;
  return keyDefaults;
}
export function keyName(e: KeyboardEvent) {
  if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return "";
  const key =
    e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  const name = (e.shiftKey ? "Shift+" : "") + key;
  return valid.test(name) ? name : "";
}
export function keyLabel(name: string, lang: Lang) {
  const labels: Record<string, string> = {
    ArrowUp: "↑",
    ArrowDown: "↓",
    ArrowLeft: "←",
    ArrowRight: "→",
    Space: translate(lang)("spaceKey"),
  };
  return name
    .split("+")
    .map((key) => labels[key] || key)
    .join(" + ");
}
type Props = { lang: Lang; bindings: Bindings; bind: (b: Bindings) => void };
export function Shortcuts({ lang, bindings, bind }: Props) {
  const t = translate(lang);
  const [active, select] = useState<Action | null>(null);
  const [message, say] = useState("");
  function capture(e: ReactKeyboardEvent<HTMLButtonElement>, k: Action) {
    if (k !== active || e.key === "Tab") return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") {
      select(null);
      say("");
      return;
    }
    if (e.key === "Shift" || e.repeat) return;
    const key = keyName(e.nativeEvent);
    if (!key) {
      say(t("notAllowed"));
      return;
    }
    const duplicate = actions.find(
      (other) => bindings[other] === key && other !== k,
    );
    const next = { ...bindings, [k]: key };
    if (duplicate) next[duplicate] = bindings[k];
    bind(next);
    select(null);
    say(
      duplicate
        ? t("swapped") +
            " " +
            t(duplicate) +
            " · " +
            keyLabel(next[duplicate], lang)
        : t(k) + " · " + keyLabel(key, lang),
    );
  }
  return (
    <div className="keymap">
      <p className="small">{t("shortcutHint")}</p>
      <div className="key-grid">
        {actions.map((k) => (
          <button
            className="key-row"
            key={k}
            aria-pressed={active === k}
            onClick={() => {
              select(active === k ? null : k);
              say("");
            }}
            onBlur={() => select(null)}
            onKeyDown={(e) => capture(e, k)}
          >
            <span>{t(k)}</span>
            <kbd>{active === k ? "…" : keyLabel(bindings[k], lang)}</kbd>
          </button>
        ))}
      </div>
      <div role="status" className="key-status">
        {message || (active ? t("pressKey") : t("escapeNote"))}
      </div>
      <button
        className="reset-options"
        onClick={() => {
          bind(keyDefaults);
          say(t("keysReset"));
          select(null);
        }}
      >
        {t("resetKeys")}
      </button>
    </div>
  );
}
