"use client";
/**
 * The girl on the Skin Care loading screen, live in 3D (components/skin-care/girl-scene.ts; model, credits and sizes in
 * public/images/CREDITS.md).
 *
 * Her first frame (a transparent still, 37 KB) is in the server HTML, so she is there before any script runs. The model
 * download starts as soon as the page is interactive, in parallel with three.js itself; when the model is ready the live
 * view takes over from the still at the same frame and plays the 22 s loop at the screen's refresh rate.
 *  - Reduced motion, no WebGL, or the model fails to load: the still stays. Without WebGL nothing more is downloaded
 *    (the page then shows the products as a grid and this screen leaves after a second, too soon for a video).
 *  - Under the opening splash (first visit in a tab) the loading screen is hidden, so nothing is downloaded either.
 */
import { useEffect, useRef, useState } from "react";

const STILL = "/images/skin-care-girl-3d.webp";
const MODEL = "/models/skin-care/girl-loading.glb";

/** True when the browser can give a WebGL context (checked on a throwaway canvas, before anything is downloaded). */
function hasWebGL() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2") ?? document.createElement("canvas").getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

export function Girl3D() {
  const [live, setLive] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains("motion") || html.classList.contains("splash") || !hasWebGL()) return;

    let disposed = false;
    let stopScene: (() => void) | null = null;
    const abort = new AbortController();
    const model = fetch(MODEL, { signal: abort.signal }).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${MODEL}`);
      return r.arrayBuffer();
    });
    model.catch(() => {}); // handled below; avoids an unhandled rejection when the screen leaves first

    (async () => {
      try {
        const { GirlScene } = await import("./girl-scene");
        if (disposed || !canvas.current || !box.current) return;
        const scene = GirlScene.create(canvas.current);
        if (!scene) return;
        const stage = box.current;
        const ro = new ResizeObserver(([entry]) => scene.resize(entry.contentRect.width, entry.contentRect.height));
        const onVisibility = () => (document.visibilityState === "visible" ? scene.start() : scene.stop());
        stopScene = () => {
          ro.disconnect();
          document.removeEventListener("visibilitychange", onVisibility);
          scene.dispose();
        };
        const rect = stage.getBoundingClientRect();
        scene.resize(rect.width, rect.height);
        await scene.load(await model);
        if (disposed) return;
        ro.observe(stage);
        document.addEventListener("visibilitychange", onVisibility);
        onVisibility();
        setLive(true);
      } catch (err) {
        if (disposed) return;
        console.error("Skin care loading girl: 3D view unavailable", err);
        stopScene?.();
        stopScene = null;
      }
    })();

    return () => {
      disposed = true;
      abort.abort();
      stopScene?.();
    };
  }, []);

  return (
    <div ref={box} className={`girl-3d${live ? " is-live" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a transparent still that must paint with the first HTML */}
      <img className="girl-3d__frame girl-3d__still" src={STILL} alt="" width={720} height={720} decoding="async" fetchPriority="high" />
      <canvas ref={canvas} className="girl-3d__canvas" aria-hidden="true" />
    </div>
  );
}
