"""Strict version-1 local backup reader. Not an authenticity or anti-cheat mechanism."""
if __package__:
    from .relationships import ClassDay, NPCS, ACTIONS
else:
    from relationships import ClassDay, NPCS, ACTIONS

def decode_save(save):
    keys={"format","version","rules_version","day","energy","stress","relationships","used","ending"}
    if type(save) is not dict or set(save)!=keys:
        raise ValueError("invalid fields")
    if save["format"]!="classroom-relationships" or type(save["version"]) is not int or save["version"]!=1 or type(save["rules_version"]) is not int or save["rules_version"]!=1:
        raise ValueError("unsupported version")
    for key,low,high in (("day",1,7),("energy",0,6),("stress",0,100)):
        if type(save[key]) is not int or not low<=save[key]<=high: raise ValueError("invalid range")
    bonds=save["relationships"]
    if type(bonds) is not dict or set(bonds)!=set(NPCS) or any(type(v) is not int or not -100<=v<=100 for v in bonds.values()):
        raise ValueError("invalid relationships")
    used=save["used"]
    if type(used) is not list or len(used)>9: raise ValueError("invalid used actions")
    pairs=[]
    for pair in used:
        if type(pair) is not list or len(pair)!=2 or type(pair[0]) is not str or type(pair[1]) is not str or pair[0] not in NPCS or pair[1] not in ACTIONS: raise ValueError("invalid action")
        pairs.append(tuple(pair))
    if len(set(pairs))!=len(pairs) or 6-sum(ACTIONS[a][2] for _,a in pairs)!=save["energy"]: raise ValueError("inconsistent energy")
    ending=save["ending"]
    if ending is not None:
        expected="connected" if min(bonds.values())>=20 and save["stress"]<=60 else "needs_support"
        if save["day"]!=7 or ending!=expected: raise ValueError("inconsistent ending")
    return ClassDay(day=save["day"],energy=save["energy"],stress=save["stress"],relationships=bonds,used=frozenset(pairs),ending=ending)
