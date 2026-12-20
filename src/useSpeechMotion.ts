import { useLayoutEffect, useRef, type RefObject } from "react";

// The analyser only observes the current line. The preload element stays silent.
// Keep the graph for the lifetime of this player, including restarts and seeks.
type Graph = {
  context: AudioContext;
  analyser: AnalyserNode;
  source?: MediaElementAudioSourceNode;
};

export function useSpeechMotion(
  scene: RefObject<HTMLElement | null>,
  media: RefObject<HTMLAudioElement | null>,
  revision: number,
  audible: boolean,
) {
  const audio = useRef<Graph | null>(null);
  useLayoutEffect(
    () => () => {
      const graph = audio.current;
      audio.current = null;
      graph?.source?.disconnect();
      void graph?.context.close().catch(() => {});
    },
    [],
  );

  useLayoutEffect(() => {
    const speaker = scene.current?.querySelector<HTMLElement>(".actor.current");
    const bars = scene.current?.querySelectorAll<HTMLElement>(".meter i");
    const el = media.current;
    if (!speaker || !el || !audible || !window.AudioContext) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const samples = new Float32Array(1024);
    let frame = 0,
      active = true,
      last = 0,
      level = 0;
    const clear = () => {
      cancelAnimationFrame(frame);
      level = last = 0;
      speaker.style.removeProperty("--voice");
      bars?.forEach((bar) => bar.style.removeProperty("transform"));
    };
    const tick = (now: number) => {
      const graph = audio.current;
      if (
        !graph?.source ||
        !active ||
        el.ended ||
        el.paused ||
        document.hidden ||
        reduce.matches
      )
        return clear();
      graph.analyser.getFloatTimeDomainData(samples);
      let energy = 0;
      for (const value of samples) energy += value * value;
      // Gate background noise and compress loud peaks. Compensate for the
      // media element's volume, so a quiet listening level preserves phrasing.
      const rms =
        Math.sqrt(energy / samples.length) / Math.max(0.01, el.volume);
      const signal =
        el.muted || el.seeking || !el.volume
          ? 0
          : Math.min(1, Math.log1p(Math.max(0, rms - 0.006) * 18) / 1.45);
      const dt = last ? Math.min(80, now - last) : 16;
      last = now;
      level +=
        (signal - level) * (1 - Math.exp(-dt / (signal > level ? 46 : 117)));
      speaker.style.setProperty("--voice", level.toFixed(3));
      bars?.forEach((bar, i) => {
        const emphasis = i % 2 === 0 ? signal : level;
        bar.style.transform =
          "scaleY(" + (0.32 + emphasis * 0.95).toFixed(3) + ")";
      });
      frame = requestAnimationFrame(tick);
    };
    const listen = async () => {
      if (!active || reduce.matches || el.paused) return;
      try {
        if (!audio.current) {
          const context = new AudioContext();
          const analyser = context.createAnalyser();
          analyser.fftSize = samples.length;
          audio.current = { context, analyser };
        }
        const graph = audio.current;
        const { context, analyser } = graph;
        if (context.state !== "running") await context.resume();
        // Don't redirect native playback while Web Audio is blocked.
        if (
          !active ||
          el.paused ||
          reduce.matches ||
          context.state !== "running"
        )
          return;
        if (!graph.source) {
          graph.source = context.createMediaElementSource(el);
          graph.source.connect(context.destination);
          graph.source.connect(analyser);
        }
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(tick);
      } catch {
        clear();
      }
    };
    const onMotion = () => (reduce.matches ? clear() : void listen());
    reduce.addEventListener("change", onMotion);
    el.addEventListener("playing", listen);
    void listen();
    return () => {
      active = false;
      reduce.removeEventListener("change", onMotion);
      el.removeEventListener("playing", listen);
      clear();
    };
  }, [scene, media, revision, audible]);
}
