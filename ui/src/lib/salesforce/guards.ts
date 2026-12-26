// Input guards for anything that reaches Salesforce. TS counterpart of src/guards.py.

const SF_ID = /^(?:[a-zA-Z0-9]{15}|[a-zA-Z0-9]{18})$/;

export const isSfId = (v: unknown): v is string => typeof v === "string" && SF_ID.test(v);

/** Objects the Attach lookup may search. */
export const SEARCHABLE_OBJECTS = ["Account", "Opportunity", "Contact", "Lead", "Quote", "Order"] as const;
export type SearchableObject = (typeof SEARCHABLE_OBJECTS)[number];

// SOSL reserved characters (Salesforce docs): ? & | ! { } [ ] ( ) ^ ~ * : \ " ' + -
const SOSL_RESERVED = /[?&|!{}[\]()^~*:\\"'+-]/g;

export function escapeSoslTerm(term: string): string {
  return term.replace(SOSL_RESERVED, (c) => `\\${c}`);
}

/** Returns the cleaned term, or null if it is unusable (too short, too long, control chars). */
export function cleanSearchTerm(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.replace(/[\u0000-\u001f\u007f]/g, " ").trim().replace(/\s+/g, " ");
  return t.length >= 2 && t.length <= 100 ? t : null;
}

const HOST_OK = /(^|\.)(salesforce\.com|force\.com|salesforce\.mil|force\.mil|sfcrmproducts\.cn)$/i;

/** instance_url comes from a token response; never call a host that is not Salesforce. */
export function isSalesforceInstanceUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && HOST_OK.test(u.hostname);
  } catch {
    return false;
  }
}

export function soqlString(value: string): string {
  return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}
