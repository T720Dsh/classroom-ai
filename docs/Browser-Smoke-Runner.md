# Repeatable real Chrome interaction runner

Run node scripts/browser-dialogue-smoke.mjs with Node22+, an already running disposable game server at localhost8091 and an isolated Chrome remote-debugging endpoint at localhost9331. Override CLASSROOM_GAME_URL / CLASSROOM_CDP_URL for local endpoints only. Never use a personal browser tab/profile: this runner clicks controls and changes viewport/session UI. It does not launch or stop processes.

Tests coordinate mouse hits at1280x720,800x450,390x640 for Start->relationships->free dialogue->close; checks Send center visible/uncovered without sending model input. CDP exceptions/timeouts fail the run. Dialogue hidden, Start dismissed and pointer free are now required boolean assertions, not merely logged output. Rerun with isolated server12428/browser8364 passed all3sizes; both stopped afterwards. Initial state is explicitly staged for each size, not a full cold-start walkthrough.

Actual run passed all3sizes. Isolated server11792/browser17388 closed afterwards. Does not prove hardware pointer-lock, IME, download picker or visual art acceptance.
