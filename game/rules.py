"""可替換規則表：日後依報告調整規則時，只需改這裡的對應函式。"""
from . import board as _board, scoring as _scoring

RULES = {
    "is_edge_compatible": _board.is_edge_compatible,
    "can_place_tile_at": _board.can_place_tile_at,
    "score_buildings": _scoring.score_buildings,
    "check_game_over": _scoring.check_game_over,
}


def can_place(board, coord, tile):
    return RULES["can_place_tile_at"](board, coord, tile,
                                      compat=RULES["is_edge_compatible"])


def valid_placements(board, tile):
    return _board.get_valid_placements(board, tile, checker=can_place)
