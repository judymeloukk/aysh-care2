import type { Metadata, Viewport } from "next";
import { Inter, Marcellus, Rethink_Sans } from "next/font/google";
import "@/styles/main.scss";
import { Providers } from "./providers";
import { Splash } from "@/components/site/splash";
import { Snow } from "@/components/site/snow";
import { CHRISTMAS } from "@/config/season";

// Self-hosted at build time by next/font (SIL Open Font License).
const display = Rethink_Sans({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-display", display: "swap" });
const text = Inter({ subsets: ["latin"], variable: "--font-text", display: "swap" });
// Wordmark face of the team logo ("AYSH CARE"), used by the opening splash.
const logo = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-logo", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Aysh Care · Online pharmacy", template: "%s · Aysh Care" },
  description: "Order everyday medicines and prescriptions online. A pharmacist checks every prescription before it ships.",
};

export const viewport: Viewport = { themeColor: "#0b1b33" };

// Runs before first paint: turns on the motion start states only when JS runs and the visitor allows motion, and on the
// first load of a browser tab also shows the opening splash (see components/site/splash.tsx). It also marks Safari and
// every iPhone or iPad browser (`webkit`), which cannot show transparent WebM video (components/skin-care/girl-clip.tsx).
const motionFlag = `try{var h=document.documentElement,u=navigator.userAgent;if(/iPhone|iPad|iPod/.test(u)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)||(/Safari/.test(u)&&!/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS|Android/.test(u)))h.classList.add('webkit');if(!matchMedia('(prefers-reduced-motion: reduce)').matches){h.classList.add('motion');if(!sessionStorage.getItem('ac_splash')){sessionStorage.setItem('ac_splash','1');h.classList.add('splash')}}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${logo.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: motionFlag }} />
      </head>
      <body>
        <Splash />
        {CHRISTMAS && <Snow />}
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
