# Scene feedback at new-week and menu boundaries

New-week and Return to Start transitions now remove existing NPC speech bubbles, cancel event-toast timer and hide stale event feedback. This prevents previous-week reactions remaining over a new week/start screen; relationship data and session identity are not deleted by this presentation cleanup.

Node38/Python32 tests pass. New synthetic test executes production cleanup and checks DOM removal, timer cancellation, empty bubble list and untouched session. Browser visual layering/physical input acceptance remain pending.
