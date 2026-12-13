"use client";
/**
 * The girl on the Skin Care loading screen: the clay-style 3D girl opens a medicube cream, rubs a little into her cheek
 * and closes it again (model, credits and sizes in public/images/CREDITS.md).
 *
 * She plays as a short animated WebP: a 3.3 s seamless loop, 15 frames a second, 640 x 640, 221 KB, rendered from the
 * 3D model with three.js (same camera, lights and tone mapping as the model's own example). Playing the model live meant
 * loading three.js, a 774 KB model and compiling its shaders on the GPU at the same time as the product wheel: she only
 * started to move as the screen left, about 4 s in, and the wheel was ready about a second later than it is now. The
 * clip needs no GPU work and starts as soon as it has downloaded.
 *
 * Her first frame (a transparent still, 37 KB) is in the server HTML, so she is there before any script runs; the clip
 * (downloaded from the page's <head>) fades in over it once it has decoded. Reduced motion: the still stays and the clip
 * is never downloaded.
 */
import { useEffect, useState } from "react";
import { preload } from "react-dom";

const STILL = "/images/skin-care-girl-3d.webp";
const CLIP = "/images/skin-care-girl.webp";

export function Girl3D() {
  const [live, setLive] = useState(false);
  // Start the download from the page's <head>, before any script runs (not with reduced motion, which keeps the still).
  preload(CLIP, { as: "image", fetchPriority: "high", media: "(prefers-reduced-motion: no-preference)" });

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains("motion") || html.classList.contains("splash")) return;
    let gone = false;
    const img = new Image();
    img.src = CLIP;
    img.decode().then(
      () => !gone && setLive(true),
      () => {}, // the still stays
    );
    return () => {
      gone = true;
    };
  }, []);

  return (
    <div className={`girl-3d${live ? " is-live" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a transparent still that must paint with the first HTML */}
      <img className="girl-3d__frame girl-3d__still" src={STILL} alt="" width={720} height={720} decoding="async" fetchPriority="high" />
      {/* eslint-disable-next-line @next/next/no-img-element -- an animated WebP, which the image optimiser would freeze */}
      {live && <img className="girl-3d__frame girl-3d__clip" src={CLIP} alt="" width={640} height={640} />}
    </div>
  );
}
