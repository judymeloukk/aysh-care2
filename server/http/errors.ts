/** Centralised error handling: every error becomes { error: { code, message, details? } } with the right status. */
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { AppError } from "../domain/errors";

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "No such API endpoint." } });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === "LIMIT_FILE_SIZE";
    return res.status(tooBig ? 413 : 400).json({
      error: {
        code: tooBig ? "FILE_TOO_LARGE" : "UPLOAD_ERROR",
        message: tooBig ? "The file is too large." : "The upload could not be read.",
        details: { [err.field ?? "file"]: tooBig ? "The file is too large." : "The upload could not be read." },
      },
    });
  }
  if (err && typeof err === "object" && "type" in err && (err as { type: string }).type === "entity.parse.failed") {
    return res.status(400).json({ error: { code: "BAD_JSON", message: "The request body is not valid JSON." } });
  }
  // Unknown error: log it (no request body — it may hold passwords or card data, NFR-020) and hide details.
  console.error(`[${req.method} ${req.path}]`, err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong on our side. Try again." } });
}
