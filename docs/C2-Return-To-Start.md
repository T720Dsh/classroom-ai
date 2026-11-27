# Explicit return to start

Top bar now has Return to Start. Its production callback closes dialogue/relationships/help, clears movement keys, cancels streaming, invalidates delayed dialogue/event callbacks, exits pointer lock and focuses the start button. Session and relationship state are not reset. This returns to the start screen, not a claim to close a browser tab.

Node32/Python32 tests pass; new test executes the actual production callback body with injected DOM/game objects and checks focus/unlock/cancellation/session preservation. Main syntax check passes. Physical browser, overlay stacking and screenshot acceptance remain pending.
