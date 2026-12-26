// The ONLY Salesforce write in the UI BFF: ContentVersion create.
// CLAUDE.md: writes need an explicit approval. `confirmed` must be the literal true,
// set by the user's confirm click in the Attach modal and re-checked in the route.
import { MAX_FILE_BYTES, validateAttachment } from "../file-validator";
import { isSfId } from "./guards";
import { sfFetch, type SfCredentials } from "./http";

const TEXT_BINARY_MAGICS: number[][] = [
  [0x25, 0x50, 0x44, 0x46], // %PDF
  [0x50, 0x4b, 0x03, 0x04], // PK zip
  [0x4d, 0x5a], // MZ (Windows executable)
  [0x7f, 0x45, 0x4c, 0x46], // ELF
];

const startsWith = (b: Uint8Array, magic: number[]) => magic.every((m, i) => b[i] === m);
const latin1 = (b: Uint8Array, from: number, to: number) => Buffer.from(b.subarray(from, to)).toString("latin1");

export type ByteCheck = { ok: true } | { ok: false; error: string };

/** Extension + MIME (shared rules) + size + magic bytes. Rejects macro-enabled Office files. */
export function validateUploadBytes(file: { name: string; size: number; type: string }, bytes: Uint8Array): ByteCheck {
  const base = validateAttachment({ name: file.name, size: bytes.byteLength, type: file.type });
  if (!base.ok) return base;
  if (bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: "File is larger than 10 MB." };
  const ext = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();

  if (ext === "pdf") {
    return startsWith(bytes, TEXT_BINARY_MAGICS[0]) ? { ok: true } : { ok: false, error: "File content is not a PDF." };
  }
  if (ext === "docx") {
    if (!startsWith(bytes, TEXT_BINARY_MAGICS[1])) return { ok: false, error: "File content is not a DOCX." };
    const head = latin1(bytes, 0, Math.min(bytes.byteLength, 262144));
    if (!head.includes("[Content_Types].xml") && !head.includes("word/")) {
      return { ok: false, error: "File content is not a Word document." };
    }
    if (latin1(bytes, 0, bytes.byteLength).includes("vbaProject.bin")) {
      return { ok: false, error: "Macro-enabled documents are not allowed." };
    }
    return { ok: true };
  }
  // csv / txt: must be UTF-8 text, no NUL bytes, not a disguised binary.
  if (TEXT_BINARY_MAGICS.some((m) => startsWith(bytes, m))) {
    return { ok: false, error: "File content is binary, not text." };
  }
  if (bytes.includes(0)) return { ok: false, error: "File contains binary data." };
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: "Text files must be UTF-8." };
  }
  return { ok: true };
}

export interface UploadInput {
  file: { name: string; size: number; type: string };
  bytes: Uint8Array;
  /** Must be exactly true. A missing or truthy-but-not-true value is rejected. */
  confirmed: boolean;
  /** Optional record to link the file to (validated). */
  linkedEntityId?: string;
}

export async function uploadContentVersion(
  creds: SfCredentials,
  input: UploadInput,
  fetchImpl: typeof fetch = fetch,
): Promise<{ contentVersionId: string }> {
  if (input.confirmed !== true) throw new Error("Upload requires explicit user confirmation.");
  const check = validateUploadBytes(input.file, input.bytes);
  if (!check.ok) throw new Error(check.error);
  if (input.linkedEntityId !== undefined && !isSfId(input.linkedEntityId)) throw new Error("Invalid linked record Id.");

  const title = input.file.name.replace(/\.[^.]+$/, "").slice(0, 255);
  const data = (await sfFetch(
    creds,
    "/sobjects/ContentVersion",
    {
      method: "POST",
      body: {
        Title: title,
        PathOnClient: input.file.name,
        VersionData: Buffer.from(input.bytes).toString("base64"),
        ...(input.linkedEntityId ? { FirstPublishLocationId: input.linkedEntityId } : {}),
      },
    },
    fetchImpl,
  )) as { id?: string };
  if (!isSfId(data.id)) throw new Error("Salesforce did not return a ContentVersion Id.");
  return { contentVersionId: data.id };
}
