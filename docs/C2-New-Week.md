# Explicit new-week loop

After terminal weekly settlement, the relationship panel exposes Start New Week. It switches to a fresh session ID and requests an initial rule snapshot, leaving old backend relationship state untouched. Midweek/busy restart is refused. SessionStorage points subsequent refreshes at the new week; unavailable storage still permits a temporary week.

New-week callback now updates the shared chat session, cancels streaming, invalidates default JSON dialogue callbacks and increments event request sequence, preventing late old-week chat/events from restoring old session IDs. Node31 and Python32 tests pass; panel unit test covers callback order and midweek refusal. No durable history browser or server disk save is provided.
