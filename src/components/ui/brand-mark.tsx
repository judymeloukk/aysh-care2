import { useId } from "react";

/**
 * The Aysh Care symbol, redrawn as SVG from the team's logo: a mint-to-cyan capsule crossing a blue one, with a round
 * "head" above. The blue capsule is drawn as two halves that meet under the mint one, so the splash can fly them in
 * from opposite corners (storyboard step 02). Each part carries a class so CSS can animate it.
 */
export function BrandMark({ className, title }: { className?: string; title?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const blue = `${id}-blue`;
  const mint = `${id}-mint`;
  const shade = `${id}-shade`;
  return (
    <svg
      viewBox="0 0 100 106"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={blue} gradientUnits="userSpaceOnUse" x1="14" y1="29" x2="86" y2="101">
          <stop offset="0" stopColor="#2647cf" />
          <stop offset="1" stopColor="#3a9bef" />
        </linearGradient>
        <linearGradient id={mint} gradientUnits="userSpaceOnUse" x1="14" y1="101" x2="86" y2="29">
          <stop offset="0" stopColor="#2fb4de" />
          <stop offset="1" stopColor="#45e2b3" />
        </linearGradient>
        <filter id={shade} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#061226" floodOpacity="0.45" />
        </filter>
      </defs>
      <g className="mark__arm mark__arm--a">
        <line x1="22" y1="37" x2="50" y2="65" stroke={`url(#${blue})`} strokeWidth="24" strokeLinecap="round" />
      </g>
      <g className="mark__arm mark__arm--b">
        <line x1="78" y1="93" x2="50" y2="65" stroke={`url(#${blue})`} strokeWidth="24" strokeLinecap="round" />
      </g>
      <g className="mark__bar" filter={`url(#${shade})`}>
        <line x1="22" y1="93" x2="78" y2="37" stroke={`url(#${mint})`} strokeWidth="24" strokeLinecap="round" />
      </g>
      <circle className="mark__head" cx="50" cy="13" r="12" fill="#3fd9b1" />
      <g className="mark__spark" stroke="#45e2b3" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <line x1="70" y1="9" x2="74" y2="2" />
        <line x1="74" y1="15" x2="82" y2="11" />
        <line x1="72" y1="21" x2="80" y2="22" />
      </g>
    </svg>
  );
}
