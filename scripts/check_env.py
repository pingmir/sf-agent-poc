import os, sys
from dotenv import load_dotenv

load_dotenv()
need = ["ANTHROPIC_API_KEY", "SF_USERNAME", "SF_PASSWORD", "SF_TOKEN"]
missing = [k for k in need if not os.getenv(k)]
if missing:
    sys.exit(f"Missing in .env: {missing}")

from src.sf_client import get_sf
sf = get_sf()
print("Salesforce OK. Accounts:", sf.query("SELECT COUNT() FROM Account")["totalSize"])