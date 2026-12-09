import type { Metadata, Viewport } from "next";
import { Inter, Rethink_Sans } from "next/font/google";
import "@/styles/main.scss";
import { Providers } from "./providers";

// Self-hosted at build time by next/font (SIL Open Font License).
const display = Rethink_Sans({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-display", display: "swap" });
const text = Inter({ subsets: ["latin"], variable: "--font-text", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Aysh Care · Online pharmacy", template: "%s · Aysh Care" },
  description: "Order everyday medicines and prescriptions online. A pharmacist checks every prescription before it ships.",
};

export const viewport: Viewport = { themeColor: "#0b1b33" };

// Runs before first paint: turns on the motion start states only when JS runs and the visitor allows motion.
const motionFlag = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('motion')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: motionFlag }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
