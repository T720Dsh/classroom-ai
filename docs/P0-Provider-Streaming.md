# OpenAI-compatible SSE provider path

Previously /api/chat/stream in openai mode called the nonstream llm_chat and yielded a whole reply. It now requests stream=True, emits provider delta.content, skips empty-choice metadata chunks and closes the provider stream in finally on success or iteration failure. Partial failures emit sanitized SSE error without done or committing a partial conversation turn.

Tests use a local fake provider, not network/API credentials/native GGUF. Full pytest:19 passed. Covers two distinct delta chunks, request stream flag, connection close and failure cleanup plus existing worker/session contracts. No commercial provider compatibility or real latency measurement claimed. Frontend still uses nonstream /api/chat; this change does not claim visible streaming UI.

C1 gameplay direction remains unselected, no narrative/relationship state machine or asset import performed.
