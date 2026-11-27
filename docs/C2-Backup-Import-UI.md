# Player backup import control

Relationship panel now has Import Progress Backup and browser file chooser. Reader rejects files over2MiB, malformed JSON/unsupported versions before upload. Server strict import creates a fresh destination; UI updates shared session/storage/relationships only after confirmed matching-session response. Failure leaves current session and old state selected. Busy input is guarded; old chat/event callbacks invalidated through existing session-change hook.

Node61/Python49 pass; tests cover file bound/version parsing and export/import API roundtrip. Main syntax check passes. Real browser picker/download/visual acceptance remains pending; server auto-save/history browser are not implemented. Cancellation simply keeps existing state.
