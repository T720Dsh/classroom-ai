# Dialogue exit cleanup

Closing an unfinished dialogue now cancels transport, clears chat input lock/held movement, resets thinking/retry indicators and resets the current NPC expression to neutral before dropping the NPC reference. This prevents an interrupted request leaving a student permanently thinking/angry and avoids pointer lock recapture.

First cleanup test failed because the mock camera lacked getWorldDirection and the assertion double-counted the deliberately idempotent cleanup; retained failure was corrected by using a production-shaped camera and asserting one reset. Node58/Python39 pass. No browser visual or real IME claim.
