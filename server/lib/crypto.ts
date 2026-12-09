/**
 * AES-256-GCM encryption for prescription files (FR-050, NFR-016). Files are encrypted before they reach any
 * storage (local disk or Cloudinary), so the storage provider never sees a readable prescription.
 * Layout: 12-byte IV | 16-byte auth tag | ciphertext.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { config } from "../config";

function key(): Buffer {
  const raw = Buffer.from(config.fileKey, "base64");
  return raw.length === 32 ? raw : createHash("sha256").update(config.fileKey).digest();
}

export function encrypt(plain: Buffer): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

export function decrypt(blob: Buffer): Buffer {
  const iv = blob.subarray(0, 12);
  const tag = blob.subarray(12, 28);
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(blob.subarray(28)), decipher.final()]);
}
