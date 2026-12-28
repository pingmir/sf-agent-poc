// Shared request/response contracts (Zod). Used by the BFF routes and the client hooks.
import { z } from "zod";
import { isSfId } from "./salesforce/guards";

// Plan Your Day is time-free (PRD FR-4.1): reject clock times in any generated text.
const CLOCK = /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s?(am|pm)\b/i;
export const noClock = (s: string) => !CLOCK.test(s);
const text = (max: number) => z.string().min(1).max(max).refine(noClock, "Clock times are not allowed.");

export const SfIdSchema = z.string().refine(isSfId, "Invalid Salesforce Id");

export const NextBestStepSchema = z.object({
  nbsHeadline: text(240),
  nbsRationale: text(600),
  emailDesc: text(200),
  callDesc: text(200),
  taskDesc: text(200),
  confidence: z.string().regex(/^\d{1,3}%$/),
  impact: text(40),
  priority: z.enum(["High", "Medium", "Normal", "Low"]),
  omSummary: text(400),
});
export type NextBestStep = z.infer<typeof NextBestStepSchema>;

export const PlanSchema = z.object({
  focus: text(300),
  priorities: z.array(z.object({ title: text(120), detail: text(160), recordId: SfIdSchema.optional() })).max(6),
  tasks: z.array(text(160)).max(6),
  watchlist: z.array(z.object({ label: text(80), note: text(80), recordId: SfIdSchema.optional() })).max(5),
});
export type Plan = z.infer<typeof PlanSchema>;

// What the model is asked for: lenient on length, clock times and format. llm/sanitize.ts normalises it
// to the strict schemas above, so a long sentence or "94 %" no longer discards the whole answer.
export const RawNextBestStepSchema = z.object({
  nbsHeadline: z.string(),
  nbsRationale: z.string(),
  emailDesc: z.string(),
  callDesc: z.string(),
  taskDesc: z.string(),
  confidence: z.string(),
  impact: z.string(),
  priority: z.string(),
  omSummary: z.string(),
});
export type RawNextBestStep = z.infer<typeof RawNextBestStepSchema>;

export const RawPlanSchema = z.object({
  focus: z.string(),
  priorities: z.array(z.object({ title: z.string(), detail: z.string(), recordId: z.string().optional() })),
  tasks: z.array(z.string()),
  watchlist: z.array(z.object({ label: z.string(), note: z.string(), recordId: z.string().optional() })),
});
export type RawPlan = z.infer<typeof RawPlanSchema>;

export const ReasonRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(4000),
  attachedRecordIds: z.array(SfIdSchema).max(10).default([]),
  includeSalesforceData: z.boolean().default(true),
  activePlaybookId: z.number().int().positive().optional(),
});
export type ReasonRequest = z.infer<typeof ReasonRequestSchema>;

export const SearchRequestSchema = z.object({
  term: z.string().trim().min(2).max(100),
  objects: z.array(z.string()).max(6).optional(),
});

export interface SearchResponseHit {
  id: string;
  type: string;
  name: string;
}

export interface ContextRecord {
  id: string;
  type: string;
  name: string;
  detail: string;
  /** SystemModstamp (Opportunity, Quote, Order): the ETag sent with order commands. */
  modstamp?: string;
  /** StageName (Opportunity) or Status (Lead, Quote, Order). */
  status?: string;
  /** Opportunity CloseDate, ISO date. */
  closeDate?: string;
  /** Opportunity LastActivityDate, ISO date (absent when nothing is logged). */
  lastActivity?: string;
  /** Lead Rating. */
  rating?: string;
  /** Opportunity: its Account's name. */
  accountName?: string;
  /** Quote: the Opportunity it was generated from. */
  opportunityId?: string;
}

/** NDJSON frames streamed by POST /api/v1/agent/reason. */
export type ReasonFrame =
  | { type: "context"; records: ContextRecord[] }
  | { type: "partial"; object: Partial<NextBestStep> }
  | { type: "done"; object: NextBestStep }
  | { type: "error"; code: string; message: string };

export interface InitResponse {
  demo: boolean;
  user: { name: string };
  plan: Plan | null;
  /** Live mode: the plan is still to be fetched from /api/v1/workspace/plan. */
  planPending?: boolean;
  planError?: string;
  counts: { opportunities: number; leads: number; tasks: number; quotes: number; orders: number };
  /** Sum of open Opportunity Amount, computed in code (not by the model). */
  atStake: number;
  /** Validated *.salesforce.com origin for Lightning links. Not a secret; the token never leaves the server. */
  instanceUrl?: string;
  /** Real records behind Plan Your Day and Related Records (field-minimised). */
  records: ContextRecord[];
}
