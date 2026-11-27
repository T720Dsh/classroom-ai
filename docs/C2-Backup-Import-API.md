# Strict backup restore API

POST /api/relationships/import accepts version1 backup and a fresh destination session ID. Strict reader requires exact fields, integer versions/day/resources/bonds (rejects bool), exactly3known NPCs, valid unique used actions with energy consistency, and day7/end-condition consistency. Existing relationship/chat/event session destinations return409; no old state is replaced. Invalid input returns422 before publishing.

Python49/Node60 pass. Export->import roundtrip preserves snapshot/daily limits; malformed variants rejected; duplicate destination and repeated used action rejected. No frontend upload control yet, no server disk save, migration/authentication or anti-cheat guarantee. Local backup values are player-controlled; full historical reachability is not proved.
