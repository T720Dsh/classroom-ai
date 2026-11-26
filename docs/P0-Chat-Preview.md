# Default-off stream chat preview

The main dialogue now supports a development preview query `?streamChat=1`. Without the query, the stable JSON chat path remains unchanged. With it, ChatRequest owns one AbortController, chatStream emits validated deltas into a non-committed partial text area, and only done.reply commits history-visible text; close/new NPC cancels the active request. Error/cancel leaves retry state and never commits partial text.

Validation: node --test tests/test_api.mjs tests/test_sse.mjs tests/test_chat_stream.mjs tests/test_chat_request.mjs tests/test_dialogue_stream.mjs (19 passed); pytest22 passed; node syntax checks main/dialogue/sse/chat modules. Preview state machine tests verify partial text is never committed, close/new NPC cancellation, and validated done-only finalization. Delayed input focus now checks request generation/READY/active state, preventing older focus timers from stealing focus after close, generation or switching NPCs. This preview has not been visually browser-tested here; no production default switch claimed.

C1 gameplay direction remains unselected and no gameplay state/asset work is done.
