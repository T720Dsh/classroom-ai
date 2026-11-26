# Classroom AI P0 current validation

Current main is ahead origin by14. Frontend modules/index stylesheet use cache version v=20 to avoid mixed stale lifecycle code. Input request models reject empty/oversized text/events and invalid session IDs before inference.

Validation: Node protocol/lifecycle suites19 passed; Python pytest23 passed. Inference uses one bounded native slot, deadline validation, bounded queue(maxsize128), iterator cleanup before success terminal, sanitized errors, and no semaphore leak on thread-start/close failure. No external provider/network/API key, native GGUF model, asset import or gameplay state-machine change. Default UI is stable JSON chat; ?streamChat=1 is opt-in preview. C1 gameplay A/B/C remains unselected.
