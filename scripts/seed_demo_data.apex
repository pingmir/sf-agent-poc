Savepoint sp = Database.setSavepoint();
try {
    Pricebook2 std = [SELECT Id FROM Pricebook2 WHERE IsStandard = true LIMIT 1];

    // 1. Five Accounts
    String[] names = new String[]{'Acme','Globex','Initech','Umbrella','Hooli'};
    List<Account> accts = new List<Account>();
    for (String n : names) {
        accts.add(new Account(
            Name = 'Demo ' + n, Industry = 'Technology', AnnualRevenue = 5000000,
            BillingStreet = '1 Main St', BillingCity = 'Toronto', BillingPostalCode = 'M5V 1A1'));
    }
    insert accts;

    // 2. Two Contacts per Account
    List<Contact> contacts = new List<Contact>();
    for (Integer i = 0; i < accts.size(); i++) {
        for (Integer j = 1; j <= 2; j++) {
            contacts.add(new Contact(
                AccountId = accts[i].Id, FirstName = 'Demo' + j, LastName = names[i] + ' Contact' + j,
                Email = 'contact' + j + '@' + names[i].toLowerCase() + '.example.com',
                Title = (j == 1) ? 'VP Operations' : 'Procurement Lead'));
        }
    }
    insert contacts;

    // 3. Three Products with Standard Price Book prices
    String[] pn = new String[]{'Demo Widget','Demo Gadget','Demo Service Plan'};
    Decimal[] pp = new Decimal[]{100, 250, 1200};
    List<Product2> prods = new List<Product2>();
    for (String n : pn) {
        prods.add(new Product2(Name = n, IsActive = true, ProductCode = n.replace(' ', '-').toUpperCase()));
    }
    insert prods;
    List<PricebookEntry> pbes = new List<PricebookEntry>();
    for (Integer i = 0; i < prods.size(); i++) {
        pbes.add(new PricebookEntry(Pricebook2Id = std.Id, Product2Id = prods[i].Id, UnitPrice = pp[i], IsActive = true));
    }
    insert pbes;

    // 4. Eight Opportunities: different stages and close dates
    Date eom = Date.today().toStartOfMonth().addMonths(1).addDays(-1);
    String[] stages = new String[]{'Qualification','Proposal/Price Quote','Negotiation/Review','Needs Analysis',
                                   'Value Proposition','Prospecting','Closed Won','Closed Lost'};
    Decimal[] amts = new Decimal[]{60000, 85000, 30000, 120000, 45000, 70000, 90000, 15000};
    Date[] closes = new Date[]{eom, eom, eom, eom.addDays(20), eom.addDays(45), eom.addDays(75),
                               Date.today().addDays(-20), Date.today().addDays(-40)};
    List<Opportunity> opps = new List<Opportunity>();
    for (Integer i = 0; i < 8; i++) {
        opps.add(new Opportunity(
            Name = 'Demo Deal ' + (i + 1), AccountId = accts[Math.mod(i, 5)].Id,
            StageName = stages[i], CloseDate = closes[i], Amount = amts[i]));
    }
    insert opps;

    // 5. Three Cases
    List<Case> cases = new List<Case>{
        new Case(AccountId = accts[0].Id, ContactId = contacts[0].Id, Subject = 'Demo: Login issue',     Status = 'New',       Priority = 'High',   Origin = 'Email'),
        new Case(AccountId = accts[1].Id, ContactId = contacts[2].Id, Subject = 'Demo: Invoice question', Status = 'Working',   Priority = 'Medium', Origin = 'Phone'),
        new Case(AccountId = accts[2].Id, ContactId = contacts[4].Id, Subject = 'Demo: Delivery delay',   Status = 'Escalated', Priority = 'High',   Origin = 'Web')
    };
    insert cases;

    // 6. Three Draft Orders on the Standard Price Book, with Order Products
    List<Order> orders = new List<Order>();
    for (Integer i = 0; i < 3; i++) {
        orders.add(new Order(
            AccountId = accts[i].Id, EffectiveDate = Date.today(), Status = 'Draft', Pricebook2Id = std.Id,
            BillingStreet = '1 Main St', BillingCity = 'Toronto', BillingPostalCode = 'M5V 1A1'));
    }
    insert orders;

    List<OrderItem> items = new List<OrderItem>{
        new OrderItem(OrderId = orders[0].Id, PricebookEntryId = pbes[0].Id, Quantity = 10, UnitPrice = pp[0]),  // 1,000
        new OrderItem(OrderId = orders[1].Id, PricebookEntryId = pbes[1].Id, Quantity = 10, UnitPrice = pp[1]),  // 2,500
        new OrderItem(OrderId = orders[2].Id, PricebookEntryId = pbes[2].Id, Quantity = 45, UnitPrice = pp[2])   // 54,000 (over the review limit)
    };
    insert items;

    System.debug('DEMO DATA CREATED: ' + accts.size() + ' accounts, ' + contacts.size() + ' contacts, '
        + prods.size() + ' products, ' + opps.size() + ' opportunities, ' + cases.size() + ' cases, '
        + orders.size() + ' orders, ' + items.size() + ' order products');
} catch (Exception e) {
    Database.rollback(sp);
    System.debug(LoggingLevel.ERROR, 'Rolled back. Reason: ' + e.getMessage());
}