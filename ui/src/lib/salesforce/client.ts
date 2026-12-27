// Read-only Salesforce REST client (API v62.0). Mirrors get_sf_readonly() in src/sf_client.py:
// it can run queries, Composite Batch (GET sub-requests only) and Parameterized Search.
// The single write, ContentVersion upload, lives in ./upload.ts behind an explicit confirmation.
import { SF_API_VERSION, type PipelineScope } from "../env";
import {
  SEARCHABLE_OBJECTS,
  cleanSearchTerm,
  escapeSoslTerm,
  isSfId,
  type SearchableObject,
} from "./guards";
import { sfFetch, type SfCredentials } from "./http";

export type { SfCredentials } from "./http";
export { SfError } from "./http";

export const MAX_BATCH = 25;

export interface BatchRequest {
  method: "GET";
  url: string;
}
export interface BatchResult {
  statusCode: number;
  result: unknown;
}

export function buildBatchBody(requests: BatchRequest[]) {
  if (requests.length === 0 || requests.length > MAX_BATCH) {
    throw new Error(`Composite Batch takes 1 to ${MAX_BATCH} sub-requests.`);
  }
  for (const r of requests) {
    if (r.method !== "GET") throw new Error("Composite Batch is read-only: GET sub-requests only.");
    if (!r.url.startsWith(`${SF_API_VERSION}/`)) throw new Error("Sub-request URL must be versioned and relative.");
  }
  return { haltOnError: false, batchRequests: requests };
}

export interface SearchHit {
  id: string;
  type: SearchableObject;
  name: string;
}

export function buildSearchBody(rawTerm: unknown, objects: readonly string[] = SEARCHABLE_OBJECTS, limit = 20) {
  const term = cleanSearchTerm(rawTerm);
  if (!term) throw new Error("Search term must be 2 to 100 characters.");
  const names = objects.filter((o): o is SearchableObject => (SEARCHABLE_OBJECTS as readonly string[]).includes(o));
  if (names.length === 0) throw new Error("No searchable objects selected.");
  return {
    q: escapeSoslTerm(term),
    fields: ["Id", "Name"],
    sobjects: names.map((name) => ({ name, fields: ["Id", "Name"], limit: 5 })),
    in: "ALL",
    overallLimit: Math.min(limit, 20),
  };
}

export function createReadonlyClient(creds: SfCredentials, fetchImpl: typeof fetch = fetch) {
  return {
    async compositeBatch(requests: BatchRequest[]): Promise<BatchResult[]> {
      const data = (await sfFetch(creds, "/composite/batch", { method: "POST", body: buildBatchBody(requests) }, fetchImpl)) as {
        results?: BatchResult[];
      };
      return data.results ?? [];
    },

    async search(term: unknown, objects?: readonly string[]): Promise<SearchHit[]> {
      const data = (await sfFetch(
        creds,
        "/parameterizedSearch",
        { method: "POST", body: buildSearchBody(term, objects) },
        fetchImpl,
      )) as { searchRecords?: { Id: string; Name?: string; attributes: { type: string } }[] };
      return (data.searchRecords ?? [])
        .filter((r) => isSfId(r.Id))
        .map((r) => ({ id: r.Id, type: r.attributes.type as SearchableObject, name: r.Name ?? r.Id }));
    },
  };
}

export type ReadonlySf = ReturnType<typeof createReadonlyClient>;

/** Builds the sub-request that runs one SOQL query. The caller supplies a vetted template. */
export function queryRequest(soql: string): BatchRequest {
  return { method: "GET", url: `${SF_API_VERSION}/query?q=${encodeURIComponent(soql)}` };
}

// WITH USER_MODE on SOQL follows the PRD. The REST API also enforces the OAuth user's own access.
const UM = " WITH USER_MODE";

/** User-scoped Plan Your Day reads. userId is validated, never interpolated unchecked. */
export function workspaceInitRequests(userId: string, scope: PipelineScope = "owner"): BatchRequest[] {
  if (!isSfId(userId)) throw new Error("Invalid user Id.");
  // owner: only your records. all: whatever your Salesforce user can read (sharing and FLS still apply).
  const own = (field: string) => (scope === "all" ? "" : ` WHERE ${field} = '${userId}'`);
  const w = (field: string, rest: string) => (scope === "all" ? `WHERE ${rest}` : `WHERE ${field} = '${userId}' AND ${rest}`);
  return [
    queryRequest(
      `SELECT Id, Name, AccountId, Account.Name, Amount, StageName, CloseDate, LastActivityDate, SystemModstamp FROM Opportunity ${w("OwnerId", "IsClosed = false AND Amount > 0")}${UM} ORDER BY Amount DESC LIMIT 50`,
    ),
    queryRequest(
      `SELECT Id, FirstName, LastName, Title, Company, Status, Rating FROM Lead ${w("OwnerId", "IsConverted = false")}${UM} ORDER BY CreatedDate DESC LIMIT 20`,
    ),
    queryRequest(
      `SELECT Id, Subject, WhatId, Status, Priority, ActivityDate FROM Task ${w("OwnerId", "IsClosed = false")}${UM} ORDER BY ActivityDate LIMIT 20`,
    ),
    queryRequest(
      `SELECT Id, Name, OpportunityId, Status, SystemModstamp FROM Quote${own("Opportunity.OwnerId")}${UM} ORDER BY LastModifiedDate DESC LIMIT 20`,
    ),
    queryRequest(
      `SELECT Id, OrderNumber, AccountId, Status, TotalAmount, SystemModstamp FROM Order${own("OwnerId")}${UM} ORDER BY LastModifiedDate DESC LIMIT 20`,
    ),
  ];
}

// Id key prefix -> object and the fields we read for it (allowlisted, never SELECT *).
const PINNED: Record<string, { object: string; fields: string }> = {
  "001": { object: "Account", fields: "Id, Name, Industry, AnnualRevenue" },
  "006": { object: "Opportunity", fields: "Id, Name, Amount, StageName, CloseDate, AccountId" },
  "003": { object: "Contact", fields: "Id, Name, Title, Email, AccountId" },
  "00Q": { object: "Lead", fields: "Id, Name, Title, Company, Status" },
  "0Q0": { object: "Quote", fields: "Id, Name, Status, GrandTotal, OpportunityId" },
  "801": { object: "Order", fields: "Id, OrderNumber, Status, TotalAmount, AccountId" },
};

/** One query per pinned record. Ids are validated; unknown prefixes are skipped. */
export function pinnedRecordRequests(ids: readonly string[]): { id: string; object: string; request: BatchRequest }[] {
  return ids.flatMap((id) => {
    if (!isSfId(id)) return [];
    const spec = PINNED[id.slice(0, 3)];
    if (!spec) return [];
    return [
      {
        id,
        object: spec.object,
        request: queryRequest(`SELECT ${spec.fields} FROM ${spec.object} WHERE Id = '${id}'${UM} LIMIT 1`),
      },
    ];
  });
}

const SNAPSHOT: Record<string, { object: string; fields: string }> = {
  "006": { object: "Opportunity", fields: "Id, Name, Amount, StageName, SystemModstamp" },
  "0Q0": { object: "Quote", fields: "Id, Name, Status, GrandTotal, SystemModstamp" },
  "801": { object: "Order", fields: "Id, OrderNumber, Status, TotalAmount, SystemModstamp" },
};

/** Fresh read of one Opportunity, Quote or Order incl. SystemModstamp (used after a 409 to refresh the UI). */
export function snapshotRequest(id: string): { object: string; request: BatchRequest } | null {
  const spec = isSfId(id) ? SNAPSHOT[id.slice(0, 3)] : undefined;
  if (!spec) return null;
  return { object: spec.object, request: queryRequest(`SELECT ${spec.fields} FROM ${spec.object} WHERE Id = '${id}'${UM} LIMIT 1`) };
}

/** Optional custom-metadata playbooks; the object may not exist in every org (the batch tolerates that). */
export const playbookRequest = (): BatchRequest =>
  queryRequest(
    "SELECT DeveloperName, Category__c, Display_Title__c, Subtitle__c, Prompt_Template__c, Sort_Order__c FROM Rocket_Playbook__mdt WHERE Is_Active__c = true ORDER BY Sort_Order__c LIMIT 20",
  );
