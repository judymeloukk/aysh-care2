"use client";
import Image from "next/image";
import { useEffect, useState } from "react";

const SLIDES = [
  { src: "/images/home/hero-1.jpg", alt: "A pharmacist reaching for a box of medicine on a shelf" },
  { src: "/images/home/hero-2.jpg", alt: "A pharmacist showing a customer a pill bottle at the counter" },
  { src: "/images/home/hero-3.jpg", alt: "A smiling pharmacist in a white coat holding a pill bottle" },
];

/** Wide hero photo that crossfades every ~3 s (reference: ~800 ms fade, 3–4 photos). Paused for reduced motion. */
export function HeroSlides() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % SLIDES.length), 3200);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="hero__slides" role="img" aria-label={SLIDES[active].alt}>
      {SLIDES.map((s, i) => (
        <Image
          key={s.src}
          src={s.src}
          alt=""
          fill
          sizes="(max-width: 991px) 100vw, 545px"
          priority={i === 0}
          data-active={i === active}
        />
      ))}
    </div>
  );
}
