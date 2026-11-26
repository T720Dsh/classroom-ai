# P0 worker boundary hardening

This change is independent of the unselected C1 gameplay direction. run_stream rejects zero/negative/NaN/infinite/non-numeric/bool timeouts before acquiring the model slot or spawning a thread. Thread-start failure releases the semaphore because no worker owns it; error text is sanitized. Existing real-generation timeout still retains the slot until the native worker actually finishes.

Mock-only pytest:17 passed. Includes8 invalid-deadline cases and thread-start failure/recovery, plus existing session isolation, SSE, API503 and cancellation/slot retention contracts. No native model load, global environment changes or file deletion.

Command: .venv/Scripts/python.exe -m pytest -q. C1 gameplay choice remains pending; no C2/C3/C4 implementation or asset import.
