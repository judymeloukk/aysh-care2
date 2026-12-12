"use client";
/**
 * The girl on the Skin Care loading screen, cut out of the team's clip (BiRefNet matting, edges cleaned of the white
 * background, 60 fps, 2x; see public/images/CREDITS.md). Transparent video does not play the same way everywhere, so
 * there are three files:
 *  - skin-care-girl.webm          912 x 1680, VP9 with transparency: Chrome, Edge and Firefox on wide screens;
 *  - skin-care-girl-sm.webm       684 x 1260, the same for phones;
 *  - skin-care-girl-stacked.mp4   684 x 2520, H.264 with the picture on top and its transparency below, for Safari and
 *                                 every iPhone or iPad browser (they cannot show WebM transparency): a small WebGL
 *                                 shader puts the two halves back together on a canvas.
 *
 * The WebM video is in the server HTML with autoplay, so it starts loading and playing with the page, before any script
 * runs (the loading screen is often up for only a second or two); its transparent first frame (skin-care-girl.webp) is
 * the poster until then. Safari is marked `html.webkit` by the head script in app/layout.tsx: there the WebM video is
 * hidden and the same still shows until the stacked video plays on the canvas. Reduced motion, no WebGL: the still only.
 */
import { useEffect, useRef, useState } from "react";

type Mode = "webm" | "stacked" | "off";

const STILL = "/images/skin-care-girl.webp";

const VERT = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `precision mediump float; uniform sampler2D t; varying vec2 uv;
void main() {
  vec3 c = texture2D(t, vec2(uv.x, uv.y * 0.5)).rgb;
  float a = texture2D(t, vec2(uv.x, 0.5 + uv.y * 0.5)).r;
  gl_FragColor = vec4(c * a, a);
}`;

/** Draws the stacked video on the canvas at every new video frame; returns a stop function, or null without WebGL. */
function drawStacked(video: HTMLVideoElement, canvas: HTMLCanvasElement, onFirstFrame: () => void) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // Redrawn on every screen refresh where the video has moved on (frame callbacks are not relied on: the source video
  // is a hidden 1 px element, for which a browser may not report frames).
  let alive = true;
  let first = true;
  let handle = 0;
  let lastTime = -1;
  const draw = () => {
    if (!alive) return;
    if (video.readyState >= 2 && video.videoWidth && video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      const w = video.videoWidth;
      const h = video.videoHeight / 2;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (first) {
        first = false;
        onFirstFrame();
      }
    }
    handle = requestAnimationFrame(draw);
  };
  draw();
  return () => {
    alive = false;
    cancelAnimationFrame(handle);
  };
}

export function GirlClip({ playing }: { playing: boolean }) {
  // "webm" matches the server HTML; the browser may then switch to the stacked video (Safari) or to the still only.
  const [mode, setMode] = useState<Mode>("webm");
  const [shown, setShown] = useState(false); // the stacked video is on the canvas
  const webm = useRef<HTMLVideoElement>(null);
  const stacked = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    let next: Mode = "webm";
    if (!html.classList.contains("motion")) next = "off"; // reduced motion: the still only
    else if (html.classList.contains("splash")) next = "off"; // the loading screen is skipped under the opening splash
    else if (html.classList.contains("webkit")) next = "stacked";
    if (next === "webm") return;
    webm.current?.pause();
    const id = requestAnimationFrame(() => setMode(next));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (mode !== "stacked" || !stacked.current || !canvas.current) return;
    const stop = drawStacked(stacked.current, canvas.current, () => setShown(true));
    if (!stop) {
      // No WebGL: keep the still.
      stacked.current.pause();
      return;
    }
    return stop;
  }, [mode]);

  useEffect(() => {
    const v = mode === "webm" ? webm.current : mode === "stacked" ? stacked.current : null;
    if (!v) return;
    if (playing) v.play().catch(() => {});
    else v.pause();
  }, [playing, mode]);

  return (
    <div className={`girl-clip girl-clip--${mode}${shown ? " is-playing" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a transparent still that must paint with the first HTML */}
      <img className="girl-clip__still" src={STILL} alt="" width={684} height={1260} decoding="async" />
      {mode === "webm" && (
        <video ref={webm} className="girl-clip__media girl-clip__webm" poster={STILL} autoPlay muted loop playsInline preload="auto" aria-hidden="true">
          <source src="/videos/skin-care-girl-sm.webm" type="video/webm" media="(max-width: 767.98px)" />
          <source src="/videos/skin-care-girl.webm" type="video/webm" />
        </video>
      )}
      {mode === "stacked" && (
        <>
          <video ref={stacked} className="girl-clip__source" src="/videos/skin-care-girl-stacked.mp4" autoPlay muted loop playsInline preload="auto" aria-hidden="true" />
          <canvas ref={canvas} className="girl-clip__media" aria-hidden="true" />
        </>
      )}
    </div>
  );
}
