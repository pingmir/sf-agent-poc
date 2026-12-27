// Salesforce write #2: create one record (Quick Create). CLAUDE.md: a write needs explicit approval, so
// `confirmed` must be the literal true (the user's Create click). Only record-schemas.ts objects are allowed.
import { RECORD_OBJECTS, type RecordObject } from "../record-schemas";
import { isSfId } from "./guards";
import { sfFetch, type SfCredentials } from "./http";

export interface CreateInput {
  object: RecordObject;
  /** Already validated by validateRecordFields. */
  fields: Record<string, string | number>;
  confirmed: boolean;
}

export async function createSalesforceRecord(
  creds: SfCredentials,
  input: CreateInput,
  fetchImpl: typeof fetch = fetch,
): Promise<{ id: string }> {
  if (input.confirmed !== true) throw new Error("Create requires explicit user confirmation.");
  if (!(RECORD_OBJECTS as readonly string[]).includes(input.object)) throw new Error("Object is not creatable here.");
  const data = (await sfFetch(creds, `/sobjects/${input.object}`, { method: "POST", body: input.fields }, fetchImpl)) as {
    id?: string;
  };
  if (!isSfId(data.id)) throw new Error("Salesforce did not return a record Id.");
  return { id: data.id };
}
