import json
import sys
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config  # noqa: E402
import site_login  # noqa: E402
import store  # noqa: E402

SITE = f"http://{config.HOST}:{config.PORT}/api"


def call(list_name, action="", body=None):
    request = urllib.request.Request(f"{SITE}/{list_name}{'/' + action if action else ''}", data=None if body is None else json.dumps(body).encode(),
                                     headers={"Content-Type": "application/json", "Authorization": site_login.basic_auth()})
    try:
        with urllib.request.urlopen(request, timeout=config.MCP_CALL_TIMEOUT) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(json.loads(e.read() or b"{}").get("error", f"the site answered {e.code}")) from None


def entries(page):
    return [{"name": n, "group": g["name"], **page["details"].get(n, {}),
             **({"open_internship": True} if n in page.get("openInternships", []) else {})}
            for g in page["groups"] for n in g["items"]]


def matching(page, text):
    key = store.normalize(text)
    if not key:
        raise ValueError("nothing to search for")
    return [e for e in entries(page) if key in store.normalize(e["name"])]


def one(page, text):
    found = matching(page, text)
    exact = [e for e in found if store.normalize(e["name"]) == store.normalize(text)]
    if exact:
        return exact[0]
    if not found:
        raise LookupError(f"no entry named like '{text}'")
    if len(found) > 1:
        raise LookupError(f"more than one entry could be '{text}': {', '.join(e['name'] for e in found[:config.MATCH_LIMIT])}")
    return found[0]


def run(args):
    list_name, action = args["list"], args["action"]
    if list_name not in config.LISTS:
        raise ValueError(f"the list must be one of: {', '.join(config.LISTS)}")
    page = call(list_name)
    if action == "groups":
        return json.dumps({g["name"]: len(g["items"]) for g in page["groups"]}, ensure_ascii=False)
    if action == "list":
        return json.dumps([e for e in entries(page) if e["group"] == args.get("group")], ensure_ascii=False)
    if action == "find":
        return json.dumps(matching(page, args.get("name", ""))[:config.MATCH_LIMIT], ensure_ascii=False)
    if action == "add":
        call(list_name, body={"name": args.get("name"), **({"group": args["group"]} if args.get("group") else {})})
        return f"added {args.get('name')} to {list_name}"
    entry = one(page, args.get("name", ""))
    if action == "set":
        call(list_name, "details", {**args.get("details", {}), "name": entry["name"]})
    elif action == "applied":
        call(list_name, "details", {"name": entry["name"], "applied": entry.get("applied", 0) + 1})
    elif action == "remove":
        call(list_name, "remove", {"name": entry["name"]})
        return f"removed {entry['name']} from {list_name}"
    else:
        raise ValueError(f"no action '{action}'")
    return json.dumps(one(call(list_name), entry["name"]), ensure_ascii=False)


TOOL = {"name": "internships",
        "description": "The user's internship lists (the same records he sees on his internship site). Actions: groups "
                       "(each group and its count), list (the entries of one group), find (entries whose name contains "
                       "name), add (name, and group if any), set (details: applied, later, opens, deadline, checked; jobs "
                       "only checked as true or false; 0, false or an empty date removes it), applied (one more "
                       "application), remove. Returns entries as JSON, or what's wrong.",
        "inputSchema": {"type": "object", "required": ["list", "action"], "properties": {
            "list": {"type": "string", "enum": list(config.LISTS)},
            "action": {"type": "string", "enum": ["groups", "list", "find", "add", "set", "applied", "remove"]},
            "name": {"type": "string", "description": "an entry's name; part of it is enough"},
            "group": {"type": "string"},
            "details": {"type": "object", "description": "for set, like {\"deadline\": \"2027-01-15\", \"later\": true}"}}}}


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"null")
        answers = [a for a in (answer(m) for m in (body if isinstance(body, list) else [body])) if a is not None]
        if not answers:
            self.send_response(202)
            self.end_headers()
            return
        data = json.dumps(answers if isinstance(body, list) else answers[0]).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.send_error(405)

    def log_message(self, *args):
        pass


def answer(request):
    method, rid = request.get("method"), request.get("id")
    if rid is None:
        return None
    if method == "initialize":
        version = request.get("params", {}).get("protocolVersion", "2025-06-18")
        result = {"protocolVersion": version, "capabilities": {"tools": {}}, "serverInfo": {"name": config.MCP_NAME, "version": "1"}}
    elif method == "tools/list":
        result = {"tools": [{k: TOOL[k] for k in ("name", "description", "inputSchema")}]}
    elif method == "tools/call":
        params = request.get("params", {})
        try:
            if params.get("name") != TOOL["name"]:
                raise LookupError(f"no tool {params.get('name')}")
            text, failed = run(params.get("arguments") or {}), False
        except Exception as e:
            text, failed = f"{type(e).__name__}: {e}", True
        result = {"content": [{"type": "text", "text": str(text)}], "isError": failed}
    elif method == "ping":
        result = {}
    else:
        return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32601, "message": f"no method {method}"}}
    return {"jsonrpc": "2.0", "id": rid, "result": result}


if __name__ == "__main__":
    print(f"MCP server running at http://localhost:{config.MCP_PORT}", flush=True)
    ThreadingHTTPServer((config.HOST, config.MCP_PORT), Handler).serve_forever()
