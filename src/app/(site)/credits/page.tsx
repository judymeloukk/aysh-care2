// Credits page, linked from the footer: photo, model and video credits, read from public/images/CREDITS.md so the
// list is kept in one place. Renders the small subset of Markdown that file uses (headings, paragraphs, lists,
// tables, `code` and links).
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageBody, PageHead } from "@/components/site/page-head";

export const metadata: Metadata = { title: "Credits" };

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|(https?:\/\/[^\s|)]+)/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = out.length;
    if (m[1]) out.push(<code key={k}>{m[1]}</code>);
    else if (m[2])
      out.push(
        <a key={k} href={m[3]} rel="noopener noreferrer">
          {m[2]}
        </a>,
      );
    else
      out.push(
        <a key={k} href={m[4]} rel="noopener noreferrer">
          {m[4]}
        </a>,
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

function render(md: string): ReactNode[] {
  const blocks = md.replace(/\r/g, "").split(/\n{2,}/);
  return blocks.map((block, i) => {
    const lines = block.split("\n");
    if (block.startsWith("# ")) return null; // the page head already says "Credits"
    if (block.startsWith("## "))
      return (
        <h2 key={i} className="t-card mt-4">
          {block.slice(3)}
        </h2>
      );
    if (lines.every((l) => l.startsWith("|"))) {
      const [head, , ...rows] = lines;
      return (
        <div key={i} className="table-wrap" tabIndex={0}>
          <table className="table-data">
            <thead>
              <tr>
                {cells(head).map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, j) => (
                <tr key={j}>
                  {cells(r).map((c, k) => (
                    <td key={k}>{inline(c)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (lines[0].startsWith("- ")) {
      const items = block.split(/\n(?=- )/).map((it) => it.slice(2).replace(/\n\s*/g, " "));
      return (
        <ul key={i}>
          {items.map((it, j) => (
            <li key={j}>{inline(it)}</li>
          ))}
        </ul>
      );
    }
    return <p key={i}>{inline(lines.join(" "))}</p>;
  });
}

export default function CreditsPage() {
  const md = readFileSync(path.join(process.cwd(), "public", "images", "CREDITS.md"), "utf8");
  return (
    <>
      <PageHead eyebrow="About this site" title="Credits" />
      <PageBody>
        <div className="credits">{render(md)}</div>
      </PageBody>
    </>
  );
}
