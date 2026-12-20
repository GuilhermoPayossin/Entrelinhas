import type { Hero } from "./catalog";
import { names } from "./catalog";
export function Emblem() {
  return (
    <svg viewBox="0 0 95 44" fill="currentColor" aria-hidden="true">
      <path
        id="wing"
        d="M1 8h22l9 9H14Q6 17 1 8Zm8 12h17l8 6H21q-9 0-12-6Zm11 9h14l4 2-9 3Z"
      />
      <use href="#wing" transform="translate(95) scale(-1 1)" />
      <path d="M47 0l3 11c8 0 15 6 21 11-6 3-13 10-21 10l-3 12-3-12c-8 0-15-7-21-10 6-5 13-11 21-11Z" />
      <ellipse cx="47" cy="21.5" rx="15.5" ry="8.3" fill="#101715" />
      <circle cx="47" cy="21.5" r="6.3" />
      <circle cx="50" cy="19" r="2" fill="#101715" />
    </svg>
  );
}
const shapes = {
  gear: (
    <>
      <path d="M10 2h4l.6 2.3 2 .9 2.1-1.3 2.8 2.8-1.3 2.1.9 2L23 11v2l-1.9.2-.9 2 1.3 2.1-2.8 2.8-2.1-1.3-2 .9L14 22h-4l-.6-2.3-2-.9-2.1 1.3-2.8-2.8 1.3-2.1-.9-2L1 13v-2l1.9-.2.9-2-1.3-2.1 2.8-2.8 2.1 1.3 2-.9Z" />
      <circle cx="12" cy="12" r="3.4" />
    </>
  ),
  left: <path d="m15 5-7 7 7 7" />,
  right: <path d="m9 5 7 7-7 7" />,
  star: (
    <path
      fill="currentColor"
      stroke="none"
      d="m12 0 1.5 8 6-4-4 6L24 12l-8.5 1.5 4 6-6-4L12 24l-1.5-8.5-6 4 4-6L0 12l8.5-2-4-6 6 4Z"
    />
  ),
  back: <path d="M20 12H4m7-7-7 7 7 7" />,
  swap: <path d="M3 8h17l-5-5m6 13H4l5 5" />,
  down: <path d="m6 9 6 6 6-6" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  repeat: <path d="M4 6v5h5m-5 0a8 8 0 1 1 1.7 6" />,
  shuffle: (
    <path d="M3 6h2q3 0 7 6t7 6h2m-4-4 4 4-4 4M3 18h2q2 0 4-3m6-6q2-3 4-3h2m-4-4 4 4-4 4" />
  ),
  sound: (
    <>
      <path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor" />
      <path d="M15.5 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" />
    </>
  ),
  mute: <path d="M3 9h4l5-5v16l-5-5H3Zm13 1 5 5m0-5-5 5" />,
  heart: <path d="M12 21 3.6 12.5C-2 6 6 0 12 6c6-6 14 0 8.4 6.5Z" />,
  text: <path d="M3 4h18v13H9l-5 4v-4H3Zm4 5h10M7 13h6" />,
  chain: (
    <path d="m8 11-3 3a4 4 0 0 0 5.7 5.7l3.3-3.3M16 13l3-3a4 4 0 0 0-5.7-5.7L10 7.6m-2 8 8-8" />
  ),
  play: <path fill="currentColor" d="m6 4 13 8-13 8Z" />,
  pause: <path strokeWidth="5" strokeLinecap="butt" d="M8 4v16m8-16v16" />,
  prev: <path fill="currentColor" d="M19 5 8 12l11 7ZM5 5v14" />,
  next: <path fill="currentColor" d="m5 5 11 7-11 7ZM19 5v14" />,
  arrow: <path d="m6 18 12-12M7 6h11v11" />,
  book: (
    <>
      <path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1ZM12 6v14" />
    </>
  ),
};
export type IconName = keyof typeof shapes;
export function I({ k }: { k: IconName }) {
  return (
    <svg
      className={"icon " + k}
      aria-hidden="true"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {shapes[k]}
    </svg>
  );
}
export function Signature({
  hero,
  label = names[hero],
}: {
  hero: Hero;
  label?: string;
}) {
  return (
    <div
      className={"signature " + hero}
      style={
        {
          "--size": Math.min(21, 128 / label.length) + "cqw",
        } as React.CSSProperties
      }
    >
      <div className="letter">{label}</div>
      <svg viewBox="0 0 440 54" aria-hidden="true" fill="currentColor">
        {hero === "geist" ? (
          <path d="M4 46Q79 5 279 13C385 18 424 6 414 46c-3-34-105-21-146-24Q126 15 4 46ZM94 32q-19 14 32 8t132-14C125 48 72 60 94 32Z" />
        ) : (
          <>
            <path d="M0 20 196 16l8 5-8 5Zm440 0-196-4-8 5 8 5Z" />
            <path d="m220 4 5 12 12 5-12 4-5 12-5-12-12-4 12-5Z" />
          </>
        )}
      </svg>
    </div>
  );
}
export function City() {
  return (
    <svg
      viewBox="0 0 700 520"
      preserveAspectRatio="xMidYMax slice"
      className="city"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="windows"
          x="0"
          y="0"
          width="17"
          height="30"
          patternUnits="userSpaceOnUse"
        >
          <path fill="#f4c982" d="M1 1h2v7H1zm9 16h2v6h-2z" opacity=".45" />
        </pattern>
        <path
          id="sky"
          d="M0 506V211h45v21h26v95h8V175h8v-13h24v13h9v101h14v-65h35v-40h16v40h10v89h16v-32h12v-92h18v-13h26v142h7v-64h39v-20h8v-60h11v-30h7v-25h7l4-56 4 56h7v25h7v30h11v60h8v91h22V202h18v-22h6v-10h12v10h6v22h6v39h15v-75h8v-12h26v61h13v111h30V160h9v-12h25v12h11v99h23v-54h23v-23h29v95h21v-57h25v286Z"
        />
      </defs>
      <circle cx="350" cy="206" r="121" fill="#ffd38b" opacity=".33" />
      <use href="#sky" fill="#222d2b" opacity=".82" />
      <use href="#sky" fill="url(#windows)" />
      <g stroke="#111e1e" fill="none">
        <path strokeWidth="8" d="M0 220Q300 437 700 294" />
        <path d="M0 100Q340 474 700 236M0 85Q300 437 700 232" />
        <path strokeWidth="4" d="M254 400V251m192 173V298" />
      </g>
    </svg>
  );
}
