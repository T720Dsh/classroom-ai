# Recover uncertain rule mutations before retry

Lost network responses no longer imply operation incomplete: server action/day may already be committed. Panel enters needsRefresh, disables action/day/new-week mutations and asks player to use the new Refresh Server State button. Only a successful read-only state response unlocks actions. Close always remains usable, no automatic mutation retry occurs.

Node41/Python33 pass. New test simulates lost day response, verifies second day request suppressed, refresh adopts authoritative day2, then permits next deliberate operation. This is uncertainty handling, not backend idempotency or durable persistence. Browser physical interaction remains pending.
