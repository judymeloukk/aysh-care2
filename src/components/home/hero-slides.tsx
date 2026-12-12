"use client";
import Image from "next/image";
import { useEffect, useState } from "react";

// `pos` keeps faces in frame when the wide tile crops the photo.
const SLIDES = [
  { src: "/images/home/pharmacist-advice.webp", alt: "A pharmacist explaining a medicine box to a customer at the counter", pos: "center 28%" },
  { src: "/images/home/hero-1.jpg", alt: "A pharmacist reaching for a box of medicine on a shelf", pos: "center 30%" },
  { src: "/images/home/shelf-check.webp", alt: "A pharmacist in a white coat checking the shelves of medicine", pos: "center 30%" },
];

/** Wide hero photo that crossfades every ~3 s (reference: ~800 ms fade, 3–4 photos) with a slow settle-in zoom. Paused for reduced motion. */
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
          style={{ objectPosition: s.pos }}
          data-active={i === active}
        />
      ))}
    </div>
  );
}
