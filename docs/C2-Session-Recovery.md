# Relationship session recovery boundary

The relationship panel now restores a validated session ID from tab-scoped sessionStorage, keeping same-tab refreshes attached to the same in-memory server state. Invalid IDs are replaced; storage blocked by browser policy falls back to a temporary valid ID and displays a status message. Tabs remain isolated. This is session recovery, not durable save: a server restart or tab close can reset the slice.

Node29 and Python31 tests pass. Tests cover same-tab restore, invalid IDs, unavailable storage and tab isolation. No localStorage/global persistence, account data or server files are introduced.
