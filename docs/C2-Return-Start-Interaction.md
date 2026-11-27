# Return-to-start interaction isolation

When Classroom is on the start screen, pointer is unlocked and Player input is blocked. Canvas mousedown cannot grab physics props, mouseup drops quietly without triggering scene events, and keyboard E/T/Enter cannot interact or open NPC chat. The explicit Return to Start callback also invalidates dialogue/stream/event callbacks and focuses Start.

Node35 and Python32 tests pass. New synthetic tests execute the production callback fragments for menu grab/keyboard/throw isolation. Physical browser click, pointer lock and visual acceptance remain pending.
