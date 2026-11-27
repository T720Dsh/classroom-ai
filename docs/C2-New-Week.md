# Explicit new-week loop

After terminal weekly settlement, the relationship panel exposes Start New Week. It switches to a fresh session ID and requests an initial rule snapshot, leaving old backend relationship state untouched. Midweek/busy restart is refused. SessionStorage points subsequent refreshes at the new week; unavailable storage still permits a temporary week. No durable history browser or server disk save is provided.

Node session tests cover explicit ID rotation/restore, storage unavailable and invalid ID rejection. Existing full frontend/backend suites are rerun. Browser physical click/visual acceptance remains pending.
