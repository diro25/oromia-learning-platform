import crypto from "node:crypto";
import path from "node:path";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";

const STORAGE_ROOT = path.resolve(process.cwd(), "storage");

export async function saveDocument(
  buffer: Buffer,
  mimeType: string,
): Promise<{ storagePath: string; sha256: string }> {
  await mkdir(STORAGE_ROOT, { recursive: true });
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const extension =
    mimeType === "application/pdf"
      ? "pdf"
      : mimeType.includes("wordprocessingml")
        ? "docx"
        : mimeType.includes("presentationml")
          ? "pptx"
          : "txt";
  const storagePath = path.join(STORAGE_ROOT, `${sha256}.${extension}`);
  await writeFile(storagePath, buffer, { flag: "w" });
  return { storagePath, sha256 };
}

export async function readDocument(storagePath: string): Promise<Buffer> {
  return readFile(storagePath);
}

export async function deleteDocument(storagePath: string): Promise<void> {
  await unlink(storagePath).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
}
