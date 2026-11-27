# Hover ownership follows input

Scene picking now clears hovered object, hides interaction hint and crosshair, and skips raycasting while any UI blocker is active or pointer unlocked. Gameplay resumes showing crosshair only after explicit pointer capture. Prevents invalid interact cues over menus/dialogues/relations and saves unnecessary modal-time raycasts.

Node55/Python39 pass. Production pick-body test checks blocked/unlocked early-return and target clear without providing any raycaster. Browser physical/visual acceptance remains pending.
