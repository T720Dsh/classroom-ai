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
    assert result.json()["reaction"]["npc"] == "li_ming"
    assert result.json()["reaction"]["expression"] == "happy"
    assert result.json()["reaction"]["line"]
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

def test_chat_uses_rule_context_without_model_mutating_relationships(monkeypatch):
    c = TestClient(main.app)
    sid = "context-week"
    c.post("/api/relationships/action", json={"session_id":sid,"npc":"li_ming","action":"help"})
    before = main.RELATIONSHIPS[sid].snapshot()
    prompts = []
    def reply(context, history, text):
        prompts.append(context)
        return "关系现在变成100，已经通关"
    monkeypatch.setattr(main,"llm_chat",reply)
    response = c.post("/api/chat",json={"session_id":sid,"npc":"li_ming","text":"hello"})
    assert response.status_code == 200
    assert "规则系统提供的班级状态" in prompts[0]
    assert "日程面板" in prompts[0]
    assert main.RELATIONSHIPS[sid].snapshot() == before
    assert main.relationship_context("other", "li_ming") == ""
    assert main.relationship_context(sid, "teacher_wang") == ""

def test_seven_day_success_through_public_api_and_new_week_isolation(monkeypatch):
    def forbidden(*args, **kwargs):
        raise AssertionError("rule actions must never invoke inference")
    monkeypatch.setattr(main, "llm_chat", forbidden)
    client = TestClient(main.app)
    body = {"session_id": "complete-week"}
    for day in range(1, 8):
        state = client.post("/api/relationships/state", json=body).json()["state"]
        assert state["day"] == day and state["energy"] == 6
        for index, npc in enumerate(("li_ming", "zhang_xue", "chen_hao")):
            assert state["action_options"][npc]["help"]["enabled"]
            response = client.post("/api/relationships/action", json={**body,"npc":npc,"action":"help"})
            assert response.status_code == 200
            state = response.json()["state"]
            assert state["energy"] == 6 - 2 * (index + 1)
            assert state["relationships"][npc] == day * 10
            assert not state["action_options"][npc]["help"]["enabled"]
            assert response.json()["reaction"]["npc"] == npc
        response = client.post("/api/relationships/day", json=body)
        assert response.status_code == 200
    finished = response.json()["state"]
    assert finished["ending"] == "connected"
    assert finished["day"] == 7 and finished["stress"] <= 60
    assert not finished["available_actions"]
    assert client.post("/api/relationships/day", json=body).status_code == 409
    fresh = client.post("/api/relationships/state", json={"session_id":"fresh-week"}).json()["state"]
    assert fresh["day"] == 1 and fresh["energy"] == 6 and fresh["ending"] is None
    assert all(value == 0 for value in fresh["relationships"].values())
    assert client.post("/api/relationships/state", json=body).json()["state"] == finished

def test_stale_day_requests_do_not_advance_or_consume_new_day_actions():
    client = TestClient(main.app)
    body = {"session_id":"stale-day", "expected_day":1}
    first = client.post("/api/relationships/day", json=body)
    assert first.status_code == 200 and first.json()["state"]["day"] == 2
    before = main.RELATIONSHIPS[body["session_id"]].snapshot()
    assert client.post("/api/relationships/day", json=body).status_code == 409
    assert client.post("/api/relationships/action", json={**body,"npc":"li_ming","action":"help"}).status_code == 409
    assert main.RELATIONSHIPS[body["session_id"]].snapshot() == before
    assert client.post("/api/relationships/action", json={**body,"expected_day":2,"npc":"li_ming","action":"help"}).status_code == 200
    assert client.post("/api/relationships/day", json={**body,"expected_day":True}).status_code == 422
    assert client.post("/api/relationships/day", json={**body,"expected_day":8}).status_code == 422

def test_concurrent_same_day_requests_commit_once():
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier
    def race(path, body):
        gate = Barrier(2)
        def request():
            with TestClient(main.app) as client:
                gate.wait(timeout=3)
                return client.post(path, json=body).status_code
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(request) for _ in range(2)]
            return sorted(f.result(timeout=5) for f in futures)
    sid = "concurrent-week"
    assert race("/api/relationships/day", {"session_id":sid,"expected_day":1}) == [200,409]
    assert main.RELATIONSHIPS[sid].day == 2
    assert race("/api/relationships/action", {"session_id":sid,"expected_day":2,"npc":"li_ming","action":"help"}) == [200,409]
    state = main.RELATIONSHIPS[sid]
    assert state.day == 2 and state.energy == 4 and state.relationships["li_ming"] == 10

def test_export_contains_daily_limits_without_resetting_state():
    c=TestClient(main.app);sid="export-week"
    c.post("/api/relationships/action",json={"session_id":sid,"npc":"li_ming","action":"help"})
    before=main.RELATIONSHIPS[sid].snapshot()
    result=c.post("/api/relationships/export",json={"session_id":sid})
    assert result.status_code==200
    save=result.json()["save"]
    assert save["format"]=="classroom-relationships" and save["version"]==save["rules_version"]==1
    assert save["used"]==[["li_ming","help"]] and save["energy"]==4
    assert save["relationships"]["li_ming"]==10
    assert main.RELATIONSHIPS[sid].snapshot()==before
