/** Prescription upload checks and encrypted storage (FR-048..FR-050, NFR-016, MOD-06). Review lives in OrderLifecycle. */
import { config } from "../config";
import { ValidationError } from "../domain/errors";
import { fileStorage } from "../adapters/file-storage";
import { decrypt, encrypt } from "../lib/crypto";
import { sniffDocument } from "../lib/filetypes";

export interface PrescriptionUpload {
  data: Buffer;
  originalName: string;
  contentType: string;
}

export interface UploadedFile {
  buffer: Buffer;
  originalname: string;
  size: number;
}

/** JPG, PNG or PDF, at most 5 MB; the type is decided by the file content, not its name (FR-048, FR-049). */
export function readUpload(file: UploadedFile | undefined, field = "prescription"): PrescriptionUpload {
  if (!file || !file.originalname) {
    throw new ValidationError({ [field]: "Upload the prescription (JPG, PNG or PDF, at most 5 MB) to continue." });
  }
  if (file.size > config.prescriptionMaxBytes) {
    throw new ValidationError({ [field]: "The prescription file is larger than 5 MB. Upload a smaller scan or photo." });
  }
  if (!file.size) throw new ValidationError({ [field]: "The prescription file is empty." });
  const kind = sniffDocument(file.buffer);
  if (!kind) throw new ValidationError({ [field]: "The prescription must be a JPG, PNG or PDF file." });
  const name = file.originalname.replace(/\\/g, "/").split("/").pop()!.slice(0, 200);
  return { data: file.buffer, originalName: name, contentType: kind.contentType };
}

/** Encrypt, then store privately. Returns the reference kept in prescriptions.file_url. */
export async function storePrescription(upload: PrescriptionUpload): Promise<string> {
  const stored = await fileStorage().save("prescriptions", encrypt(upload.data), ".bin");
  return stored.ref;
}

export async function loadPrescription(ref: string): Promise<Buffer> {
  return decrypt(await fileStorage().load("prescriptions", ref));
}
