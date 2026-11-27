from backend.class_agenda import agenda
from backend.relationships import ClassDay, next_day, NPCS

def test_daily_themes_change_and_snapshots_detach():
    state = ClassDay()
    titles = []
    for day in range(1,8):
        view = state.snapshot()["agenda"]
        titles.append(view["title"])
        assert set(view["help_labels"]) == set(NPCS)
        assert all(view["help_labels"].values())
        view["help_labels"]["li_ming"] = "tampered"
        assert agenda(day)["help_labels"]["li_ming"] != "tampered"
        assert state.energy == 6
        state = next_day(state)
    assert len(set(titles)) == 7
