# Classroom panel/input ownership

Player keyboard and mouse look now respect the shared UI blocker (dialogue, relationships, start and help overlays). Gameplay keys are ignored while pointer unlocked or typing in inputs; unlock and window blur clear held keys. Canvas click cannot recapture pointer lock while a modal UI is active. Main loop also respects the blocker. Closing relationship panel with Esc clears held keys, and returning to game remains an explicit canvas click.

Node22 tests and Python29 tests pass. New Player DOM-event test checks unlocked keys, modal mouse-look suppression, no lock recapture, and blur/unlock key reset. This is synthetic event coverage, not browser physical mouse/visual acceptance. Known follow-up: dialogue.close still has its older explicit pointer-lock request path, and modal focus trapping/navigation need unified handling.
