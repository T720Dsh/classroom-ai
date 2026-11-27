# Backup import respects panel lifetime

File-read/upload confirmation now captures panel view generation. If the player closes the panel, returns to start or switches modal while awaiting import, the late response cannot switch selected session/storage. A server-created fresh imported session may remain in memory, deliberately not deleted; old selected progress is retained.

Node65/Python51 pass. Production import callback test closes view during confirmation and verifies no selected state or tab-storage writes. This is UI cancellation semantics, not native request termination or history persistence.
