# Browser-managed relationship progress backup

Relationship panel now offers Download Progress Backup. Server returns a versioned classroom-relationships JSON snapshot including day, energy, stress, relationships, ending and used action pairs. Browser creates a unique classroom-week UUID filename and revokes the Blob URL after download. Server state and previous sessions are never overwritten/deleted.

There is intentionally no import/restore endpoint yet: downloaded JSON is a user backup artifact, not a claim of durable save or migration support. Python40/Node60 tests pass; export integration checks used limits and state preservation, download test checks unique name/click/remove/revoke and rejects unsupported version. Browser download and accessibility visual acceptance remain pending.
