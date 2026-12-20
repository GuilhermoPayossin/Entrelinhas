import { useEffect, useRef, useState, useLayoutEffect } from "react";
import type { Line } from "./catalog";

// One media element owns playback. A different session invalidates outstanding
// play promises and event handlers, including rapid seeks between conversations.
export function useVoice(
  lines: Line[],
  initial: number,
  auto: boolean,
  volume: number,
  advance: {
    sceneDelay: number;
    scene: boolean;
    blocked: boolean;
    nextScene: () => void;
  },
) {
  const ref = useRef<HTMLAudioElement>(null);
  const next = useRef<HTMLAudioElement>(null);
  const [turn, setTurn] = useState(
    Math.min(initial, Math.max(lines.length - 1, 0)),
  );
  const [playing, setPlaying] = useState(auto);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const [revision, restart] = useState(0);
  const progress = useRef<HTMLSpanElement>(null);
  const line = lines[turn];
  const want = useRef(auto);
  const [seconds, setSeconds] = useState(0);
  const pending = useRef(0);
  const current = useRef(advance);
  const ended = useRef(false);
  function cancel() {
    window.clearTimeout(pending.current);
    pending.current = 0;
    setSeconds(0);
  }
  useLayoutEffect(() => {
    current.current = advance;
    if (seconds > 0 && (advance.blocked || !advance.scene)) pause();
  }, [advance, seconds]);
  const session = useRef(0);

  function countDown(s: number) {
    const deadline = performance.now() + current.current.sceneDelay * 1000;
    setPlaying(false);
    function tick() {
      if (session.current !== s) return;
      const { blocked, scene, nextScene } = current.current;
      if (!want.current || document.hidden || blocked || !scene) {
        pause();
        return;
      }
      // Recalculate from a fixed deadline even if a timer fires late.
      const ms = deadline - performance.now();
      if (ms <= 0) {
        cancel();
        nextScene();
        return;
      }
      const remaining = Math.ceil(ms / 1000);
      setSeconds(remaining);
      pending.current = window.setTimeout(
        tick,
        Math.ceil(ms - (remaining - 1) * 1000),
      );
    }
    tick();
  }

  function go(t: number, play = want.current) {
    cancel();
    ended.current = false;
    want.current = play;
    setDone(false);
    setError(false);
    setPlaying(play);
    setTurn(t);
    restart((i) => i + 1);
  }
  const play = (el: HTMLAudioElement, s: number) => {
    void el.play().catch((e) => {
      if (session.current !== s || e.name === "AbortError" || !want.current)
        return;
      want.current = false;
      setPlaying(false);
      if (e.name !== "NotAllowedError") setError(true);
    });
  };
  function pause() {
    cancel();
    want.current = false;
    ref.current?.pause();
    setPlaying(false);
  }
  function toggle() {
    const el = ref.current;
    if (!el || !line?.audio) return;
    if (want.current) return pause();
    if (done || error) return go(done ? 0 : turn, true);
    if (ended.current) return go(turn + 1, true);
    want.current = true;
    setPlaying(true);
    play(el, session.current);
  }
  useLayoutEffect(() => {
    if (ref.current) ref.current.volume = volume;
  }, [volume]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !line) return;
    const s = ++session.current;
    // Read the media clock and paint just the active segment. Never estimate
    // elapsed time while the browser is buffering or seeking.
    let frame = 0;
    const paint = () => {
      if (session.current !== s || !progress.current) return;
      const ratio = el.ended
        ? 1
        : el.duration > 0
          ? Math.min(1, Math.max(0, el.currentTime / el.duration))
          : 0;
      progress.current.style.transform = "scaleX(" + ratio + ")";
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      paint();
    };
    const tick = () => {
      paint();
      if (!el.paused && !el.ended && session.current === s)
        frame = requestAnimationFrame(tick);
    };
    if (progress.current) progress.current.style.transform = "scaleX(0)";
    if (!line.audio) {
      pause();
      return;
    }
    el.src = line.audio;
    el.playbackRate = 1;
    el.onplaying = () => {
      cancelAnimationFrame(frame);
      tick();
    };
    el.onpause = el.onwaiting = stop;
    el.onloadedmetadata = el.onseeked = el.ontimeupdate = paint;
    el.onended = () => {
      if (session.current !== s || !el.ended) return;
      if (ended.current) return;
      stop();
      ended.current = true;
      // Keep the original cadence. The clips already include the actors' pauses.
      if (turn < lines.length - 1) {
        if (want.current && !document.hidden) go(turn + 1);
        else pause();
        return;
      }
      setDone(true);
      countDown(s);
    };
    el.onerror = () => {
      if (session.current === s && el.error) {
        pause();
        setError(true);
      }
    };

    if (want.current) play(el, s);
    return () => {
      ++session.current;
      window.clearTimeout(pending.current);
      el.onended = null;
      el.onerror = null;
      cancelAnimationFrame(frame);
      el.onpause =
        el.onwaiting =
        el.onplaying =
        el.onloadedmetadata =
        el.onseeked =
        el.ontimeupdate =
          null;
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [line, revision]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  return {
    ref,
    next,
    turn,
    playing,
    waiting: seconds > 0,
    seconds,
    revision,
    done,
    error,
    line,
    progress,
    go,
    toggle,
    pause,
  };
}
