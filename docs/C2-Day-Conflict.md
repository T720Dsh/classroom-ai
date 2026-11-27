# Stale-day request conflict protection

Relationship mutation requests may include strict expected_day1..7. Server checks it while holding the transition lock; old-day action/day requests return409 without consuming energy or advancing another day. Current panel includes its displayed day automatically. Optional field preserves compatibility with older callers, so this is conflict protection for participating clients, not universal idempotency or auth.

Python34/Node41 pass. Integration test advances day1 to2, replays old day and help requests and verifies no state mutation, then accepts day2 help; bool/out-of-range days rejected422. No persistence or user-file changes.

Concurrent follow-up: two synchronized HTTP requests with the same expected day produce exactly one200 and one409; day only advances1->2. Two concurrent same-day help actions also commit once, leaving energy4 and bond10. Python35/Node45 pass. The test uses bounded barrier/future timeouts and two independent TestClients; no external model/network. Multi-process server state sharing and durable idempotency remain out of scope.
