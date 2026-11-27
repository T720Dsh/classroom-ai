import copy
import pytest
from fastapi.testclient import TestClient
from backend import main
from backend.relationship_save import decode_save

def backup():
    return {"format":"classroom-relationships","version":1,"rules_version":1,"day":2,"energy":4,"stress":15,"relationships":{"li_ming":10,"zhang_xue":0,"chen_hao":0},"used":[["li_ming","help"]],"ending":None}

@pytest.mark.parametrize("patch",[{"day":True},{"energy":6},{"day":8},{"stress":float("nan")},{"version":True},{"used":[["li_ming","help"]]*2},{"relationships":{}},{"ending":"connected"}])
def test_corrupt_save_rejected(patch):
    with pytest.raises(ValueError): decode_save({**backup(),**patch})

def test_export_import_roundtrip_and_never_overwrite():
    c=TestClient(main.app);source="save-source-fixture";dest="save-dest-fixture"
    for sid in (source,dest):main.RELATIONSHIPS.pop(sid,None)
    try:
        c.post("/api/relationships/action",json={"session_id":source,"npc":"li_ming","action":"help"})
        saved=c.post("/api/relationships/export",json={"session_id":source}).json()["save"]
        result=c.post("/api/relationships/import",json={"session_id":dest,"save":saved})
        assert result.status_code==200
        assert result.json()["state"]==main.RELATIONSHIPS[source].snapshot()
        assert c.post("/api/relationships/import",json={"session_id":dest,"save":saved}).status_code==409
        assert c.post("/api/relationships/action",json={"session_id":dest,"npc":"li_ming","action":"help"}).status_code==409
        assert c.post("/api/relationships/import",json={"session_id":"invalid-fixture","save":{**saved,"energy":99}}).status_code==422
        assert "invalid-fixture" not in main.RELATIONSHIPS
    finally:
        for sid in (source,dest):main.RELATIONSHIPS.pop(sid,None)
