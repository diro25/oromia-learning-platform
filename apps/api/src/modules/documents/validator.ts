import JSZip from "jszip";

export type SupportedDocumentType = "pdf" | "docx" | "pptx" | "txt";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_UNCOMPRESSED_SIZE = 100 * 1024 * 1024;

export function validateFileSize(size: number): void {
  if (size > MAX_FILE_SIZE) {
    throw new Error("File exceeds maximum allowed size (10 MB)");
  }
}

export function detectDocumentType(
  filename: string,
  buffer: Buffer,
): SupportedDocumentType {
  const extension = filename.toLowerCase().split(".").pop();
  if (buffer.subarray(0, 5).toString("ascii").startsWith("%PDF-")) return "pdf";

  const signature = buffer.subarray(0, 4);
  if (signature[0] === 0x50 && signature[1] === 0x4b) {
    if (extension === "docx") return "docx";
    if (extension === "pptx") return "pptx";
  }

  if (extension === "txt" && buffer.length <= MAX_FILE_SIZE) return "txt";
  throw new Error("Unsupported or spoofed file type");
}

export async function validateZipStructure(
  buffer: Buffer,
  expectedPrefix: "word" | "ppt",
): Promise<void> {
  const zip = await JSZip.loadAsync(buffer, { checkCRC32: true });
  let uncompressedSize = 0;

  for (const entry of Object.values(zip.files)) {
    if (!entry.dir) {
      const content = await entry.async("uint8array");
      uncompressedSize += content.byteLength;
      if (uncompressedSize > MAX_UNCOMPRESSED_SIZE) {
        throw new Error("ZIP archive exceeds maximum uncompressed size");
      }
    }
  }

  if (!zip.file("[Content_Types].xml")) {
    throw new Error("Invalid Office document structure");
  }
  if (
    !Object.keys(zip.files).some(
      (name) =>
        name.startsWith(`${expectedPrefix}/`) ||
        name === `${expectedPrefix}.xml`,
    )
  ) {
    throw new Error("Invalid Office document structure");
  }
}

export function mimeTypeFor(type: SupportedDocumentType): string {
  if (type === "pdf") return "application/pdf";
  if (type === "docx")
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (type === "pptx")
    return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  return "text/plain";
}
