# Stale-day request conflict protection

Relationship mutation requests may include strict expected_day1..7. Server checks it while holding the transition lock; old-day action/day requests return409 without consuming energy or advancing another day. Current panel includes its displayed day automatically. Optional field preserves compatibility with older callers, so this is conflict protection for participating clients, not universal idempotency or auth.

Python34/Node41 pass. Integration test advances day1 to2, replays old day and help requests and verifies no state mutation, then accepts day2 help; bool/out-of-range days rejected422. No persistence or user-file changes.
