"""終局判定、計分與勝負。game 為 {"players","board","tile_deck"}（同原程式結構）。"""
from .config import SCORING_ORDER, SCORE_PER_BUILDING


def check_game_over(game):
    if not game["tile_deck"]:
        return True
    return all(p["meeples"] == 0 for p in game["players"])


def score_buildings(game):
    """逐棟計分（會修改玩家分數與佔領清單），回傳每棟明細。"""
    players, board = game["players"], game["board"]
    out = []
    for b in SCORING_ORDER:
        coords = sorted((c for c, t in board.items()
                         if t is not None and t["placed"] and t["type"] == "building"
                         and t["name"] == b), key=lambda c: (c[1], c[0]))
        counts = {p["name"]: 0 for p in players}
        for c in coords:
            for m in board[c]["meeples"]:
                counts[m["player"]] += 1
        c1, c2 = counts[players[0]["name"]], counts[players[1]["name"]]
        owner = 0 if c1 > c2 else 1 if c2 > c1 else None
        if owner is not None:
            players[owner]["score"] += SCORE_PER_BUILDING
            players[owner]["buildings"].append(b)
        out.append({"building": b, "tiles": len(coords), "meeples": [c1, c2],
                    "owner": owner,
                    "owner_name": players[owner]["name"] if owner is not None else None,
                    "points": SCORE_PER_BUILDING if owner is not None else 0,
                    "coords": [list(c) for c in coords]})
    return out


def decide_winner(players):
    a, b = players
    if a["score"] != b["score"]:
        return (0 if a["score"] > b["score"] else 1), "score"
    if len(a["buildings"]) != len(b["buildings"]):
        return (0 if len(a["buildings"]) > len(b["buildings"]) else 1), "buildings"
    return None, "tie"
