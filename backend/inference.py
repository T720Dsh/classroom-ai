"""Bounded daemon worker: timeouts never release an active native model slot."""
import asyncio
import queue
import threading
import time

_slot = threading.BoundedSemaphore(1)

async def run_stream(factory, timeout):
    deadline = time.monotonic() + timeout
    while not _slot.acquire(blocking=False):
        if time.monotonic() >= deadline:
            raise TimeoutError("inference busy")
        await asyncio.sleep(0.01)
    out = queue.Queue(maxsize=128)
    cancelled = threading.Event()
    def publish(kind, value):
        while not cancelled.is_set():
            try:
                out.put((kind, value), timeout=0.05)
                return
            except queue.Full:
                pass
    def worker():
        iterator = None
        try:
            iterator = iter(factory())
            for value in iterator:
                if cancelled.is_set():
                    break
                publish("delta", value)
            publish("done", None)
        except Exception:
            publish("error", None)
        finally:
            try:
                if iterator is not None and hasattr(iterator, "close"):
                    iterator.close()
            finally:
                _slot.release()
    threading.Thread(target=worker, daemon=True, name="classroom-inference").start()
    try:
        while True:
            if time.monotonic() >= deadline:
                raise TimeoutError("inference deadline")
            try:
                kind, value = out.get_nowait()
            except queue.Empty:
                await asyncio.sleep(0.01)
                continue
            if kind == "done":
                return
            if kind == "error":
                raise RuntimeError("inference unavailable")
            yield value
    finally:
        cancelled.set()

async def run_call(call, timeout):
    result = None
    async for value in run_stream(lambda: iter([call()]), timeout):
        result = value
    return result
