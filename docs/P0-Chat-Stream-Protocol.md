# Strict chat stream transport

chat-stream.js layers protocol validation over the bounded SSE reader: one done frame required, no frames after completion, NPC/session identity validation, bounded reply length, sanitized error, AbortSignal forwarded, no automatic retries. Final cleaned done.reply is authoritative because backend may clean role prefixes/think blocks after deltas.

Tests: node --test tests/test_api.mjs tests/test_sse.mjs tests/test_chat_stream.mjs (13 passed); pytest (22 passed). Synthetic protocol tests cover missing/duplicate done, late frames, identity mismatch, malformed/oversized data and abort forwarding. No browser UI/scene layout changes.

This transport is not imported by main.js yet. Main still uses ordinary JSON chat, so visible streaming, close/cancel UI integration and screenshot/visualTour acceptance remain incomplete. C1 gameplay direction is still pending.
