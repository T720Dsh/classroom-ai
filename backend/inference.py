"""Bounded daemon worker: timeouts never release an active native model slot."""
import asyncio
import math
import queue
import threading
import time

_slot = threading.BoundedSemaphore(1)

async def run_stream(factory, timeout):
    # Validate before acquiring the native slot or starting any worker.
    if isinstance(timeout, bool) or not isinstance(timeout, (int, float)):
        raise ValueError("timeout must be finite and positive")
    if not math.isfinite(timeout) or timeout <= 0:
        raise ValueError("timeout must be finite and positive")
    deadline = time.monotonic() + timeout
    if not math.isfinite(deadline):
        raise ValueError("timeout deadline overflow")
    while not _slot.acquire(blocking=False):
        if time.monotonic() >= deadline:
            raise TimeoutError("inference busy")
        await asyncio.sleep(0.01)
    # A bounded queue prevents an abandoned client from growing memory without limit.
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
            terminal = "done"
        except Exception:
            terminal = "error"
        finally:
            try:
                if iterator is not None and hasattr(iterator, "close"):
                    iterator.close()
            except Exception:
                terminal = "error"
            finally:
                _slot.release()
        # Success is visible only after iterator cleanup has actually succeeded.
        publish(terminal, None)
    try:
        threading.Thread(target=worker, daemon=True, name="classroom-inference").start()
    except Exception:
        # No worker owns the semaphore if thread creation failed.
        _slot.release()
        raise RuntimeError("inference worker unavailable") from None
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
