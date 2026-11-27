# Real HTTP backup roundtrip

Run .venv/Scripts/python.exe scripts/backup-http-smoke.py against an already running disposable local uvicorn server(default8091); CLASSROOM_GAME_URL can select another loopback HTTP endpoint. Script creates unique qa_UUID session IDs, never overwrites/deletes prior sessions, and makes no model call.

Actual standalone uvicorn PID20244 run passed: help->export->JSON roundtrip->import->export equal; day1energy4used Li Ming/help retained; duplicate used action409 and existing-destination import409; source export unchanged. Process stopped after test. This verifies actual sockets/server JSON transport, not browser file picker/download disk persistence or authentication. No full regression rerun for this standalone script-only addition; Python compile and real run passed.
