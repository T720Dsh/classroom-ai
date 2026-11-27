import pytest
from backend.relationships import ClassDay, NPCS, act, next_day

def test_actions_are_rule_owned_and_do_not_mutate_previous_state():
    initial = ClassDay()
    helped = act(initial,"li_ming","help")
    assert helped.relationships["li_ming"] == 10
    assert helped.energy == 4 and helped.stress == 15
    assert initial.snapshot()["relationships"]["li_ming"] == 0
    snapshot = helped.snapshot(); snapshot["relationships"]["li_ming"] = 999
    assert helped.relationships["li_ming"] == 10
    with pytest.raises(ValueError): act(helped,"li_ming","help")
    with pytest.raises(ValueError): act(helped,"invented_npc","talk")
    with pytest.raises(ValueError): act(helped,"li_ming","model_says_win")

def test_daily_energy_and_reset():
    state = ClassDay()
    for npc in NPCS: state = act(state,npc,"help")
    with pytest.raises(ValueError): act(state,"li_ming","talk")
    tomorrow = next_day(state)
    assert tomorrow.day == 2 and tomorrow.energy == 6 and not tomorrow.used
    assert tomorrow.relationships == state.relationships
    assert act(tomorrow,"li_ming","help").relationships["li_ming"] == 20

def test_seven_day_success_and_terminal_rules():
    state = ClassDay()
    for day in range(1,8):
        assert state.day == day
        for npc in NPCS: state = act(state,npc,"help")
        state = next_day(state)
    assert state.ending == "connected" and state.day == 7
    assert not state.snapshot()["available_actions"]
    with pytest.raises(ValueError): next_day(state)
    with pytest.raises(ValueError): act(state,"li_ming","talk")

def test_passive_week_and_disruption_are_not_success():
    state = ClassDay()
    for _ in range(7): state = next_day(state)
    assert state.ending == "needs_support"
    state = ClassDay()
    for _ in range(7):
        for npc in NPCS: state = act(state,npc,"disrupt")
        state = next_day(state)
    assert state.ending == "needs_support" and state.stress <= 100

def test_snapshot_action_options_follow_authoritative_rules():
    state = act(ClassDay(), "li_ming", "help")
    options = state.snapshot()["action_options"]
    assert options["li_ming"]["help"] == {"cost": 2, "enabled": False, "reason": "used_today"}
    assert options["zhang_xue"]["help"]["enabled"]
    state = act(act(state, "zhang_xue", "help"), "chen_hao", "help")
    assert state.snapshot()["action_options"]["li_ming"]["talk"]["reason"] == "not_enough_energy"
    tomorrow = next_day(state)
    assert tomorrow.snapshot()["action_options"]["li_ming"]["help"]["enabled"]

def test_state_detaches_inputs_and_prevents_nested_mutation():
    bonds = {npc: 0 for npc in NPCS}
    used = set()
    state = ClassDay(relationships=bonds, used=used)
    bonds["li_ming"] = 99
    used.add(("li_ming", "help"))
    assert state.relationships["li_ming"] == 0
    assert not state.used
    with pytest.raises(TypeError):
        state.relationships["li_ming"] = 99
    helped = act(state, "li_ming", "help")
    tomorrow = next_day(helped)
    assert helped.relationships["li_ming"] == tomorrow.relationships["li_ming"] == 10
    with pytest.raises(TypeError):
        tomorrow.relationships["li_ming"] = -100
    assert state.relationships["li_ming"] == 0
