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

@pytest.mark.parametrize("successful", [True, False])
def test_completed_week_backup_restores_terminal_and_preserves_source(successful):
    from backend.relationships import ClassDay, NPCS, act, next_day
    state = ClassDay()
    for _ in range(7):
        if successful:
            for npc in NPCS: state = act(state, npc, "help")
        state = next_day(state)
    source = "terminal-source-" + str(successful)
    dest = "terminal-dest-" + str(successful)
    main.RELATIONSHIPS[source] = state
    main.RELATIONSHIPS.pop(dest, None)
    try:
        c = TestClient(main.app)
        saved = c.post("/api/relationships/export", json={"session_id":source}).json()["save"]
        before = state.snapshot()
        restored = c.post("/api/relationships/import", json={"session_id":dest,"save":saved})
        assert restored.status_code == 200
        assert restored.json()["state"] == before
        assert restored.json()["state"]["ending"] == ("connected" if successful else "needs_support")
        assert c.post("/api/relationships/day", json={"session_id":dest,"expected_day":7}).status_code == 409
        assert c.post("/api/relationships/action", json={"session_id":dest,"expected_day":7,"npc":"li_ming","action":"talk"}).status_code == 409
        assert c.post("/api/relationships/export", json={"session_id":dest}).json()["save"] == saved
        assert main.RELATIONSHIPS[source].snapshot() == before
    finally:
        for sid in (source, dest): main.RELATIONSHIPS.pop(sid, None)
