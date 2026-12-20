import { useLayoutEffect, useState, type CSSProperties } from "react";
import { heroNames } from "./i18n";
import { art, type Hero, type Lang } from "./catalog";
import { Signature, City } from "./Graphics";

export const standalone = document.documentElement.dataset.archive === "web";
type Artwork = "poster" | "name" | "card";

function wikiAsset(hero: Hero, kind: Artwork, lang: Lang = "en") {
  if (kind === "name" && lang !== "en")
    return "./wiki/" + hero + "-name-" + lang + ".svg";
  const ext = kind === "name" ? "svg" : standalone ? "webp" : "png";
  return "./wiki/" + hero + "-" + kind + "." + ext;
}

// Keep the current illustration and lettering together while both replacements
// decode. A response for an earlier hover must never displace the final choice.
export function usePreviewHero(focus: Hero, enabled: boolean, lang: Lang) {
  const [shown, show] = useState(focus);
  useLayoutEffect(() => {
    if (shown === focus) return;
    if (!enabled) {
      show(focus);
      return;
    }
    let current = true;
    const pending = (["poster", "name"] as const).map((kind) => {
      const img = new Image();
      img.fetchPriority = "high";
      img.src = wikiAsset(focus, kind, lang);
      return img;
    });
    Promise.allSettled(pending.map((img) => img.decode())).then(() => {
      if (current) show(focus);
    });
    return () => {
      current = false;
      for (const img of pending) if (!img.complete) img.removeAttribute("src");
    };
  }, [focus, shown, enabled, lang]);
  return enabled ? shown : focus;
}

export function WikiImage({
  hero,
  kind,
  lang = "en",
}: {
  hero: Hero;
  kind: Artwork;
  lang?: Lang;
}) {
  const [failed, fail] = useState<Hero | null>(null);
  // Only use the studio copy if a local file is actually missing or broken.
  if (failed === hero) {
    if (kind === "name")
      return <Signature hero={hero} label={heroNames[lang][hero]} />;
    if (standalone) return <span className="sr">{heroNames[lang][hero]}</span>;
    if (kind === "card")
      return <img src={art(hero, "card")} draggable={false} alt="" />;
    return (
      <>
        <div className="offline-setting">
          <City />
        </div>
        <img className="visible" src={art(hero)} draggable={false} alt="" />
      </>
    );
  }
  return (
    <img
      key={hero}
      className={"wiki-" + kind}
      src={wikiAsset(hero, kind, lang)}
      draggable={false}
      alt={kind === "name" ? heroNames[lang][hero] : ""}
      decoding={kind === "card" ? "async" : "sync"}
      fetchPriority={kind === "poster" ? "high" : "auto"}
      onLoad={(e) => {
        e.currentTarget.dataset.ready = "true";
      }}
      onError={() => fail(hero)}
    />
  );
}

// The transition lights, rays and orbit are independent of the still artwork.
const ticks = Array.from({ length: 120 }, (_, i) => {
  const a = (i * Math.PI) / 60,
    x = Math.cos(a),
    y = Math.sin(a),
    r = i % 5 === 0 ? 475 : 330 + Math.floor((i * 37) % 80);
  const path = (d: number) => (x * d).toFixed(2) + " " + (y * d).toFixed(2);
  return "M" + path(277) + "L" + path(r);
}).join("");
export function Compass() {
  return (
    <svg
      className="compass"
      viewBox="-500 -500 1000 1000"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      <g className="rim" strokeWidth="1.8">
        <path d={ticks} />
        <circle r="277" strokeWidth="3" />
        <circle r="269" strokeWidth=".9" />
        <path
          d="M-480 277 0-554 480 277Z M-480-277 0 554 480-277Z"
          strokeWidth="2.4"
        />
        {Array.from({ length: 12 }, (_, i) => (
          <g key={i} transform={"rotate(" + i * 30 + ")"}>
            <circle
              cx="0"
              cy="-277"
              r={i % 2 === 0 ? 12 : 6}
              fill="#101215"
              strokeWidth="3"
            />
            <path d="M0-297V-333M-3-318H3M0-262V-246" />
          </g>
        ))}
      </g>
    </svg>
  );
}

const embers = Array.from(
  { length: 27 },
  (_, i) =>
    ({
      left: ((i * 31.33 + 12) % 96) + "%",
      top: 11 + ((i * 37.75) % 83) + "%",
      animationDelay: -((i * 391) % 6300) + "ms",
      animationDuration: 4.7 + ((i * 5.13) % 5) + "s",
      "--drift": -7 + ((i * 23) % 16) + "vw",
      "--unit": (i % 5 === 1 ? 5 : i % 3 === 0 ? 3 : 2) + "px",
    }) as CSSProperties,
);

export function PortraitStage({ hero }: { hero: Hero }) {
  return (
    <div className={"poster " + hero} aria-hidden="true">
      <div className="scene-beams">
        <i />
        <i />
        <i />
      </div>
      <WikiImage key={hero} hero={hero} kind="poster" />
      <div className="atmosphere">
        <div className="light-column" />
        <div className="dust">
          {embers.map((style, i) => (
            <i key={i} style={style} />
          ))}
        </div>
        <div key={hero} className="reveal-light" />
      </div>
    </div>
  );
}
export function HeroName({ hero, lang }: { hero: Hero; lang: Lang }) {
  return (
    <div className="hero-name">
      <WikiImage key={lang} hero={hero} kind="name" lang={lang} />
    </div>
  );
}
