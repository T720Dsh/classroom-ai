import pytest
from fastapi.testclient import TestClient
from backend import main

@pytest.fixture(autouse=True)
def isolated_relationships():
    main.RELATIONSHIPS.clear()
    yield
    main.RELATIONSHIPS.clear()

def test_explicit_actions_and_session_isolation():
    c=TestClient(main.app)
    body={"session_id":"rel-api","npc":"li_ming","action":"help"}
    result=c.post("/api/relationships/action",json=body)
    assert result.status_code==200
    assert result.json()["state"]["relationships"]["li_ming"]==10
    assert result.json()["state"]["energy"]==4
    assert c.post("/api/relationships/action",json=body).status_code==409
    assert c.post("/api/relationships/state",json={"session_id":"other"}).json()["state"]["energy"]==6
    assert c.post("/api/relationships/action",json={**body,"action":"model_win"}).status_code==409
    assert c.post("/api/relationships/state",json={"session_id":"rel-api"}).json()["state"]["energy"]==4

def test_day_seven_terminal_and_input_validation():
    c=TestClient(main.app);body={"session_id":"week"}
    for day in range(1,8):
        result=c.post("/api/relationships/day",json=body)
        assert result.status_code==200
        assert result.json()["state"]["day"]==min(day+1,7)
    assert result.json()["state"]["ending"]=="needs_support"
    assert c.post("/api/relationships/day",json=body).status_code==409
    assert c.post("/api/relationships/action",json={**body,"npc":"li_ming","action":"talk"}).status_code==409
    assert c.post("/api/relationships/state",json={"session_id":"../bad"}).status_code==422
    assert c.post("/api/relationships/action",json={"session_id":"week","action":"x"*17}).status_code==422
