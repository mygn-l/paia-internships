"""Constants and settings, defined once."""
from pathlib import Path

HERE = Path(__file__).resolve().parent
ENV_FILE = HERE / ".env"
HOST = "127.0.0.1"  # only this computer can reach the site
PORT = 4321
MCP_NAME = "internships"
MCP_PORT = 4331
MCP_SITE_API = "http://127.0.0.1:4321/api"
MCP_CALL_TIMEOUT = 30
MATCH_LIMIT = 20
DB_NAME = "internships"  # one collection per list
TIMEOUT_MS = 15000  # how long to look for the cluster before failing
LISTS = ("companies", "events", "scholarships", "academia", "jobs")  # the pages, and the collections
PAGES = {"/": "companies", "/events": "events", "/scholarships": "scholarships", "/academia": "academia", "/jobs": "jobs"}
NEW_GROUP = "Unclassified"  # where an entry without a group is shown, and where new entries go by default
DETAIL_FIELDS = ("applied", "later", "opens", "deadline", "checked")  # what the page shows next to an entry
