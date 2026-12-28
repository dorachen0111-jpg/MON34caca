"""鄰居、邊緣相容、合法放置、可放座標掃描。"""
from .config import LAND
from .tiles import format_edge_label, build_deck


def get_neighbors(coord):
    x, y = coord
    return [((x, y - 1), "top", "bottom"), ((x + 1, y), "right", "left"),
            ((x, y + 1), "bottom", "top"), ((x - 1, y), "left", "right")]


def is_edge_compatible(a, b):
    if a == LAND or b == LAND:
        return a == LAND and b == LAND
    return a == b


def is_building_on_board(board, name):
    return any(t is not None and t["placed"] and t["type"] == "building"
               and t["name"] == name for t in board.values())


def can_place_tile_at(board, coord, tile, compat=is_edge_compatible):
    """回傳 (是否可放, 原因)。compat 可替換邊緣相容規則。"""
    if coord in board and board[coord] is not None and board[coord]["placed"]:
        return False, "該位置已經有板塊了。"
    has_nb = False
    same_cut = False
    for nb_coord, my_edge, nb_edge in get_neighbors(coord):
        nb = board.get(nb_coord)
        if nb is not None and nb["placed"]:
            has_nb = True
            mine, theirs = tile["edges"][my_edge], nb["edges"][nb_edge]
            if not compat(mine, theirs):
                return (False,
                        f"與相鄰板塊 ({nb_coord[0]}, {nb_coord[1]}) 邊緣不符"
                        f"（需為「{format_edge_label(theirs)}」，目前為「{format_edge_label(mine)}」）。")
            if (tile["type"] == "building" and mine != LAND
                    and nb["type"] == "building" and nb["name"] == tile["name"]):
                same_cut = True
    if not has_nb:
        return False, "板塊必須接著已放置的板塊放置（上下左右需有已放上的板塊）。"
    if tile["type"] == "building" and is_building_on_board(board, tile["name"]) and not same_cut:
        return (False,
                f"場上已經有「{tile['name']}」了！新的「{tile['name']}」必須從對應切口直接接上原建築，不能背對背分開。")
    return True, "可放置"


def get_valid_placements(board, tile, checker=can_place_tile_at):
    """掃描所有已放置板塊四周空位，依 (y, x) 排序回傳合法座標。"""
    cands = set()
    for (x, y), t in board.items():
        if t is not None and t["placed"]:
            for nb, _, _ in get_neighbors((x, y)):
                if nb not in board or board[nb] is None:
                    cands.add(nb)
    return [c for c in sorted(cands, key=lambda c: (c[1], c[0]))
            if checker(board, c, tile)[0]]


def init_board(rng):
    """洗牌，第 1 張放 (0,0)，其餘為抽牌堆。"""
    deck = build_deck(rng)
    start = deck.pop(0)
    start["placed"] = True
    return {(0, 0): start}, deck
