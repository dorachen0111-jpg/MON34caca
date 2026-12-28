"""板塊定義、洗牌、旋轉。"""
from .config import (LAND, SIDES, BUILDING_CUTS, DECK_BUILDING_ORDER,
                     LAND_TILE_COUNT)


def format_edge_label(edge_code):
    """內部邊緣代碼 -> 顯示名稱，例如「紅樓_切1」->「紅樓(切口A)」。"""
    if edge_code == LAND:
        return LAND
    name, cut = edge_code.split("_")
    return f"{name}(切口{'A' if cut == '切1' else 'B'})"


def _edges(cuts, name):
    e = {s: LAND for s in SIDES}
    for side, cut in cuts.items():
        e[side] = f"{name}_{cut}"
    return e


def build_raw_tiles():
    tiles = []
    for name in DECK_BUILDING_ORDER:
        for i, cuts in enumerate(BUILDING_CUTS[name], start=1):
            tiles.append({"type": "building", "name": name, "number": i,
                          "edges": _edges(cuts, name)})
    for i in range(1, LAND_TILE_COUNT + 1):
        tiles.append({"type": "land", "name": LAND, "number": i,
                      "edges": {s: LAND for s in SIDES}})
    return tiles


def build_deck(rng):
    """建立並洗牌 24 張板塊（rng 為 random.Random）。"""
    deck = [{**t, "placed": False, "meeple": None, "meeple_symbol": None,
             "meeples": []} for t in build_raw_tiles()]
    rng.shuffle(deck)
    return deck


def rotate_tile(tile, turns):
    """順時針旋轉 turns 次（每次 90°），回傳新副本，不修改原板塊。"""
    rotated = {**tile, "edges": dict(tile["edges"]),
               "meeples": list(tile["meeples"])}
    for _ in range(turns % 4):
        old = rotated["edges"]
        rotated["edges"] = {"top": old["left"], "right": old["top"],
                            "bottom": old["right"], "left": old["bottom"]}
    return rotated


def tile_to_json(tile):
    return {
        "type": tile["type"], "name": tile["name"], "number": tile["number"],
        "edges": dict(tile["edges"]),
        "labels": {s: format_edge_label(c) for s, c in tile["edges"].items()},
        "placed": tile["placed"], "meeple": tile["meeple"],
        "meeple_symbol": tile["meeple_symbol"],
        "meeples": [dict(m) for m in tile["meeples"]],
    }
