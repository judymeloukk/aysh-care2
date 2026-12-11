// Renders a document written as HTML (wireframes, technical report, test report, poster) to PDF with headless Chrome.
//   node scripts/html-to-pdf.mjs <input.html> <output.pdf>
// Page size and margins come from the document's own @page CSS rule. Uses the installed Google Chrome when present,
// otherwise Playwright's Chromium (npx playwright install chromium).
import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("Usage: node scripts/html-to-pdf.mjs <input.html> <output.pdf>");
  process.exit(1);
}
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const page = await browser.newPage();
await page.goto(pathToFileURL(path.resolve(input)).href, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: output, preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log(`Wrote ${output}`);
