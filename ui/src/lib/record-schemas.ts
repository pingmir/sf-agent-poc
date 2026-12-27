// Live Quick Create rules (PRD 4.6): mandatory fields and parent Ids only, per object.
// Single source for the server validation and the live form. Pure; no network.
import { z } from "zod";
import { isSfId } from "./salesforce/guards";

export const RECORD_OBJECTS = ["Account", "Contact", "Lead", "Opportunity", "Task", "Quote", "Order", "OrderItem"] as const;
export type RecordObject = (typeof RECORD_OBJECTS)[number];

export type FieldType = "text" | "email" | "date" | "number" | "select" | "lookup" | "id";
export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  /** lookup: the parent object (its Id prefix is enforced). */
  lookupObject?: string;
  /** id: the expected 3-character key prefix. */
  idPrefix?: string;
  options?: string[];
  defaultValue?: string;
  placeholder?: string;
}

/** Salesforce key prefixes of parent objects. */
export const ID_PREFIX: Record<string, string> = { Account: "001", Contact: "003", Opportunity: "006", Quote: "0Q0", Order: "801" };

const f = (d: FieldDef): FieldDef => d;

export const LIVE_SCHEMAS: Record<RecordObject, FieldDef[]> = {
  Account: [
    f({ name: "Name", label: "Account Name", type: "text", required: true }),
    f({ name: "ParentId", label: "Parent Account", type: "lookup", lookupObject: "Account", required: false }),
  ],
  Contact: [
    f({ name: "FirstName", label: "First Name", type: "text", required: true }),
    f({ name: "LastName", label: "Last Name", type: "text", required: true }),
    f({ name: "Email", label: "Work Email", type: "email", required: true }),
    f({ name: "AccountId", label: "Account", type: "lookup", lookupObject: "Account", required: true }),
  ],
  Lead: [
    f({ name: "FirstName", label: "First Name", type: "text", required: false }),
    f({ name: "LastName", label: "Last Name", type: "text", required: true }),
    f({ name: "Company", label: "Company", type: "text", required: true }),
    f({ name: "Status", label: "Status", type: "select", required: true, options: ["Open - Not Contacted", "Working - Contacted"], defaultValue: "Open - Not Contacted" }),
  ],
  Opportunity: [
    f({ name: "Name", label: "Opportunity Name", type: "text", required: true }),
    f({ name: "StageName", label: "Stage", type: "select", required: true, options: ["Prospecting", "Qualification", "Needs Analysis", "Proposal/Price Quote", "Negotiation/Review"], defaultValue: "Prospecting" }),
    f({ name: "CloseDate", label: "Close Date", type: "date", required: true }),
    f({ name: "AccountId", label: "Account", type: "lookup", lookupObject: "Account", required: true }),
    f({ name: "Amount", label: "Amount", type: "number", required: false }),
  ],
  Task: [
    f({ name: "Subject", label: "Subject", type: "text", required: true }),
    f({ name: "Status", label: "Status", type: "select", required: true, options: ["Not Started", "In Progress"], defaultValue: "Not Started" }),
    f({ name: "Priority", label: "Priority", type: "select", required: true, options: ["High", "Normal", "Low"], defaultValue: "Normal" }),
    f({ name: "WhatId", label: "Related Opportunity", type: "lookup", lookupObject: "Opportunity", required: false }),
  ],
  Quote: [
    f({ name: "Name", label: "Quote Name", type: "text", required: true }),
    f({ name: "OpportunityId", label: "Opportunity", type: "lookup", lookupObject: "Opportunity", required: true }),
  ],
  Order: [
    f({ name: "AccountId", label: "Account", type: "lookup", lookupObject: "Account", required: true }),
    f({ name: "EffectiveDate", label: "Order Start Date", type: "date", required: true }),
    f({ name: "Status", label: "Status", type: "select", required: true, options: ["Draft"], defaultValue: "Draft" }),
    f({ name: "QuoteId", label: "Quote", type: "lookup", lookupObject: "Quote", required: false }),
    f({ name: "Pricebook2Id", label: "Price Book Id", type: "id", idPrefix: "01s", required: false, placeholder: "01s…" }),
  ],
  OrderItem: [
    f({ name: "OrderId", label: "Order", type: "lookup", lookupObject: "Order", required: true }),
    f({ name: "PricebookEntryId", label: "Price Book Entry Id", type: "id", idPrefix: "01u", required: true, placeholder: "01u…" }),
    f({ name: "Quantity", label: "Quantity", type: "number", required: true }),
    f({ name: "UnitPrice", label: "Unit Price", type: "number", required: true }),
  ],
};

function fieldSchema(d: FieldDef): z.ZodType {
  const req = `${d.label} is required.`;
  let s: z.ZodType;
  switch (d.type) {
    case "email":
      s = z.string({ error: req }).trim().min(1, req).max(255).email(`${d.label} must be an email address.`);
      break;
    case "date":
      s = z.string({ error: req }).regex(/^\d{4}-\d{2}-\d{2}$/, `${d.label} must be a date (YYYY-MM-DD).`);
      break;
    case "number":
      s = z
        .string({ error: req })
        .trim()
        .regex(/^\d{1,12}(\.\d{1,4})?$/, `${d.label} must be a positive number.`)
        .transform(Number);
      break;
    case "select":
      s = z.enum(d.options as [string, ...string[]], { error: `${d.label} is not an allowed value.` });
      break;
    case "lookup":
    case "id": {
      const prefix = d.type === "lookup" ? ID_PREFIX[d.lookupObject ?? ""] : d.idPrefix;
      s = z
        .string({ error: req })
        .refine((v) => isSfId(v) && (!prefix || v.startsWith(prefix)), `${d.label} must be a valid Salesforce Id${prefix ? ` (${prefix}…)` : ""}.`);
      break;
    }
    default:
      s = z.string({ error: req }).trim().min(1, req).max(255);
  }
  return d.required ? s : z.preprocess((v) => (v === "" || v === null ? undefined : v), s.optional());
}

/** Strict: unknown keys are rejected, so only allowlisted fields can reach Salesforce. */
export function buildRecordSchema(object: RecordObject) {
  const shape = Object.fromEntries(LIVE_SCHEMAS[object].map((d) => [d.name, fieldSchema(d)]));
  return z.strictObject(shape);
}

export const RecordRequestSchema = z.object({
  object: z.enum(RECORD_OBJECTS),
  fields: z.record(z.string(), z.string()),
  /** The user's explicit create click. The route and the Salesforce call both refuse anything else. */
  confirmed: z.literal(true),
});
export type RecordRequest = z.infer<typeof RecordRequestSchema>;

export type RecordCheck = { ok: true; fields: Record<string, string | number> } | { ok: false; error: string };

export function validateRecordFields(object: RecordObject, raw: Record<string, string>): RecordCheck {
  const r = buildRecordSchema(object).safeParse(raw);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Invalid record." };
  const fields = Object.fromEntries(Object.entries(r.data as Record<string, unknown>).filter(([, v]) => v !== undefined)) as Record<string, string | number>;
  return { ok: true, fields };
}

// ---- Order command (PRD 8, 9) -------------------------------------------------
export const ORDER_ACTIONS = ["generateQuote", "checkClearance", "submitApprovals", "submitOrder"] as const;
export type OrderAction = (typeof ORDER_ACTIONS)[number];
/** The record each action runs against: generateQuote on an Opportunity, the rest on a Quote. */
export const ORDER_ACTION_TARGET: Record<OrderAction, "006" | "0Q0"> = {
  generateQuote: "006",
  checkClearance: "0Q0",
  submitApprovals: "0Q0",
  submitOrder: "0Q0",
};

const MODSTAMP = /^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:?\d{2})$/;

export const OrderCommandRequestSchema = z
  .object({
    action: z.enum(ORDER_ACTIONS),
    recordId: z.string().refine(isSfId, "Invalid Salesforce Id"),
    /** SystemModstamp the rep last saw; Apex answers 409 if the record changed since. */
    systemModstamp: z.string().regex(MODSTAMP, "Invalid SystemModstamp"),
    confirmed: z.literal(true),
  })
  .refine((v) => v.recordId.startsWith(ORDER_ACTION_TARGET[v.action]), {
    message: "This action does not apply to that record type.",
    path: ["recordId"],
  });
export type OrderCommandRequest = z.infer<typeof OrderCommandRequestSchema>;

export const IDEMPOTENCY_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
