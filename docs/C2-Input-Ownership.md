# Classroom panel/input ownership

Player keyboard and mouse look respect the shared UI blocker (dialogue, relationships, start and help overlays). Gameplay keys are ignored while pointer unlocked or typing; unlock and blur clear held keys. Modal canvas clicks cannot recapture pointer lock. The relationship panel Escape path clears keys. Dialogue close now leaves cursor unlocked and clears player keys; the next explicit canvas click resumes pointer lock.

Node24 tests and Python29 tests pass. Relationship modal now traps Tab/Shift+Tab among enabled buttons, handles Escape locally, and restores opener focus on close; a deterministic DOM test covers forward/backward wrap and disabled-control skipping. New dialogue close test verifies cancel callback, no implicit pointer-lock request and cleared keys; player DOM test verifies modal suppression/unlock/blur. Browser physical mouse and focus-ring inspection remain pending.
