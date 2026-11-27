"""
Classroom AI — 后端
- POST /chat       玩家对某个 NPC 说话
- POST /event      场景事件（玩家做了某事），让 NPC 自动反应
- GET  /           静态文件（前端）
"""

import os
import json
import uuid
import asyncio
import threading
from pathlib import Path
from typing import Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

if __package__:
    from .personas import PERSONAS, EVENT_ROUTER_PROMPT
    from .inference import run_call, run_stream
    from .relationships import ClassDay, ACTIONS, act, next_day
    from .relationship_reactions import reaction
    from .relationship_save import decode_save
else:
    from personas import PERSONAS, EVENT_ROUTER_PROMPT
    from inference import run_call, run_stream
    from relationships import ClassDay, ACTIONS, act, next_day
    from relationship_reactions import reaction
    from relationship_save import decode_save

# ---------- 配置 ----------
ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

LLM_BASE_URL = os.getenv("LLM_BASE_URL", "https://api.deepseek.com/v1")
LLM_API_KEY = os.getenv("LLM_API_KEY", "").strip()
LLM_MODEL = os.getenv("LLM_MODEL", "deepseek-chat")
PORT = int(os.getenv("PORT", "8000"))

# 本地模型（llama-cpp-python）
LOCAL_MODEL_PATH = os.getenv("LOCAL_MODEL_PATH", "").strip()
LLM_TIMEOUT_SECONDS = float(os.getenv("LLM_TIMEOUT_SECONDS", "30"))
LLM_RETRIES = max(0, int(os.getenv("LLM_RETRIES", "1")))
_REQUESTED_MODE = os.getenv("CLASSROOM_MODE", "auto").strip().lower()

# 决定运行模式
if _REQUESTED_MODE in {"mock", "local", "openai"}:
    RUN_MODE = _REQUESTED_MODE
elif LOCAL_MODEL_PATH and Path(LOCAL_MODEL_PATH).exists():
    RUN_MODE = "local"
elif LLM_API_KEY:
    RUN_MODE = "openai"
else:
    RUN_MODE = "mock"
if RUN_MODE == "local" and not LOCAL_MODEL_PATH:
    RUN_MODE = "mock"

print(f"[classroom-ai] 运行模式: {RUN_MODE}")

# 本地模型懒加载
_local_llm = None
_local_llm_lock = threading.Lock()
_generation_lock = threading.Lock()
def get_local_llm():
    global _local_llm
    if _local_llm is None:
        with _local_llm_lock:
            if _local_llm is None:
                from llama_cpp import Llama
                _local_llm = Llama(
                    model_path=LOCAL_MODEL_PATH, n_ctx=2048, n_threads=6,
                    n_gpu_layers=0, verbose=False)
    return _local_llm

# OpenAI client 懒加载
_client = None
def get_client():
    global _client
    if RUN_MODE != "openai":
        return None
    if _client is None:
        from openai import OpenAI
        _client = OpenAI(base_url=LLM_BASE_URL, api_key=LLM_API_KEY)
    return _client


# ---------- 对话记忆（内存） ----------
# session_id -> { npc_id -> [ {"role","content"}, ... ] }
SESSIONS: Dict[str, Dict[str, List[dict]]] = {}
WORLD_EVENTS: Dict[str, List[str]] = {}
HISTORY_LIMIT = 20  # 每个 NPC 保留最近 N 条

def get_history(session_id: str, npc_id: str) -> List[dict]:
    SESSIONS.setdefault(session_id, {})
    return SESSIONS[session_id].setdefault(npc_id, [])

def push_history(session_id: str, npc_id: str, role: str, content: str):
    hist = get_history(session_id, npc_id)
    hist.append({"role": role, "content": content})
    # 只保留最近 HISTORY_LIMIT 条（不含 system）
    if len(hist) > HISTORY_LIMIT:
        del hist[: len(hist) - HISTORY_LIMIT]


# ---------- Mock 回复（没配 API key 时用） ----------
MOCK_LINES = {
    "teacher_wang": [
        "这位同学，你是哪个班的？怎么跑到我们教室来了？",
        "在我的课堂上不要乱跑，站好。",
        "有什么问题下课再说，现在保持安静。",
        "嗯……这个问题嘛，上课认真听就会了。",
    ],
    "li_ming": [
        "我去，你谁啊？新来的？",
        "卧槽你小心点，老王可严了，别在他面前搞事。",
        "嘿嘿，我跟你说，这门课挂科率超高的……",
        "你刚才那一脚帅啊，但估计要被骂了。",
    ],
    "zhang_xue": [
        "同学你好，请问你找哪位？",
        "教室是学习的地方，不要吵。",
        "有问题可以问我，我是班长张雪。",
    ],
    "chen_hao": [
        "哟！新来的？要不要一起打球？",
        "走，下课篮球场见！",
        "别怂，跟哥走。",
    ],
    "lin_qing": [
        "……（推了推眼镜）嗯？",
        "没什么事我继续看书了。",
    ],
    "wang_fang": [
        "你好呀，有什么事吗？",
        "别紧张，我们班挺好的。",
    ],
    "zhao_lei": [
        "嘿哥们，新来的？想不想搞点事？",
        "哎你再去把那黑板擦了，哈哈。",
        "老王不在，怕个毛。",
    ],
    "sun_jie": [
        "啊？你好……我刚在看数学书。",
        "这道题其实用拉格朗日中值定理就能解……",
    ],
    "zhou_min": [
        "哇，你这件衣服好好看，哪买的？",
        "哎你们听说了吗，下周要考试了。",
    ],
    "wu_peng": [
        "……（看了你一眼，没说话）",
        "随便吧。",
    ],
}
_mock_idx = {k: 0 for k in MOCK_LINES}

def mock_reply(npc_id: str) -> str:
    lines = MOCK_LINES.get(npc_id, ["……"])
    i = _mock_idx[npc_id]
    _mock_idx[npc_id] = (i + 1) % len(lines)
    return lines[i]


# ---------- LLM 输出清理 ----------
import re

def clean_llm_output(text: str) -> str:
    """Remove thinking tags, JSON wrappers, role prefixes, etc."""
    if not text:
        return ""
    t = text.strip()
    # Remove markdown code fences
    if t.startswith("```"):
        lines = t.split("\n")
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].startswith("```"):
            lines = lines[:-1]
        t = "\n".join(lines).strip()
    # Remove <think>...</think> blocks
    t = re.sub(r"<think>.*?</think>", "", t, flags=re.DOTALL).strip()
    # Remove common role prefixes
    t = re.sub(r"^(王老师|李明|张雪|陈浩|林青|王芳|赵磊|孙杰|周敏|吴鹏)[：:]\s*", "", t)
    t = re.sub(r"^(teacher_wang|li_ming|zhang_xue|chen_hao|lin_qing|wang_fang|zhao_lei|sun_jie|zhou_min|wu_peng)[：:]\s*", "", t)
    t = re.sub(r"^(assistant|user|system)[：:]\s*", "", t, flags=re.IGNORECASE)
    # If it looks like JSON, try to extract "line" field
    if t.startswith("{") and t.endswith("}"):
        try:
            data = json.loads(t)
            if "line" in data:
                return str(data["line"]).strip()
        except Exception:
            pass
    # Remove surrounding quotes
    t = t.strip().strip('"').strip("'").strip()
    # If pure ellipsis / punctuation / whitespace, mark as empty
    if re.match(r"^[.。…·\s\-—~～!！?？,，.。]+$", t):
        return ""
    return t.strip()


def is_good_reply(text: str) -> bool:
    """Check if reply is usable (not empty, not pure ellipsis)."""
    if not text:
        return False
    t = text.strip()
    if not t:
        return False
    if re.match(r"^[.。…·\s]+$", t):
        return False
    return True


# ---------- LLM 调用 ----------
def _local_generate(messages: list, max_tokens: int = 80, temperature: float = 0.8, raw=False) -> str:
    if not _generation_lock.acquire(timeout=LLM_TIMEOUT_SECONDS):
        raise TimeoutError("model busy")
    try:
        resp = get_local_llm().create_chat_completion(messages=messages,
            temperature=temperature, max_tokens=max_tokens)
        text = resp["choices"][0]["message"]["content"] or ""
        return text if raw else clean_llm_output(text)
    finally:
        _generation_lock.release()


def llm_chat(system_prompt: str, history: List[dict], user_text: str) -> str:
    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(history)
    messages.append({"role": "user", "content": user_text})
    try:
        if RUN_MODE == "local":
            result = _local_generate(messages, max_tokens=80)
            if not is_good_reply(result):
                result = _local_generate(messages, max_tokens=80, temperature=0.9)
            return result if is_good_reply(result) else "……（他似乎在思考，没有马上回答）"
        elif RUN_MODE == "openai":
            client = get_client()
            resp = client.chat.completions.create(
                model=LLM_MODEL, messages=messages, temperature=0.8, max_tokens=150,
            )
            return clean_llm_output(resp.choices[0].message.content or "")
        else:
            return mock_reply(_id_from_system(system_prompt))
    except Exception as e:
        return "暂时没听清，请稍后再试。"

def _id_from_system(system_prompt: str) -> str:
    for nid, p in PERSONAS.items():
        if p["name"] in system_prompt:
            return nid
    return "li_ming"

def llm_event_react(event_desc: str) -> dict:
    """让导演 LLM 决定谁反应、说什么。"""
    if any(word in event_desc for word in ("踢翻", "椅子", "砸", "黑板", "乱涂", "吵闹")):
        teacher = PERSONAS["teacher_wang"]
        line = llm_chat(
            teacher["system_prompt"], [],
            f"[场景事件] {event_desc} 请立刻以老师身份制止，并让玩家处理造成的影响。",
        )
        if not is_good_reply(line):
            line = "先停下，把椅子扶起来。教室里的东西不能这样乱踢！"
        return {"responder": "teacher_wang", "line": line}
    try:
        if RUN_MODE in ("local", "openai"):
            messages = [
                {"role": "system", "content": EVENT_ROUTER_PROMPT},
                {"role": "user", "content": f"发生的事：{event_desc}"},
            ]
            if RUN_MODE == "local":
                raw = _local_generate(messages, max_tokens=150, temperature=0.8, raw=True)
            else:
                client = get_client()
                resp = client.chat.completions.create(
                    model=LLM_MODEL, messages=messages, temperature=0.8, max_tokens=150,
                )
                raw = resp.choices[0].message.content or ""
            data = None
            try:
                raw_json = raw
                if raw_json.startswith("```"):
                    raw_json = raw_json.split("\n", 1)[1].rsplit("```", 1)[0].strip()
                data = json.loads(raw_json)
            except Exception:
                pass
            if data:
                rid = data.get("responder", "li_ming")
                if rid not in PERSONAS:
                    rid = "li_ming"
                line = str(data.get("line", "")).strip()
                if not is_good_reply(line):
                    line = mock_reply(rid)
                return {"responder": rid, "line": line}
            # Fallback: use raw text as li_ming reaction
            return {"responder": "li_ming", "line": raw if is_good_reply(raw) else mock_reply("li_ming")}
        else:
            import random
            if any(k in event_desc for k in ["踢", "摔", "吵", "乱", "砸", "推", "门", "黑板"]):
                rid = "teacher_wang"
            else:
                rid = random.choice(["li_ming", "zhao_lei", "zhou_min", "chen_hao", "wang_fang"])
            return {"responder": rid, "line": mock_reply(rid)}
    except Exception as e:
        return {"responder": "li_ming", "line": "……（教室里安静了一瞬）"}


# ---------- API ----------
app = FastAPI(title="Classroom AI")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatReq(BaseModel):
    session_id: Optional[str] = Field(default=None, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    npc: str = Field(min_length=1, max_length=64)
    text: str = Field(min_length=1, max_length=2000)

class RelationshipReq(BaseModel):
    session_id: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    npc: str = Field(default="", max_length=64)
    action: str = Field(default="", max_length=16)
    expected_day: Optional[int] = Field(default=None, ge=1, le=7, strict=True)

class RelationshipImportReq(BaseModel):
    session_id: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    save: dict

class EventReq(BaseModel):
    session_id: Optional[str] = Field(default=None, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    event: str = Field(min_length=1, max_length=1000)


@app.post("/api/chat")
async def chat(req: ChatReq):
    sid = req.session_id or uuid.uuid4().hex[:12]
    persona = PERSONAS.get(req.npc)
    if not persona:
        return JSONResponse({"error": f"unknown npc: {req.npc}"}, status_code=400)
    hist = get_history(sid, req.npc)
    recent_events = WORLD_EVENTS.get(sid, [])[-6:]
    context = persona["system_prompt"] + relationship_context(sid, req.npc)
    if recent_events:
        context += "\n【你刚刚看到的教室事件】\n" + "\n".join(recent_events)
        context += "\n回答玩家时可以自然提到这些事，不要假装事件没有发生。"
    try:
        reply = await run_call(lambda: llm_chat(context, list(hist), req.text), LLM_TIMEOUT_SECONDS)
    except (TimeoutError, RuntimeError):
        return JSONResponse({"error": "llm_unavailable", "retryable": True}, status_code=503)
    push_history(sid, req.npc, "user", req.text)
    push_history(sid, req.npc, "assistant", reply)
    return {"session_id": sid, "npc": req.npc, "name": persona["name"], "reply": reply}

@app.post("/api/chat/stream")
async def chat_stream(req: ChatReq):
    sid = req.session_id or uuid.uuid4().hex[:12]
    persona = PERSONAS.get(req.npc)
    if not persona:
        return JSONResponse({"error": "unknown npc"}, status_code=400)
    hist = get_history(sid, req.npc)
    recent_events = WORLD_EVENTS.get(sid, [])[-6:]
    context = persona["system_prompt"] + relationship_context(sid, req.npc)
    if recent_events:
        context += "\n【你刚刚看到的教室事件】\n" + "\n".join(recent_events)
        context += "\n回答玩家时可以自然提到这些事，不要假装事件没有发生。"
    messages = [{"role":"system", "content":context}, *hist, {"role":"user", "content":req.text}]
    def factory():
        if RUN_MODE == "mock":
            return iter([mock_reply(req.npc)])
        if RUN_MODE == "local":
            stream = get_local_llm().create_chat_completion(messages=messages, max_tokens=80, stream=True)
            def local_chunks():
                try:
                    for chunk in stream:
                        choices = chunk.get("choices", [])
                        if choices:
                            yield choices[0].get("delta", {}).get("content") or ""
                finally:
                    close = getattr(stream, "close", None)
                    if close is not None:
                        close()
            return local_chunks()
        stream = get_client().chat.completions.create(
            model=LLM_MODEL, messages=messages, temperature=0.8, max_tokens=150, stream=True,
        )
        def openai_chunks():
            try:
                for chunk in stream:
                    if chunk.choices:
                        yield chunk.choices[0].delta.content or ""
            finally:
                close = getattr(stream, "close", None)
                if close is not None:
                    close()
        return openai_chunks()
    async def generate():
        reply = ""
        try:
            async for chunk in run_stream(factory, LLM_TIMEOUT_SECONDS):
                if chunk:
                    reply += chunk
                    yield "data: " + json.dumps({"type":"delta","text":chunk}, ensure_ascii=False) + "\n\n"
            reply = clean_llm_output(reply) or "暂时没有回答。"
            push_history(sid, req.npc, "user", req.text)
            push_history(sid, req.npc, "assistant", reply)
            yield "data: " + json.dumps({"type":"done","session_id":sid,"npc":req.npc,"name":persona["name"],"reply":reply}, ensure_ascii=False) + "\n\n"
        except asyncio.CancelledError:
            raise
        except Exception:
            yield "data: " + json.dumps({"type":"error","code":"llm_unavailable","retryable":True}, ensure_ascii=False) + "\n\n"
    return StreamingResponse(generate(), media_type="text/event-stream", headers={"Cache-Control":"no-cache"})


RELATIONSHIPS: Dict[str, ClassDay] = {}
_relationship_lock = threading.Lock()

def relationship_context(session_id: str, npc: str) -> str:
    with _relationship_lock:
        state = RELATIONSHIPS.get(session_id)
        if state is None or npc not in state.relationships:
            return ""
        bond = state.relationships[npc]
        tone = "信任友好" if bond >= 20 else "谨慎疏远" if bond <= -20 else "普通同学"
        return (f"\n【规则系统提供的班级状态】第{state.day}天；你与玩家关系：{tone}；班级压力：{state.stress}。"
                "这些状态只用于台词口吻，不得承诺改变关系、能量、天数或结局；玩家必须通过日程面板执行行动。")

@app.post("/api/relationships/state")
def relationship_state(req: RelationshipReq):
    with _relationship_lock:
        state = RELATIONSHIPS.get(req.session_id, ClassDay())
        return {"session_id": req.session_id, "state": state.snapshot()}

@app.post("/api/relationships/export")
def relationship_export(req: RelationshipReq):
    with _relationship_lock:
        state = RELATIONSHIPS.get(req.session_id, ClassDay())
        # Include used actions: the display snapshot alone cannot resume daily limits.
        return {"session_id": req.session_id, "save": {
            "format": "classroom-relationships", "version": 1, "rules_version": 1,
            "day": state.day, "energy": state.energy, "stress": state.stress,
            "relationships": dict(state.relationships), "ending": state.ending,
            "used": [list(pair) for pair in sorted(state.used)]}}

@app.post("/api/relationships/import")
def relationship_import(req: RelationshipImportReq):
    try:
        state = decode_save(req.save)
    except (KeyError, TypeError, ValueError):
        return JSONResponse({"error":"invalid or unsupported save data"}, status_code=422)
    with _relationship_lock:
        if req.session_id in RELATIONSHIPS or req.session_id in SESSIONS or req.session_id in WORLD_EVENTS:
            return JSONResponse({"error":"destination session exists; use a new session"}, status_code=409)
        RELATIONSHIPS[req.session_id] = state
    return {"session_id":req.session_id,"state":state.snapshot()}

@app.post("/api/relationships/action")
def relationship_action(req: RelationshipReq):
    with _relationship_lock:
        state = RELATIONSHIPS.get(req.session_id, ClassDay())
        try:
            if req.expected_day is not None and req.expected_day != state.day:
                raise ValueError("day changed; refresh state before acting")
            updated = act(state, req.npc, req.action)
        except ValueError as exc:
            return JSONResponse({"error": str(exc)}, status_code=409)
        RELATIONSHIPS[req.session_id] = updated
        return {"session_id": req.session_id, "state": updated.snapshot(),
                "reaction": reaction(req.npc, req.action, updated.day)}

@app.post("/api/relationships/day")
def relationship_day(req: RelationshipReq):
    with _relationship_lock:
        state = RELATIONSHIPS.get(req.session_id, ClassDay())
        try:
            if req.expected_day is not None and req.expected_day != state.day:
                raise ValueError("day changed; refresh state before advancing")
            updated = next_day(state)
        except ValueError as exc:
            return JSONResponse({"error": str(exc)}, status_code=409)
        RELATIONSHIPS[req.session_id] = updated
        return {"session_id": req.session_id, "state": updated.snapshot()}

@app.post("/api/event")
async def event_react(req: EventReq):
    sid = req.session_id or uuid.uuid4().hex[:12]
    WORLD_EVENTS.setdefault(sid, []).append(req.event)
    WORLD_EVENTS[sid] = WORLD_EVENTS[sid][-10:]
    try:
        result = await run_call(lambda: llm_event_react(req.event), LLM_TIMEOUT_SECONDS)
    except (TimeoutError, RuntimeError):
        return JSONResponse({"error": "llm_unavailable", "retryable": True}, status_code=503)
    rid = result["responder"]
    persona = PERSONAS.get(rid)
    push_history(sid, rid, "user", f"[场景事件] {req.event}")
    push_history(sid, rid, "assistant", result["line"])
    return {
        "session_id": sid,
        "responder": rid,
        "name": persona["name"] if persona else rid,
        "line": result["line"],
    }


@app.get("/api/state")
def state():
    return {"llm_mode": RUN_MODE, "model": LLM_MODEL if RUN_MODE == "openai" else (LOCAL_MODEL_PATH or None)}


FRONTEND = ROOT / "frontend"
if FRONTEND.exists():
    @app.get("/")
    def index():
        return FileResponse(FRONTEND / "index.html", headers={"Cache-Control": "no-cache, no-store, must-revalidate"})

    @app.get("/static/{path:path}")
    def static_no_cache(path: str):
        full = (FRONTEND / path).resolve()
        if full.is_relative_to(FRONTEND.resolve()) and full.exists() and full.is_file():
            return FileResponse(full, headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
        return JSONResponse({"error": "not found"}, status_code=404)


if __name__ == "__main__":
    import uvicorn
    print(f"[classroom-ai] 运行模式: {RUN_MODE}")
    uvicorn.run(app, host="127.0.0.1", port=PORT)
