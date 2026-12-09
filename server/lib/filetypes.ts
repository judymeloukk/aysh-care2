/** File-type checks by content, not by name (FR-048). Pure functions, ported from filetypes.py. */

export function sniffImage(data: Buffer): ".jpg" | ".png" | ".webp" | null {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return ".jpg";
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ".png";
  if (data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP")
    return ".webp";
  return null;
}

/** Prescription types: JPG, PNG, PDF. */
export function sniffDocument(data: Buffer): { ext: string; contentType: string } | null {
  if (data.subarray(0, 5).toString("latin1") === "%PDF-") return { ext: ".pdf", contentType: "application/pdf" };
  const img = sniffImage(data);
  if (img === ".jpg") return { ext: img, contentType: "image/jpeg" };
  if (img === ".png") return { ext: img, contentType: "image/png" };
  return null;
}
