"""玩家與米寶管理。"""
from .config import MEEPLES_PER_PLAYER


def new_player(name, symbol):
    return {"name": name, "meeples": MEEPLES_PER_PLAYER, "score": 0,
            "buildings": [], "symbol": symbol}


def can_place_meeple(player, tile):
    """建築板塊 + 該格無米寶 + 玩家尚有米寶。"""
    return (tile["type"] == "building" and not tile["meeples"]
            and player["meeples"] > 0)


def place_meeple(player, tile):
    tile["meeple"] = player["name"]
    tile["meeple_symbol"] = player["symbol"]
    tile["meeples"].append({"player": player["name"], "symbol": player["symbol"]})
    player["meeples"] -= 1
