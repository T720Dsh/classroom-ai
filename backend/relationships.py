"""Deterministic direction-B vertical slice. Model text never changes these rules."""
from dataclasses import dataclass, field, replace
from types import MappingProxyType
if __package__:
    from .class_agenda import agenda
else:
    from class_agenda import agenda

NPCS = ("li_ming", "zhang_xue", "chen_hao")
ACTIONS = {"talk": (5, -2, 1), "help": (10, -5, 2), "disrupt": (-12, 12, 1)}

@dataclass(frozen=True)
class ClassDay:
    day: int = 1
    energy: int = 6
    stress: int = 20
    relationships: dict = field(default_factory=lambda: {npc: 0 for npc in NPCS})
    used: frozenset = frozenset()
    ending: str | None = None

    def __post_init__(self):
        # Frozen dataclasses do not freeze nested containers: detach every input.
        object.__setattr__(self, "relationships", MappingProxyType(dict(self.relationships)))
        object.__setattr__(self, "used", frozenset(self.used))

    def snapshot(self):
        return {"agenda": agenda(self.day), "day": self.day, "energy": self.energy, "stress": self.stress,
                "relationships": dict(self.relationships), "ending": self.ending,
                "available_actions": list(ACTIONS) if self.ending is None else [],
                "action_options": {npc: {action: {"cost": cost, "enabled": self.ending is None and (npc, action) not in self.used and self.energy >= cost,
                    "reason": "week_completed" if self.ending is not None else "used_today" if (npc, action) in self.used else "not_enough_energy" if self.energy < cost else ""}
                    for action, (_, _, cost) in ACTIONS.items()} for npc in NPCS}}

def act(state, npc, action):
    if state.ending is not None:
        raise ValueError("week already completed")
    if npc not in NPCS or action not in ACTIONS:
        raise ValueError("unknown relationship action")
    key = (npc, action)
    if key in state.used:
        raise ValueError("action already used today")
    bond, stress, cost = ACTIONS[action]
    if state.energy < cost:
        raise ValueError("not enough energy")
    relationships = dict(state.relationships)
    relationships[npc] = max(-100, min(100, relationships[npc] + bond))
    return replace(state, energy=state.energy-cost, stress=max(0, min(100, state.stress+stress)),
                   relationships=relationships, used=state.used | {key})

def next_day(state):
    if state.ending is not None:
        raise ValueError("week already completed")
    if state.day == 7:
        ending = "connected" if min(state.relationships.values()) >= 20 and state.stress <= 60 else "needs_support"
        return replace(state, ending=ending)
    return replace(state, day=state.day+1, energy=6, stress=max(0,state.stress-5),
                   relationships=dict(state.relationships), used=frozenset())
