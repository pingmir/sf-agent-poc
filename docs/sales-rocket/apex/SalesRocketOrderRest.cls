/**
 * REFERENCE IMPLEMENTATION, UNTESTED. Review before deploying; deploy to a sandbox or developer org first.
 *
 * Sales Rocket order command (PRD sections 8.2, 9, 11, 12).
 *   POST /services/apexrest/salesrocket/v1/order-command
 *   Headers: Idempotency-Key: <uuid>
 *   Body:    { "action": "generateQuote|checkClearance|submitApprovals|submitOrder",
 *              "recordId": "<Opportunity Id for generateQuote, Quote Id otherwise>",
 *              "systemModstamp": "<SystemModstamp the rep last saw>",
 *              "idempotencyKey": "<uuid>" }
 *   200  { ok, recordId, orderId?, status, systemModstamp }
 *   409  { errorCode: "STALE_RECORD" }   record changed since the rep loaded it (optimistic concurrency)
 *   422  { errorCode: "GATE_FAILED" }    a pre-flight gate failed (the Next.js app also checks gates)
 *
 * What it does: locks the record (FOR UPDATE), compares SystemModstamp, checks the gate, does the DML inside a
 * Savepoint, logs to Rocket_Action_Log__c and publishes Order_Submitted__e when they exist (both optional).
 * Everything runs in user mode (WITH USER_MODE / AccessLevel.USER_MODE) so the caller's CRUD and FLS apply.
 *
 * Known gaps to decide on: the approval step only moves Quote.Status (swap in Approval.ProcessSubmitRequest if you
 * have an approval process); the PO / billing gates are placeholders; the Status values are the standard Quote
 * picklist and may differ in your org; "FOR UPDATE" together with "WITH USER_MODE" was not verified here.
 *
 * Setup: Developer Console > File > New > Apex Class > SalesRocketOrderRest, paste, save. Give the integration
 * user's profile or permission set access to this class (Setup > Apex Classes > Security).
 */
@RestResource(urlMapping='/salesrocket/v1/order-command')
global with sharing class SalesRocketOrderRest {

    global class Req {
        public String action;
        public String recordId;
        public String systemModstamp;
        public String idempotencyKey;
    }

    global class Res {
        public Boolean ok = true;
        public String recordId;
        public String orderId;
        public String status;
        public String systemModstamp;
        public String message;
    }

    private class GateException extends Exception {}
    private class StaleException extends Exception {}

    @HttpPost
    global static void run() {
        RestResponse res = RestContext.response;
        res.addHeader('Content-Type', 'application/json');
        Req r;
        try {
            r = (Req) JSON.deserialize(RestContext.request.requestBody.toString(), Req.class);
        } catch (Exception e) {
            fail(res, 400, 'BAD_REQUEST', 'Body is not valid JSON.');
            return;
        }
        String key = RestContext.request.headers.get('Idempotency-Key');
        if (String.isBlank(key)) key = r.idempotencyKey;
        if (String.isBlank(key) || String.isBlank(r.action) || String.isBlank(r.recordId) || String.isBlank(r.systemModstamp)) {
            fail(res, 400, 'BAD_REQUEST', 'action, recordId, systemModstamp and an Idempotency-Key are required.');
            return;
        }
        Id recordId;
        Datetime seen;
        try {
            recordId = (Id) r.recordId;
            seen = (Datetime) JSON.deserialize('"' + r.systemModstamp + '"', Datetime.class);
        } catch (Exception e) {
            fail(res, 400, 'BAD_REQUEST', 'recordId or systemModstamp is malformed.');
            return;
        }

        // Duplicate request within the log's retention: answer it as done (the BFF also dedupes in Redis for 24 h).
        if (alreadyProcessed(key)) {
            respond(res, 200, okResult(recordId, null, 'Already processed.', null, null));
            return;
        }

        Savepoint sp = Database.setSavepoint();
        try {
            Res out;
            if (r.action == 'generateQuote') out = generateQuote(recordId, seen);
            else if (r.action == 'checkClearance') out = moveQuote(recordId, seen, 'Draft', 'Needs Review', true);
            else if (r.action == 'submitApprovals') out = moveQuote(recordId, seen, 'Needs Review', 'In Review', false);
            else if (r.action == 'submitOrder') out = submitOrder(recordId, seen);
            else {
                fail(res, 400, 'BAD_REQUEST', 'Unknown action.');
                return;
            }
            logAction(key, r.action, recordId);
            if (r.action == 'submitOrder' && out.orderId != null) publishSubmitted(out.orderId);
            respond(res, 200, out);
        } catch (StaleException e) {
            Database.rollback(sp);
            fail(res, 409, 'STALE_RECORD', 'The record was changed by someone else.');
        } catch (GateException e) {
            Database.rollback(sp);
            fail(res, 422, 'GATE_FAILED', e.getMessage());
        } catch (Exception e) {
            Database.rollback(sp);
            fail(res, 500, 'SERVER_ERROR', e.getTypeName() + ': ' + e.getMessage());
        }
    }

    // ---- actions ----------------------------------------------------------------------------------------------

    private static Res generateQuote(Id oppId, Datetime seen) {
        // Row lock plus the optimistic-concurrency check.
        Opportunity opp = [SELECT Id, Name, SystemModstamp FROM Opportunity WHERE Id = :oppId WITH USER_MODE LIMIT 1 FOR UPDATE];
        assertFresh(opp.SystemModstamp, seen);
        Integer products = [SELECT COUNT() FROM OpportunityLineItem WHERE OpportunityId = :oppId WITH USER_MODE];
        if (products == 0) throw new GateException('Add products to the opportunity before generating a quote.');
        Quote q = new Quote(Name = opp.Name + ' - Quote', OpportunityId = oppId, Status = 'Draft');
        Database.insert(new List<Quote>{ q }, AccessLevel.USER_MODE);
        return okResult(q.Id, null, 'Draft', null, 'Quote created.');
    }

    /** Generic Quote status step. requirePositiveTotal doubles as the placeholder "pricing & tax clearance" gate. */
    private static Res moveQuote(Id quoteId, Datetime seen, String fromStatus, String toStatus, Boolean requirePositiveTotal) {
        Quote q = [SELECT Id, Status, GrandTotal, SystemModstamp FROM Quote WHERE Id = :quoteId WITH USER_MODE LIMIT 1 FOR UPDATE];
        assertFresh(q.SystemModstamp, seen);
        if (q.Status != fromStatus) throw new GateException('Quote must be in status "' + fromStatus + '" (it is "' + q.Status + '").');
        if (requirePositiveTotal && (q.GrandTotal == null || q.GrandTotal <= 0)) throw new GateException('Quote total must be greater than zero.');
        q.Status = toStatus;
        Database.update(new List<Quote>{ q }, AccessLevel.USER_MODE);
        Quote after = [SELECT Id, Status, SystemModstamp FROM Quote WHERE Id = :quoteId WITH USER_MODE LIMIT 1];
        return okResult(after.Id, null, after.Status, after.SystemModstamp, null);
    }

    private static Res submitOrder(Id quoteId, Datetime seen) {
        Quote q = [SELECT Id, Status, AccountId, OpportunityId, Pricebook2Id, SystemModstamp FROM Quote WHERE Id = :quoteId WITH USER_MODE LIMIT 1 FOR UPDATE];
        assertFresh(q.SystemModstamp, seen);
        if (q.Status != 'Approved') throw new GateException('Quote must be Approved before an order can be submitted.');
        // TODO: PO, billing and legal gates (PRD 4.5): add checks on your own fields here.
        if (![SELECT Id FROM Order WHERE QuoteId = :quoteId WITH USER_MODE LIMIT 1].isEmpty()) {
            throw new GateException('An order already exists for this quote.');
        }
        Order o = new Order(
            AccountId = q.AccountId, OpportunityId = q.OpportunityId, QuoteId = q.Id,
            Pricebook2Id = q.Pricebook2Id, EffectiveDate = Date.today(), Status = 'Draft'
        );
        Database.insert(new List<Order>{ o }, AccessLevel.USER_MODE);

        // Bulk: one query, one insert, no DML or SOQL inside the loop.
        List<OrderItem> items = new List<OrderItem>();
        for (QuoteLineItem li : [SELECT PricebookEntryId, Quantity, UnitPrice FROM QuoteLineItem WHERE QuoteId = :quoteId WITH USER_MODE LIMIT 200]) {
            items.add(new OrderItem(OrderId = o.Id, PricebookEntryId = li.PricebookEntryId, Quantity = li.Quantity, UnitPrice = li.UnitPrice));
        }
        if (!items.isEmpty()) Database.insert(items, AccessLevel.USER_MODE);
        return okResult(q.Id, o.Id, 'Order created (Draft).', null, null);
    }

    // ---- helpers ----------------------------------------------------------------------------------------------

    private static void assertFresh(Datetime current, Datetime seen) {
        // Compare to the second: the client echoes the stamp it received, formatted with millisecond precision.
        if (current == null || seen == null || current.getTime() / 1000 != seen.getTime() / 1000) throw new StaleException();
    }

    private static Res okResult(Id recordId, Id orderId, String status, Datetime stamp, String message) {
        Res r = new Res();
        r.recordId = recordId;
        r.orderId = orderId;
        r.status = status;
        r.systemModstamp = stamp == null ? null : stamp.formatGmt('yyyy-MM-dd\'T\'HH:mm:ss.SSS\'Z\'');
        r.message = message;
        return r;
    }

    private static void respond(RestResponse res, Integer code, Res body) {
        res.statusCode = code;
        res.responseBody = Blob.valueOf(JSON.serialize(body, true));
    }

    private static void fail(RestResponse res, Integer code, String errorCode, String message) {
        res.statusCode = code;
        res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, String>{ 'errorCode' => errorCode, 'message' => message }));
    }

    // Optional audit + idempotency object (PRD 13.2). Dynamic so this class compiles without it.
    private static Boolean alreadyProcessed(String key) {
        if (Schema.getGlobalDescribe().get('Rocket_Action_Log__c') == null) return false;
        List<SObject> hit = Database.query('SELECT Id FROM Rocket_Action_Log__c WHERE Idempotency_Key__c = :key LIMIT 1');
        return !hit.isEmpty();
    }

    private static void logAction(String key, String action, Id target) {
        Schema.SObjectType t = Schema.getGlobalDescribe().get('Rocket_Action_Log__c');
        if (t == null) return;
        SObject log = t.newSObject();
        log.put('Idempotency_Key__c', key);
        log.put('Action_Type__c', action);
        log.put('Target_Record_Id__c', String.valueOf(target));
        log.put('User__c', UserInfo.getUserId());
        Database.insert(new List<SObject>{ log }, AccessLevel.USER_MODE);
    }

    private static void publishSubmitted(Id orderId) {
        Schema.SObjectType t = Schema.getGlobalDescribe().get('Order_Submitted__e');
        if (t == null) return;
        SObject evt = t.newSObject();
        evt.put('Order_Id__c', String.valueOf(orderId));
        EventBus.publish(evt);
    }
}
