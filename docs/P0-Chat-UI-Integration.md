# Planned chat stream UI integration (not implemented)

The transport contract is ready, but direct UI integration requires a lifecycle controller:

- AbortController created per submit and aborted by dialogue.close, retry and a newer request.
- request id checked before every delta and terminal update.
- Partial delta text shown in a non-committed view; only validated done.reply becomes `_lastText` and history-visible UI.
- Error/cancel returns the dialogue to a retryable state without sessionId mutation or partial bubble commitment.
- NPC/session identity is checked by chatStream; UI still guards current NPC.
- Fallback to JSON `/api/chat` should be explicit for browsers without ReadableStream, with one request only and no duplicate retry.

Added a pure ChatRequest lifecycle controller (not wired into UI yet). It aborts superseded requests, generation-guards all delta/done/error callbacks even if a provider ignores abort, releases only its own controller, and allows recovery after failure. Three deterministic deferred-promise race tests pass; combined Node16/Python22 tests pass.

No edits to main.js/dialogue.js were made in this step, so current production UI remains the already-tested JSON path. Browser visualTour and screenshot acceptance are not run. C1 gameplay direction is still pending.
