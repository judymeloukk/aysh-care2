/**
 * IFileStorage and its adapters (Adapter pattern).
 * - LocalFileStorage: files under var/uploads (development, tests).
 * - CloudinaryFileStorage: Cloudinary (production, web capstone "cloud file uploads").
 *
 * Two buckets: "products" (public pictures, served by URL) and "prescriptions" (private; the bytes stored are
 * already AES-256-GCM encrypted by the caller and are only ever read back through the API — FR-050).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { config } from "../config";

export type Bucket = "products" | "prescriptions";

export interface StoredFile {
  /** Reference kept in the database (file_url / image_url). */
  ref: string;
  /** Public URL for product images; null for private files. */
  publicUrl: string | null;
}

export interface IFileStorage {
  save(bucket: Bucket, data: Buffer, ext: string): Promise<StoredFile>;
  load(bucket: Bucket, ref: string): Promise<Buffer>;
}

const SAFE_REF = /^[A-Za-z0-9._/-]+$/;

export class LocalFileStorage implements IFileStorage {
  constructor(private readonly root = path.join(process.cwd(), "var", "uploads")) {}

  async save(bucket: Bucket, data: Buffer, ext: string): Promise<StoredFile> {
    const dir = path.join(this.root, bucket);
    await mkdir(dir, { recursive: true });
    const name = randomBytes(20).toString("hex") + (bucket === "prescriptions" ? ".bin" : ext);
    await writeFile(path.join(dir, name), data);
    return { ref: name, publicUrl: bucket === "products" ? `/media/products/${name}` : null };
  }

  async load(bucket: Bucket, ref: string): Promise<Buffer> {
    if (!SAFE_REF.test(ref) || ref.includes("..") || ref.includes("/")) throw new Error("Invalid file reference.");
    return readFile(path.join(this.root, bucket, ref));
  }

  /** Absolute path of a product image, for the /media route in development. */
  productPath(name: string): string | null {
    return /^[a-f0-9]{40}\.(jpg|png|webp)$/.test(name) ? path.join(this.root, "products", name) : null;
  }
}

export class CloudinaryFileStorage implements IFileStorage {
  constructor() {
    cloudinary.config({ secure: true }); // reads CLOUDINARY_URL from the environment
  }

  save(bucket: Bucket, data: Buffer, _ext: string): Promise<StoredFile> {
    const isPrivate = bucket === "prescriptions";
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `aysh-care/${bucket}`,
          resource_type: isPrivate ? "raw" : "image",
          type: isPrivate ? "authenticated" : "upload",
          overwrite: false,
        },
        (err, result) => {
          if (err || !result) return reject(err ?? new Error("Upload failed"));
          resolve({ ref: result.public_id, publicUrl: isPrivate ? null : result.secure_url });
        },
      );
      stream.end(data);
    });
  }

  async load(bucket: Bucket, ref: string): Promise<Buffer> {
    if (!SAFE_REF.test(ref) || ref.includes("..")) throw new Error("Invalid file reference.");
    const url = cloudinary.url(ref, {
      resource_type: bucket === "prescriptions" ? "raw" : "image",
      type: bucket === "prescriptions" ? "authenticated" : "upload",
      sign_url: true,
      secure: true,
    });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Storage returned ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }
}

let storage: IFileStorage =
  config.storageDriver === "cloudinary" && config.cloudinaryUrl ? new CloudinaryFileStorage() : new LocalFileStorage();
export const fileStorage = (): IFileStorage => storage;
export const setFileStorage = (s: IFileStorage): void => {
  storage = s;
};
