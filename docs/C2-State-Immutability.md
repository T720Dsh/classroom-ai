# Relationship state immutability

Frozen dataclasses did not freeze the nested relationship dictionary, so callers could mutate a previous state or share an input dictionary across snapshots. ClassDay now detaches relationships into a read-only MappingProxyType and copies used actions to a frozenset in post-init. Public snapshot still returns a fresh JSON-compatible dictionary, preserving API responses.

New test modifies original constructor inputs, attempts direct nested writes and verifies prior/day-transition snapshots remain unchanged. Python31 and Node25 tests pass. No persistence implemented or files rewritten; this establishes a safer rule-state boundary for later save support.
