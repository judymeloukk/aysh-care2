"use client";
// Small notification stack (live updates, saved changes). Announced to screen readers through a polite live region.
import { useEffect, useState } from "react";

type Toast = { id: number; text: string; tone: "info" | "ok" | "error" };
let next = 1;
const listeners = new Set<(t: Toast) => void>();

export function toast(text: string, tone: Toast["tone"] = "info") {
  const t = { id: next++, text, tone };
  listeners.forEach((l) => l(t));
}

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    const add = (t: Toast) => {
      setItems((list) => [...list.slice(-3), t]);
      setTimeout(() => setItems((list) => list.filter((x) => x.id !== t.id)), 5000);
    };
    listeners.add(add);
    return () => {
      listeners.delete(add);
    };
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast--${t.tone}`}>
          {t.text}
          <button type="button" aria-label="Dismiss" onClick={() => setItems((l) => l.filter((x) => x.id !== t.id))}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
