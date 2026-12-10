"use client";
import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { SPLASH_DONE } from "@/components/site/splash";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Home choreography, timed from the reference recording:
 *  - load: badge, headline lines, sub and buttons fade up with a blur clearing (~600 ms, 80 ms stagger), then the
 *    collage tiles scale 0.96 → 1 one after another (~700 ms, 120 ms stagger), stats last. Replays on every full load.
 *    While the opening splash is up, the load sequence waits and starts as the splash fades.
 *  - scroll: sections fade up 32 px; the sky photo rises slower than its heading (light parallax); the chat bubbles in
 *    the bento card appear one by one.
 * Start states live in CSS (`.motion …`) so the server render never flashes. Reduced motion: no `.motion` class, so
 * everything is already in place and this component does nothing.
 */
export function HomeMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!document.documentElement.classList.contains("motion")) return;

      // A reload starts at the top so the hero sequence plays again (the reference demo reloads to show it).
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      if (nav?.type === "reload" && !window.location.hash) window.scrollTo(0, 0);

      // Wait behind the opening splash, if it is showing, so the hero plays when it can be seen.
      const splashing = document.documentElement.classList.contains("splash");
      const intro = gsap.timeline({ defaults: { ease: "power2.out" }, delay: 0.15, paused: splashing });
      const startIntro = () => intro.play();
      if (splashing) window.addEventListener(SPLASH_DONE, startIntro, { once: true });
      intro
        // End on an inline `filter: none` (clearing it would let the CSS start state blur the text again).
        .to("[data-hero=text]", {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 0.6,
          stagger: 0.08,
          onComplete() {
            for (const el of this.targets() as HTMLElement[]) el.style.filter = "none";
          },
        })
        .to("[data-hero=tile]", { opacity: 1, scale: 1, duration: 0.7, stagger: 0.12, ease: "power3.out" }, 0.45)
        .to("[data-hero=stat]", { opacity: 1, y: 0, scale: 1, duration: 0.6, stagger: 0.12, ease: "back.out(1.4)" }, ">-0.3");

      // Fade-up reveals. An IntersectionObserver reports elements that are already in view as soon as it starts, so
      // it does not depend on a scroll event (ScrollTrigger missed restored scroll positions here).
      const io = new IntersectionObserver(
        (entries) => {
          const shown = entries.filter((e) => e.isIntersecting).map((e) => e.target);
          if (!shown.length) return;
          shown.forEach((el) => io.unobserve(el));
          gsap.to(shown, { opacity: 1, y: 0, duration: 0.75, stagger: 0.08, ease: "power2.out", overwrite: true });
        },
        { rootMargin: "0px 0px -12% 0px" },
      );
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => io.observe(el));

      const sky = root.current?.querySelector("[data-sky]");
      if (sky) {
        gsap.fromTo("[data-sky-head]", { y: 70 }, { y: 0, ease: "none", scrollTrigger: { trigger: sky, start: "top bottom", end: "center center", scrub: true } });
        gsap.fromTo("[data-sky-photo]", { y: 160 }, { y: 0, ease: "none", scrollTrigger: { trigger: sky, start: "top bottom", end: "bottom bottom", scrub: true } });
      }

      gsap
        .timeline({ scrollTrigger: { trigger: "[data-chat]", start: "top 70%", once: true }, delay: 0.3 })
        .to("[data-bubble]", { opacity: 1, y: 0, scale: 1, duration: 0.4, stagger: 0.25, ease: "back.out(1.6)" });

      // Re-measure once layout has settled: after a reload the browser restores the scroll position, and `load` has
      // often fired before hydration, so waiting only for it would leave sections in view hidden until the first scroll.
      // Sections the visitor has already scrolled past (e.g. opened at #delivery) appear without animating.
      const refresh = () => {
        ScrollTrigger.refresh();
        const above = gsap.utils
          .toArray<HTMLElement>("[data-reveal]")
          .filter((el) => Number(gsap.getProperty(el, "opacity")) === 0 && el.getBoundingClientRect().bottom < 0);
        if (above.length) gsap.set(above, { opacity: 1, y: 0 });
      };
      const raf = requestAnimationFrame(refresh);
      const late = window.setTimeout(refresh, 400);
      if (document.readyState !== "complete") window.addEventListener("load", refresh, { once: true });
      return () => {
        window.removeEventListener(SPLASH_DONE, startIntro);
        io.disconnect();
        cancelAnimationFrame(raf);
        window.clearTimeout(late);
        window.removeEventListener("load", refresh);
      };
    },
    { scope: root },
  );

  return (
    <main id="main" ref={root}>
      {children}
    </main>
  );
}
