import { useState } from "react";
import { Shortcuts, keyLabel, type Bindings } from "./Shortcuts";
import { pref, type Lang } from "./catalog";
import { translate } from "./i18n";
import { I } from "./Graphics";
import { Tool } from "./components";

const groups = [
  "names",
  "navigation",
  "controls",
  "progress",
  "actions",
  "subtitles",
] as const;
type Switch = (typeof groups)[number] | "motion" | "autoScenes";
const maxDelay = 10;
export type Options = Record<Switch, boolean> & { sceneDelay: number };
export const defaults: Options = {
  names: true,
  navigation: true,
  controls: true,
  progress: true,
  actions: true,
  subtitles: true,
  motion: true,
  sceneDelay: 2,
  autoScenes: true,
};
export function loadOptions() {
  const stored = pref<Partial<Options>>("player", {});
  const options = { ...defaults };
  for (const k of [...groups, "motion", "autoScenes"] as const)
    if (typeof stored?.[k] === "boolean") options[k] = stored[k];
  const delay = stored?.sceneDelay;
  if (
    typeof delay === "number" &&
    Number.isInteger(delay) &&
    delay >= 0 &&
    delay <= maxDelay
  )
    options.sceneDelay = delay;
  return options;
}

type Props = {
  lang: Lang;
  bindings: Bindings;
  bind: (b: Bindings) => void;
  options: Options;
  update: (next: Options) => void;
  vol: number;
  setVolume: (v: number) => void;
  mute: () => void;
  record?: (restart: boolean) => void;
};

export function Settings({
  lang,
  bindings,
  bind,
  options,
  update,
  vol,
  setVolume,
  mute,
  record,
}: Props) {
  const t = translate(lang);
  const [keys, showKeys] = useState(false);
  function toggle(k: Switch) {
    return (
      <button
        key={k}
        className="toggle"
        role="switch"
        aria-checked={options[k]}
        onClick={() => update({ ...options, [k]: !options[k] })}
      >
        {t(k)}
        <i aria-hidden="true" />
      </button>
    );
  }
  return (
    <>
      <div className="settings-tabs">
        <button aria-pressed={!keys} onClick={() => showKeys(false)}>
          {t("general")}
        </button>
        <button aria-pressed={keys} onClick={() => showKeys(true)}>
          {t("shortcuts")}
        </button>
      </div>
      {keys ? (
        <Shortcuts {...{ lang, bindings, bind }} />
      ) : (
        <div className="preferences">
          <section>
            <h3>{t("sound")}</h3>
            <div className="adjust">
              <Tool
                icon={vol ? "sound" : "mute"}
                action={mute}
                label={vol ? t("mute") : t("unmute")}
              />
              <input
                type="range"
                min="0"
                max="100"
                aria-label={t("volume")}
                value={Math.round(vol * 100)}
                onChange={(e) => setVolume(+e.target.value / 100)}
              />
              <span>{Math.round(vol * 100)}%</span>
            </div>
            <h3>{t("animation")}</h3>
            {toggle("motion")}
            {record && (
              <>
                <h3>{t("record")}</h3>
                <p className="small">
                  {t("recordHint")
                    .replace("{hide}", keyLabel(bindings.clean, lang))
                    .replace("{play}", keyLabel(bindings.playPause, lang))}
                </p>
                <button className="clean-view" onClick={() => record(false)}>
                  {t("clean")}
                </button>
                <button className="record-start" onClick={() => record(true)}>
                  <I k="play" />
                  {t("recordStart")}
                </button>
              </>
            )}
          </section>
          <section>
            <h3>{t("advanceTitle")}</h3>
            {toggle("autoScenes")}
            <label className="adjust scene-delay">
              {t("delayLabel")}
              <input
                type="range"
                min={0}
                max={maxDelay}
                step={1}
                disabled={!options.autoScenes}
                aria-label={t("delayLabel")}
                aria-valuetext={options.sceneDelay + " s"}
                value={options.sceneDelay}
                onChange={(e) =>
                  update({
                    ...options,
                    sceneDelay: e.currentTarget.valueAsNumber,
                  })
                }
              />
              <span>{options.sceneDelay} s</span>
            </label>
            <h3>{t("elements")}</h3>
            {groups.map(toggle)}
            <button
              className="reset-options"
              onClick={() =>
                update({
                  ...options,
                  ...Object.fromEntries(groups.map((key) => [key, true])),
                  motion: true,
                })
              }
            >
              {t("resetOptions")}
            </button>
          </section>
        </div>
      )}
    </>
  );
}
