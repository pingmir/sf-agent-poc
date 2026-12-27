// Salesforce write #3: the Apex REST order command (PRD 8.2, 9). Needs `confirmed === true` (the user's click).
// Apex re-checks the gates, locks the record (FOR UPDATE) and compares SystemModstamp; a stale stamp is HTTP 409.
import type { OrderAction } from "../record-schemas";
import { sfFetch, type SfCredentials } from "./http";

export interface OrderCommandInput {
  action: OrderAction;
  recordId: string;
  systemModstamp: string;
  idempotencyKey: string;
  confirmed: boolean;
}

export interface OrderCommandResult {
  ok: boolean;
  recordId?: string;
  orderId?: string;
  status?: string;
  systemModstamp?: string;
  message?: string;
}

export async function callOrderCommand(
  creds: SfCredentials,
  input: OrderCommandInput,
  fetchImpl: typeof fetch = fetch,
): Promise<OrderCommandResult> {
  if (input.confirmed !== true) throw new Error("Order command requires explicit user confirmation.");
  return (await sfFetch(
    creds,
    "/salesrocket/v1/order-command",
    {
      method: "POST",
      apex: true,
      headers: { "Idempotency-Key": input.idempotencyKey },
      body: { action: input.action, recordId: input.recordId, systemModstamp: input.systemModstamp, idempotencyKey: input.idempotencyKey },
    },
    fetchImpl,
  )) as OrderCommandResult;
}
