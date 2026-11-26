# SSE client reader groundwork

Added pure readSSE utility, not yet imported by main.js. It handles network-chunked UTF8, LF/CRLF, multiline data, comment frames, frame-size limit, malformed UTF8/JSON/HTTP responses, truncated final events, and cancels/releases reader on callback errors. No UI/scene change, no frontend visual acceptance claimed. Caller remains responsible for requiring exactly one terminal done/error, identity validation and AbortController lifecycle.

Commands: node --test tests/test_sse.mjs (5 passed), .venv/Scripts/python.exe -m pytest -q (19 passed), node --check frontend/js/sse.js (success). Initial test fixture escaping syntax error was corrected before passing; no failing tests hidden. Tests are synthetic streams, not browser rendering or real network/provider performance.

Main still uses POST /api/chat. Do not advertise visible incremental dialogue until the separately tested client controller and browser flow are connected. C1 direction remains unselected.
