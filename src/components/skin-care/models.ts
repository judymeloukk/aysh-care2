/** Catalogue category of the skin care line (same name as SKIN_CARE_LINE in server/repositories/product.repository.ts). */
export const SKIN_CARE_LINE = "Skin Care Collection";

/** Angle between two neighbouring products on the wheel; the ring text turns by the same angle per step. */
export const WHEEL_STEP_DEG = 20;

export type SkinCareModel = { model: string; line: string; size: string };

/**
 * 3D models for the skin care line (supplied by the team as .glb files, see public/images/CREDITS.md), keyed by the
 * product name in the catalogue. `line` and `size` come from each pack's label.
 */
export const SKIN_CARE_MODELS: Record<string, SkinCareModel> = {
  "Medicube Collagen Jelly Cream": { model: "/models/skin-care/collagen-jelly-cream.glb", line: "Jelly cream", size: "110 ml" },
  "Medicube Red Succinic Acid Serum": { model: "/models/skin-care/red-succinic-acid-serum.glb", line: "Serum", size: "30 ml" },
  "Medicube Hyaluronic Ceramide Jelly Cream": { model: "/models/skin-care/medicube-jar.glb", line: "Jelly cream", size: "50 ml" },
  "Medicube Collagen Night Wrapping Mask": { model: "/models/skin-care/collagen-night-wrapping-mask.glb", line: "Night mask", size: "75 ml" },
  "Medicube Zero Foam Cleanser": { model: "/models/skin-care/zero-foam-cleanser.glb", line: "Foam cleanser", size: "120 g" },
  "Medicube EGF NAD Firming Serum": { model: "/models/skin-care/egf-nad-firming-serum.glb", line: "Firming serum", size: "30 ml" },
};

/** "Medicube Collagen Jelly Cream" → "Collagen Jelly Cream" (the brand is shown separately). */
export function shortName(name: string): string {
  return name.replace(/^medicube\s+/i, "");
}

/** Splits a title into two lines of similar length for the large display heading. */
export function twoLines(title: string): string[] {
  const words = title.split(" ");
  if (words.length < 2) return [title];
  let best = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
    if (diff < bestDiff) {
      best = i;
      bestDiff = diff;
    }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}
