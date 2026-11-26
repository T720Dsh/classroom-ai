# P0 local provider cleanup ordering

Local llama stream now wraps the native iterator in a close-aware generator. OpenAI and local provider iterators are closed in finally. The bounded worker publishes done only after iterator cleanup succeeds; cleanup exceptions become sanitized inference-unavailable, preventing a success terminal frame after failed cleanup. The semaphore is released in the same cleanup path and subsequent calls recover.

Tests: pytest22 passed, including local success/failure iterator close, iterator-close failure slot recovery, OpenAI stream close, provider failure no history commit, invalid deadline and thread-start failure. No native model load/API network.

Main still uses ordinary /api/chat from the browser; no visible streaming UI claim. C1 remains unselected.
