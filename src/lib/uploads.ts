import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

export const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");
export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

export function resolveSafeUploadPath(pdfPath: string): string | null {
  const trimmed = pdfPath.trim();
  if (!trimmed || trimmed !== path.basename(trimmed)) {
    return null;
  }

  const resolved = path.resolve(UPLOADS_DIR, trimmed);
  if (!resolved.startsWith(`${UPLOADS_DIR}${path.sep}`)) {
    return null;
  }

  return resolved;
}

export async function saveUploadedPdf(
  file: File
): Promise<{ filename: string } | { error: string }> {
  const originalName = file.name?.trim() ?? "";
  const isPdfExtension = originalName.toLowerCase().endsWith(".pdf");
  const isPdfMime =
    file.type === "" ||
    file.type === "application/pdf" ||
    file.type === "application/x-pdf";

  if (!isPdfExtension || !isPdfMime) {
    return { error: "Only PDF files (.pdf) are allowed." };
  }

  if (file.size <= 0) {
    return { error: "Uploaded PDF file is empty." };
  }

  if (file.size > MAX_PDF_BYTES) {
    return { error: "PDF file must be 10 MB or smaller." };
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Verify PDF magic header (%PDF-) to reject spoofed non-PDF files.
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return { error: "Invalid PDF file content." };
  }

  const baseName = originalName
    .replace(/\.pdf$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const filename = `${baseName || "attachment"}-${uniqueSuffix}.pdf`;
  const targetPath = resolveSafeUploadPath(filename);

  if (!targetPath) {
    return { error: "Invalid attachment filename." };
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.writeFile(targetPath, buffer);

  return { filename };
}

export async function deleteUnusedPdfFile(
  filename: string | null | undefined,
  excludeTaskId?: string
): Promise<void> {
  if (!filename) return;

  const otherUsageCount = await prisma.task.count({
    where: {
      pdfPath: filename,
      ...(excludeTaskId ? { id: { not: excludeTaskId } } : {}),
    },
  });

  if (otherUsageCount > 0) {
    return;
  }

  const safePath = resolveSafeUploadPath(filename);
  if (!safePath) return;

  try {
    await fs.unlink(safePath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") {
      throw error;
    }
  }
}
