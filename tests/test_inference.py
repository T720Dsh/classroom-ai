"""Mock-only worker contracts: no native model or unbounded waits."""
import asyncio
import threading
import pytest
from backend import inference
from backend.inference import run_call, run_stream


def test_timeout_keeps_slot_until_worker_really_finishes():
    async def check():
        release = threading.Event()
        entered = threading.Event()
        def blocked():
            entered.set()
            if not release.wait(2):
                raise RuntimeError("test fixture deadline")
            return "old"
        try:
            with pytest.raises(TimeoutError):
                await run_call(blocked, .08)
            assert entered.is_set()
            called = threading.Event()
            with pytest.raises(TimeoutError):
                await run_call(lambda: called.set(), .04)
            assert not called.is_set(), "timed-out native work must retain exclusive slot"
        finally:
            release.set()
        assert await run_call(lambda: "recovered", 1) == "recovered"
    asyncio.run(check())


def test_first_chunk_arrives_before_generation_finishes_and_close_recovers():
    async def check():
        release = threading.Event()
        finished = threading.Event()
        def generate():
            try:
                yield "first"
                if not release.wait(2):
                    raise RuntimeError("test fixture deadline")
                yield "second"
            finally:
                finished.set()
        stream = run_stream(generate, 1)
        try:
            assert await anext(stream) == "first"
            assert not finished.is_set(), "must not buffer complete response"
            await stream.aclose()
        finally:
            release.set()
            await stream.aclose()
        assert await run_call(lambda: "next", 1) == "next"
        assert finished.is_set()
    asyncio.run(check())


@pytest.mark.parametrize("timeout", [0, -1, float("nan"), float("inf"), -float("inf"), True, None, "1"])
def test_invalid_deadline_never_starts_work(timeout):
    async def check():
        called = threading.Event()
        with pytest.raises(ValueError):
            await run_call(lambda: called.set(), timeout)
        assert not called.is_set()
        assert await run_call(lambda: "still available", 1) == "still available"
    asyncio.run(check())


def test_thread_start_failure_does_not_leak_slot(monkeypatch):
    def failed_start(_thread):
        raise OSError("private diagnostic")
    async def check():
        with monkeypatch.context() as patch:
            patch.setattr(inference.threading.Thread, "start", failed_start)
            with pytest.raises(RuntimeError, match="^inference worker unavailable$"):
                await run_call(lambda: "never started", 1)
        assert await run_call(lambda: "recovered", 1) == "recovered"
    asyncio.run(check())


def test_worker_error_is_sanitized_and_slot_recovers():
    def fail():
        raise ValueError("private model path / secret")
    async def check():
        with pytest.raises(RuntimeError, match="^inference unavailable$"):
            await run_call(fail, 1)
        assert await run_call(lambda: 42, 1) == 42
    asyncio.run(check())


def test_iterator_close_error_is_sanitized_and_slot_recovers():
    class BadClose:
        def __iter__(self):
            return self
        def __next__(self):
            raise StopIteration
        def close(self):
            raise ValueError("private cleanup details")
    async def check():
        with pytest.raises(RuntimeError, match="^inference unavailable$"):
            async for _ in run_stream(BadClose, 1):
                pass
        assert await run_call(lambda: "recovered", 1) == "recovered"
    asyncio.run(check())
