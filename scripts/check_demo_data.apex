System.debug('CHECK Accounts: '  + [SELECT COUNT() FROM Account WHERE Name LIKE 'Demo %']);
System.debug('CHECK Contacts: '  + [SELECT COUNT() FROM Contact WHERE Account.Name LIKE 'Demo %']);
System.debug('CHECK Standard price book entries: ' + [SELECT COUNT() FROM PricebookEntry WHERE Pricebook2.IsStandard = true AND Product2.Name LIKE 'Demo %']);
System.debug('CHECK Opportunities: ' + [SELECT COUNT() FROM Opportunity WHERE Name LIKE 'Demo Deal%']);
System.debug('CHECK Cases: '     + [SELECT COUNT() FROM Case WHERE Subject LIKE 'Demo:%']);
System.debug('CHECK Orders: '    + [SELECT COUNT() FROM Order WHERE Account.Name LIKE 'Demo %']);
System.debug('CHECK Order products: ' + [SELECT COUNT() FROM OrderItem WHERE Order.Account.Name LIKE 'Demo %']);