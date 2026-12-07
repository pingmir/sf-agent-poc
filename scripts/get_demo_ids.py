from src.sf_client import get_sf_readonly

sf = get_sf_readonly()
soql = "SELECT Id, Name, StageName, Amount FROM Opportunity WHERE Name LIKE 'Demo Deal%' ORDER BY Name"
for r in sf.query(soql)["records"]:
    print(r["Id"], "|", r["Name"], "|", r["StageName"], "|", r["Amount"])