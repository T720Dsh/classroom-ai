import os
import json
import pytest
from types import SimpleNamespace

os.environ["CLASSROOM_MODE"] = "mock"
from backend import main
from backend.main import app
from fastapi.testclient import TestClient

def test_chat_event_and_stream():
    client = TestClient(app)
    chat = client.post("/api/chat", json={"npc": "li_ming", "text": "hi", "session_id": "t1"})
    assert chat.status_code == 200
    event = client.post("/api/event", json={"event": "chair", "session_id": "t1"})
    assert event.status_code == 200
    stream = client.post("/api/chat/stream", json={"npc": "li_ming", "text": "next", "session_id": "t1"})
    assert stream.status_code == 200
    assert "delta" in stream.text and "done" in stream.text

def test_request_size_and_shape_limits():
    client = TestClient(app)
    assert client.post("/api/chat", json={"npc":"li_ming","text":""}).status_code == 422
    assert client.post("/api/chat", json={"npc":"li_ming","text":"x"*2001}).status_code == 422
    assert client.post("/api/event", json={"event":"x"*1001}).status_code == 422
    assert client.post("/api/chat", json={"npc":"li_ming","text":"hi","session_id":"bad value"}).status_code == 422
    assert client.post("/api/chat", json={"npc":"li_ming","text":"hi","session_id":123}).status_code == 422


def test_invalid_session_and_static_traversal():
    client = TestClient(app)
    assert client.post("/api/chat", json={"npc": "li_ming", "text": "hi", "session_id": "../bad"}).status_code == 422
    assert client.get("/static/../backend/main.py").status_code == 404

@pytest.fixture(autouse=True)
def isolated_state(monkeypatch):
    monkeypatch.setattr(main, "RUN_MODE", "mock")
    main.SESSIONS.clear()
    main.WORLD_EVENTS.clear()
    yield
    main.SESSIONS.clear()
    main.WORLD_EVENTS.clear()


def test_three_npcs_and_sessions_do_not_share_history():
    client = TestClient(app)
    for npc in ("li_ming", "teacher_wang", "zhang_xue"):
        result = client.post("/api/chat", json={"npc": npc, "text": npc, "session_id": "isolated"})
        assert result.status_code == 200
        assert result.json()["npc"] == npc
        assert main.SESSIONS["isolated"][npc][0]["content"] == npc
        assert len(main.SESSIONS["isolated"][npc]) == 2
    result = client.post("/api/chat", json={"npc": "li_ming", "text": "other", "session_id": "other"})
    assert result.status_code == 200
    assert len(main.SESSIONS["isolated"]["li_ming"]) == 2
    assert main.SESSIONS["other"]["li_ming"][0]["content"] == "other"


def test_api_timeout_returns_retryable_without_history(monkeypatch):
    async def unavailable(*args):
        raise TimeoutError("private diagnostic")
    monkeypatch.setattr(main, "run_call", unavailable)
    client = TestClient(app)
    for path, body in (("/api/chat", {"npc": "li_ming", "text": "hi"}),
                       ("/api/event", {"event": "chair"})):
        result = client.post(path, json={"session_id": "timeout", **body})
        assert result.status_code == 503
        assert result.json() == {"error": "llm_unavailable", "retryable": True}
        assert "private" not in result.text
    assert main.SESSIONS["timeout"]["li_ming"] == []


def test_sse_frames_parse_and_done_matches_history():
    client = TestClient(app)
    result = client.post("/api/chat/stream", json={"npc": "li_ming", "text": "hi", "session_id": "sse"})
    frames = [json.loads(line[6:]) for line in result.text.splitlines() if line.startswith("data: ")]
    assert frames[-1]["type"] == "done"
    assert "".join(frame["text"] for frame in frames if frame["type"] == "delta") == frames[-1]["reply"]
    assert main.SESSIONS["sse"]["li_ming"][-1]["content"] == frames[-1]["reply"]


def test_openai_sse_uses_real_stream_and_closes_provider(monkeypatch):
    calls = []
    closed = []
    class ProviderStream:
        def __iter__(self):
            yield SimpleNamespace(choices=[])
            for text in ("你好", "同学"):
                yield SimpleNamespace(choices=[SimpleNamespace(delta=SimpleNamespace(content=text))])
        def close(self):
            closed.append(True)
    def create(**kwargs):
        calls.append(kwargs)
        return ProviderStream()
    monkeypatch.setattr(main, "RUN_MODE", "openai")
    monkeypatch.setattr(main, "get_client", lambda: SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create))))
    response = TestClient(app).post("/api/chat/stream", json={"npc": "li_ming", "text": "hi", "session_id": "provider"})
    frames = [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: ")]
    assert [frame["text"] for frame in frames if frame["type"] == "delta"] == ["你好", "同学"]
    assert frames[-1]["reply"] == "你好同学"
    assert calls[0]["stream"] is True
    assert closed == [True]


def test_openai_stream_failure_closes_and_never_commits_partial_history(monkeypatch):
    closed = []
    class BrokenStream:
        def __iter__(self):
            yield SimpleNamespace(choices=[SimpleNamespace(delta=SimpleNamespace(content="partial"))])
            raise RuntimeError("private API key or path")
        def close(self):
            closed.append(True)
    monkeypatch.setattr(main, "RUN_MODE", "openai")
    monkeypatch.setattr(main, "get_client", lambda: SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=lambda **kwargs: BrokenStream()))))
    response = TestClient(app).post("/api/chat/stream", json={"npc": "li_ming", "text": "hi", "session_id": "broken"})
    frames = [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: ")]
    assert frames[-1]["type"] == "error"
    assert not any(frame["type"] == "done" for frame in frames)
    assert "private" not in response.text
    assert main.SESSIONS["broken"]["li_ming"] == []
    assert closed == [True]


@pytest.mark.parametrize("fail", [False, True])
def test_local_stream_closes_underlying_generator(monkeypatch, fail):
    closed = []
    class FakeStream:
        def __iter__(self):
            yield {"choices": []}
            yield {"choices": [{"delta": {"content": "你好"}}]}
            if fail:
                raise ValueError("private native path")
        def close(self):
            closed.append(True)
    class FakeModel:
        def create_chat_completion(self, **kwargs):
            assert kwargs["stream"] is True
            return FakeStream()
    monkeypatch.setattr(main, "RUN_MODE", "local")
    monkeypatch.setattr(main, "get_local_llm", lambda: FakeModel())
    response = TestClient(app).post("/api/chat/stream", json={"npc": "li_ming", "text": "hi", "session_id": "localclose"})
    frames = [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: ")]
    assert closed == [True]
    assert frames[-1]["type"] == ("error" if fail else "done")
    assert "private" not in response.text
    if fail:
        assert main.SESSIONS["localclose"]["li_ming"] == []
