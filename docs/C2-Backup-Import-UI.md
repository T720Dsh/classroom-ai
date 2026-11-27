# Player backup import control

Relationship panel now has Import Progress Backup and browser file chooser. Reader rejects files over2MiB, malformed JSON/unsupported versions before upload. Server strict import creates a fresh destination; UI updates shared session/storage/relationships only after confirmed matching-session response. Failure leaves current session and old state selected. Busy input is guarded; old chat/event callbacks invalidated through existing session-change hook.

Node61/Python49 pass; tests cover file bound/version parsing and export/import API roundtrip. Main syntax check passes. Real browser picker/download/visual acceptance remains pending; server auto-save/history browser are not implemented. Cancellation simply keeps existing state.

Follow-up: Node64/Python49 pass. New tests execute actual async input.onchange and verify no session/storage switch before server confirmation, successful switch, offline/wrong-session failure preserving old week, and cancelled file choice causing no upload. Injected-event tests do not imply physical browser file-picker acceptance.
