// Lightning deep links (PRD FR-6.1 / API step 7). Pure: validates host, object and Id before building a URL.
import { isSalesforceInstanceUrl, isSfId } from "./guards";

export const LINKABLE_OBJECTS = ["Account", "Opportunity", "Contact", "Lead", "Quote", "Order", "Task"] as const;
export type LinkableObject = (typeof LINKABLE_OBJECTS)[number];

const isLinkable = (o: string): o is LinkableObject => (LINKABLE_OBJECTS as readonly string[]).includes(o);

export function lightningRecordUrl(instanceUrl: string | undefined, object: string, id: string | undefined): string | null {
  if (!instanceUrl || !isSalesforceInstanceUrl(instanceUrl) || !isLinkable(object) || !isSfId(id)) return null;
  return `${new URL(instanceUrl).origin}/lightning/r/${object}/${id}/view`;
}

export function lightningListUrl(instanceUrl: string | undefined, object: string): string | null {
  if (!instanceUrl || !isSalesforceInstanceUrl(instanceUrl) || !isLinkable(object)) return null;
  return `${new URL(instanceUrl).origin}/lightning/o/${object}/list`;
}

export const SIGN_IN_URL = "/api/auth/signin?callbackUrl=/";
