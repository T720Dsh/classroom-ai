"""Run against a disposable local server; creates unique test sessions, never overwrites/deletes."""
import json
import os
import uuid
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError

base = os.environ.get("CLASSROOM_GAME_URL", "http://127.0.0.1:8091").rstrip("/")
url = urlparse(base)
if url.scheme != "http" or url.hostname not in ("localhost", "127.0.0.1"):
    raise ValueError("Disposable local HTTP endpoint required")

def post(route, body):
    req = Request(base + "/api/relationships/" + route, json.dumps(body).encode(), {"Content-Type":"application/json"})
    try:
        with urlopen(req, timeout=10) as result:
            return result.status, json.load(result)
    except HTTPError as error:
        return error.code, json.load(error)

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

source, dest = ("qa_" + uuid.uuid4().hex for _ in range(2))
status, acted = post("action", {"session_id":source,"npc":"li_ming","action":"help","expected_day":1})
require(status == 200, "Initial help failed")
status, exported = post("export", {"session_id":source})
require(status == 200, "Export failed")
save = json.loads(json.dumps(exported["save"]))
status, restored = post("import", {"session_id":dest,"save":save})
require(status == 200 and restored["state"] == acted["state"], "Restore snapshot mismatch")
status, _ = post("action", {"session_id":dest,"npc":"li_ming","action":"help","expected_day":1})
require(status == 409, "Daily limit lost on restore")
status, _ = post("import", {"session_id":dest,"save":save})
require(status == 409, "Existing destination overwritten")
status, again = post("export", {"session_id":dest})
require(status == 200 and again["save"] == save, "Restored save changed")
status, original = post("export", {"session_id":source})
require(status == 200 and original["save"] == save, "Original save changed")
print(json.dumps({"result":"PASS","day":save["day"],"energy":save["energy"],"used":save["used"],"roundtrip_equal":True,"duplicate_action":409,"overwrite":409}))
