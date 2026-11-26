# Classroom AI P0 current validation

Current clean main is ahead origin by11 before this cache-only fix; all frontend module imports and index stylesheet now use cache version v=20 instead of mixing old v=19 and unversioned modules. This prevents browser HMR/cache from running stale transport or dialogue lifecycle code.

Validation: node syntax checks main/dialogue; Node protocol/lifecycle suites19 passed; Python backend pytest23 passed, including ChatReq/EventReq length, shape and session-id boundary rejection. No external provider/network/API key, native GGUF model, asset import or gameplay state-machine change. Default UI remains stable JSON chat; `?streamChat=1` is opt-in preview. C1 gameplay A/B/C remains unselected.
