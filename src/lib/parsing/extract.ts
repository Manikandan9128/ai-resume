import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

export const MAX_BYTES = 5 * 1024 * 1024;
export type ResumeKind = "pdf" | "docx";

/** Validate by magic bytes, not only extension/MIME. */
export function detectKind(buf: Buffer): ResumeKind | null {
  if (buf.length > 4 && buf.subarray(0, 4).toString("latin1") === "%PDF") return "pdf";
  // DOCX = zip (PK\x03\x04)
  if (buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return "docx";
  return null;
}

export async function extractResumeText(buf: Buffer, kind: ResumeKind): Promise<string> {
  let text = "";
  if (kind === "pdf") {
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const r = await extractText(pdf, { mergePages: true });
    text = r.text;
  } else {
    const r = await mammoth.extractRawText({ buffer: buf });
    text = r.value;
  }
  return text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
