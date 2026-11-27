# Strict backup restore API

POST /api/relationships/import accepts version1 backup and a fresh destination session ID. Strict reader requires exact fields, integer versions/day/resources/bonds (rejects bool), exactly3known NPCs, valid unique used actions with energy consistency, and day7/end-condition consistency. Existing relationship/chat/event session destinations return409; no old state is replaced. Invalid input returns422 before publishing.

Python49/Node60 pass. Export->import roundtrip preserves snapshot/daily limits; malformed variants rejected; duplicate destination and repeated used action rejected. No frontend upload control yet, no server disk save, migration/authentication or anti-cheat guarantee. Local backup values are player-controlled; full historical reachability is not proved.

Completed-week follow-up: create successful/passive7-day rule states, export via API, import into fresh destinations and re-export byte-equivalent JSON data. Both endings retain terminal action/day rejection and source state unchanged. Python51/Node64 pass. This proves completed snapshots accepted without weakening validator; no browser file-picker or visual claim.
