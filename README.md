# paia-internships

The user's internship lists: a website, with an MCP route that gives agents the same.

1. `cp .env.example .env`, then fill it in: `MONGODB_URI` (a MongoDB connection string), `NAME` and `PASSWORD` (the sign-in).
2. `bash install.sh`: the site on port 4321, on this machine's localhost only, started now and at every boot. Agents connect at `http://127.0.0.1:4321/mcp`, signed in with the same name and password.

`npm test` runs the tests.
