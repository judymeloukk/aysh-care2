/**
 * Christmas ornaments for the opening splash, drawn to match the team's reference clip: gold glitter outlines of round
 * baubles with diagonal stripes, hanging on thin glittering strings. They drop in from the top, overshoot below their
 * resting point and spring back, sway gently, and break into horizontal streaks with two shooting sparks as the splash
 * ends. Static SVG only: every movement is a CSS transform or opacity animation in _splash.scss, so it stays smooth while
 * the page loads. Shown only while CHRISTMAS (config/season.ts) is on.
 */
import type { CSSProperties } from "react";

/** Deterministic pseudo-random numbers, so the server and client render the same glitter. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const R = 44; // bauble radius in the 100 x 112 viewBox; centre (50, 62)
const CX = 50;
const CY = 62;

export function Bauble({ seed }: { seed: number }) {
  const rnd = random(seed);
  // Glitter specks scattered along the diagonal stripes (-35°), inside the circle.
  const specks: { x: number; y: number; r: number; o: number }[] = [];
  const stripes = [-26, -6, 14, 32];
  for (const offset of stripes)
    for (let i = 0; i < 48; i++) {
      const along = (rnd() - 0.5) * 2 * R;
      const across = offset + (rnd() - 0.5) * 7;
      const a = (-35 * Math.PI) / 180;
      const x = CX + along * Math.cos(a) - across * Math.sin(a);
      const y = CY + along * Math.sin(a) + across * Math.cos(a);
      if ((x - CX) ** 2 + (y - CY) ** 2 < (R - 3) ** 2) specks.push({ x, y, r: 0.35 + rnd() * 0.75, o: 0.35 + rnd() * 0.65 });
    }
  // Dense glitter on the outline, slightly scattered either side of it.
  for (let i = 0; i < 170; i++) {
    const a = rnd() * Math.PI * 2;
    const r = R + (rnd() - 0.5) * 3.2;
    specks.push({ x: CX + r * Math.cos(a), y: CY + r * Math.sin(a), r: 0.3 + rnd() * 0.8, o: 0.4 + rnd() * 0.6 });
  }
  const id = `orn-${seed}`;
  return (
    <svg className="orn__bauble" viewBox="0 0 100 112" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1c4" />
          <stop offset="0.45" stopColor="#f1c96a" />
          <stop offset="1" stopColor="#b98a35" />
        </linearGradient>
        <clipPath id={`${id}-c`}>
          <circle cx={CX} cy={CY} r={R - 1.5} />
        </clipPath>
      </defs>
      {/* cap and hanging loop */}
      <circle cx="50" cy="8" r="3" fill="none" stroke={`url(#${id}-g)`} strokeWidth="1" />
      <rect x="43" y="11" width="14" height="8" rx="1.5" fill="none" stroke={`url(#${id}-g)`} strokeWidth="1.2" strokeDasharray="0.1 1.6" strokeLinecap="round" />
      {/* the outline: a faint line with dense glitter dots on it */}
      <circle cx={CX} cy={CY} r={R} fill="none" stroke={`url(#${id}-g)`} strokeWidth="0.7" opacity="0.55" />
      <circle cx={CX} cy={CY} r={R} fill="none" stroke={`url(#${id}-g)`} strokeWidth="2.2" strokeDasharray="0.1 2.4" strokeLinecap="round" />
      {/* diagonal stripes */}
      <g clipPath={`url(#${id}-c)`} stroke={`url(#${id}-g)`} fill="none" strokeLinecap="round" transform={`rotate(-35 ${CX} ${CY})`}>
        {stripes.map((o) => (
          <g key={o}>
            <line x1={CX - R} y1={CY + o - 3} x2={CX + R} y2={CY + o - 3} strokeWidth="1.5" strokeDasharray="0.1 2.2" />
            <line x1={CX - R} y1={CY + o + 3} x2={CX + R} y2={CY + o + 3} strokeWidth="1.5" strokeDasharray="0.1 2.2" />
          </g>
        ))}
      </g>
      <g fill="#ffe7a8">
        {specks.map((s, i) => (
          <circle key={i} cx={s.x.toFixed(2)} cy={s.y.toFixed(2)} r={s.r.toFixed(2)} opacity={s.o.toFixed(2)} />
        ))}
      </g>
    </svg>
  );
}

/** The same bauble as short horizontal streaks: shown only while it breaks apart at the end. */
function Streaks({ seed }: { seed: number }) {
  const rnd = random(seed * 7 + 3);
  const dashes: { x: number; y: number; w: number; o: number }[] = [];
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2;
    const onRing = rnd() < 0.55;
    const r = onRing ? R - 1 + rnd() * 2 : Math.sqrt(rnd()) * (R - 4);
    dashes.push({ x: CX + r * Math.cos(a), y: CY + r * Math.sin(a), w: 2 + rnd() * 7, o: 0.35 + rnd() * 0.6 });
  }
  return (
    <svg className="orn__streaks" viewBox="0 0 100 112" aria-hidden="true">
      <g stroke="#f6d488" strokeLinecap="round" strokeWidth="0.9">
        {dashes.map((d, i) => (
          <line key={i} x1={(d.x - d.w / 2).toFixed(2)} y1={d.y.toFixed(2)} x2={(d.x + d.w / 2).toFixed(2)} y2={d.y.toFixed(2)} opacity={d.o.toFixed(2)} />
        ))}
      </g>
    </svg>
  );
}

// The big one drops first, the small ones follow, as in the reference. Where each one hangs (left edge, string length,
// size, smaller and higher on phones so they stay above the logo) is set per ornament in _splash.scss.
const ORNAMENTS = [
  { big: true, delay: 0.25 },
  { delay: 0.62 },
  { delay: 0.7 },
  { delay: 0.58 },
  { delay: 0.68 },
  { delay: 0.75 },
];

export function Ornaments() {
  return (
    <div className="orn" aria-hidden="true">
      {ORNAMENTS.map((o, i) => (
        <div
          key={i}
          className={`orn__hang orn__hang--${i + 1}${o.big ? " orn__hang--big" : ""}`}
          style={{ "--delay": `${o.delay}s` } as CSSProperties}
        >
          <div className="orn__sway">
            <span className="orn__string" />
            <div className="orn__ball">
              <Bauble seed={i + 11} />
              <Streaks seed={i + 11} />
            </div>
          </div>
        </div>
      ))}
      <span className="orn__spark orn__spark--1" />
      <span className="orn__spark orn__spark--2" />
    </div>
  );
}
