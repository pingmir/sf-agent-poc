// Demo-only Quick Create: validates mandatory fields and mints a fake 18-char Id.
// Nothing is sent to Salesforce.
import { SF_CREATE_SCHEMAS, SF_ID_PREFIX, SF_OBJECT_STORE } from "./mock-data";
import type { CreatedRecord, StoreOption } from "./types";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";

export function fakeSfId(objectType: string, rand: () => number = Math.random): string {
  const prefix = SF_ID_PREFIX[objectType] ?? "a00";
  let body = `gK0000`;
  while (prefix.length + body.length < 18) body += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  return prefix + body;
}

export type CreateOutcome =
  | { ok: true; record: CreatedRecord; option: StoreOption }
  | { ok: false; error: string };

export function createRecord(
  objectType: string,
  values: Record<string, string>,
  store: Record<string, StoreOption[]> = SF_OBJECT_STORE,
  rand: () => number = Math.random,
): CreateOutcome {
  const schema = SF_CREATE_SCHEMAS[objectType];
  if (!schema) return { ok: false, error: `Unknown object "${objectType}".` };

  for (const f of schema) {
    if (f.required && !(values[f.name] ?? "").trim()) {
      return { ok: false, error: `${f.label} is required.` };
    }
  }

  const id = fakeSfId(objectType, rand);
  const rels = schema
    .filter((f) => f.type === "lookup" && values[f.name])
    .map((f) => {
      const hit = (store[f.lookupObject ?? ""] ?? []).find((r) => r.id === values[f.name]);
      return hit ? hit.label : "";
    })
    .filter(Boolean);

  const name =
    values.Name?.trim() ||
    values.Subject?.trim() ||
    [values.FirstName, values.LastName].filter(Boolean).join(" ").trim() ||
    `New ${objectType}`;

  const pretty = objectType === "OrderItem" ? "Order Item" : objectType;
  const record: CreatedRecord = {
    objectType,
    id,
    name,
    summary: rels.length ? rels.join(" • ") : `SF ID: ${id}`,
  };
  return { ok: true, record, option: { id, label: `${name} (${pretty}, new)` } };
}
