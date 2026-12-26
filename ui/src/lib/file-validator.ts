// Client-side attachment rules (PRD 4.2 / 12.4). Server-side validation and
// magic-byte checks arrive with the live upload path; this is the UI guard.
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

const ALLOWED: Record<string, readonly string[]> = {
  pdf: ["application/pdf"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  csv: ["text/csv", "application/csv", "application/vnd.ms-excel"],
  txt: ["text/plain"],
};

export const ALLOWED_EXTENSIONS = Object.keys(ALLOWED);

export interface FileLike {
  name: string;
  size: number;
  type: string;
}

export type FileCheck = { ok: true } | { ok: false; error: string };

export function validateAttachment(file: FileLike): FileCheck {
  const dot = file.name.lastIndexOf(".");
  const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : "";
  const mimes = ALLOWED[ext];
  if (!mimes) {
    return {
      ok: false,
      error: `"${file.name}" is not supported. Allowed: ${ALLOWED_EXTENSIONS.map((e) => e.toUpperCase()).join(", ")}.`,
    };
  }
  // Browsers leave type empty for some files; a non-empty type must match the extension.
  if (file.type && !mimes.includes(file.type.toLowerCase())) {
    return { ok: false, error: `"${file.name}" content type does not match its .${ext} extension.` };
  }
  if (file.size <= 0) {
    return { ok: false, error: `"${file.name}" is empty.` };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, error: `"${file.name}" is larger than 10 MB.` };
  }
  return { ok: true };
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
