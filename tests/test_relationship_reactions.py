from backend.relationships import NPCS, ACTIONS
from backend.relationship_reactions import reaction

def test_each_rule_action_has_distinct_original_character_lines():
    for action in ACTIONS:
        results = [reaction(npc, action) for npc in NPCS]
        assert len({r["line"] for r in results}) == len(NPCS)
        assert all(5 <= len(r["line"]) <= 120 for r in results)
        assert all(r["expression"] == ("angry" if action == "disrupt" else "happy") for r in results)
    modified = reaction("li_ming", "help")
    modified["line"] = "changed"
    assert reaction("li_ming", "help")["line"] != "changed"

def test_public_api_uses_character_specific_reactions():
    from fastapi.testclient import TestClient
    from backend import main
    sid = "authored-reactions-test"
    main.RELATIONSHIPS.pop(sid, None)
    try:
        with TestClient(main.app) as client:
            for npc in NPCS:
                result = client.post("/api/relationships/action", json={"session_id":sid,"npc":npc,"action":"help","expected_day":1})
                assert result.status_code == 200
                assert result.json()["reaction"] == reaction(npc, "help")
    finally:
        main.RELATIONSHIPS.pop(sid, None)
