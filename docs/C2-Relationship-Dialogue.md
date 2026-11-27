# Rule state to NPC dialogue context

Both JSON chat and SSE context construction now append a read-only relationship snapshot for the selected three NPCs: day, relationship tone and pressure. Only the current session is visible; teacher/other NPCs do not receive relationship values. The prompt explicitly states that model output cannot change relationship, energy, day or ending, and directs actions through the rule panel.

Python32 tests pass. A fake model claiming relationship100/win leaves the actual rule snapshot unchanged; prompt context and cross-session/non-slice NPC isolation are checked. This does not guarantee real-model tone quality or prevent misleading words; it guarantees the model has no rule mutation path. No external inference or persistence added.
