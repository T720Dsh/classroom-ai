# JSON transport error handling

Main frontend now calls a tested postJSON helper. Non-2xx responses throw sanitized errors before decoding the response body, so a503 error object cannot be mistaken for a blank NPC reply or erase sessionId before the error path. Successful application-error/null/array responses also reject. No automatic retry is performed by transport. Existing empty-reply fallback remains separate.

Stale event request rejection now checks eventReqSeq in catch before hiding the current toast. This fixes an older failed event hiding newer feedback; no layout or scene geometry changes.

Validation: node --test tests/test_api.mjs tests/test_sse.mjs (9 passed), node --check frontend/js/main.js (success), pytest (19 passed). Browser/visualTour screenshot acceptance still unavailable, not claimed complete. No C1 gameplay implementation.
