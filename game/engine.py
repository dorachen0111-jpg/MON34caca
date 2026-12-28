"""回合流程、換手、終局判定。所有規則判定在此執行。"""
import random
from .config import ANGLES, SYMBOLS, PHASE_LABELS
from .tiles import rotate_tile, tile_to_json
from .board import init_board
from .players import new_player, can_place_meeple, place_meeple
from .rules import RULES, can_place, valid_placements
from .scoring import decide_winner


class GameError(Exception):
    """非法操作（API 轉為 400 + 中文原因）。"""


class Game:
    def __init__(self, names, seed=None):
        names = [str(n).strip() for n in (names or [])]
        if len(names) != 2:
            raise GameError("需要 2 位玩家。")
        if any(n == "" for n in names):
            raise GameError("玩家名稱不能空白。")
        if names[0] == names[1]:
            raise GameError("兩位玩家名稱不能重複。")
        self.rng = random.Random(seed)
        self.players = [new_player(n, SYMBOLS[i]) for i, n in enumerate(names)]
        self.board, self.deck = init_board(self.rng)
        self.current, self.round, self.phase = 0, 1, "draw"
        self.hand = self.rotated = None
        self.rotation = 0
        self.stuck = False
        self.last_placed = None
        self.discarded = []
        self.result = None
        self.events, self.message = [], ""

    # ---- 輔助 ----
    def as_dict(self):
        return {"players": self.players, "board": self.board, "tile_deck": self.deck}

    def _begin(self):
        self.events, self.message = [], ""

    def _need(self, *phases):
        if self.phase not in phases:
            raise GameError(f"目前階段為「{PHASE_LABELS[self.phase]}」，無法執行此操作。")

    @property
    def player(self):
        return self.players[self.current]

    # ---- 動作 ----
    def draw(self):
        self._begin()
        self._need("draw")
        self.hand = self.deck.pop(0)
        self.rotation, self.rotated = 0, rotate_tile(self.hand, 0)
        self.stuck = not any(valid_placements(self.board, rotate_tile(self.hand, k))
                             for k in range(4))
        self.phase = "rotate"
        self.events.append({"type": "draw", "player": self.current,
                            "tile": tile_to_json(self.hand)})
        if self.stuck:
            self.message = "四個方向都沒有可放置的位置，此牌無法放置，請棄牌。"
        else:
            self.message = f"{self.player['name']} 抽到「{self.hand['name']}#{self.hand['number']}」，請選擇旋轉角度。"

    def rotate(self, angle):
        self._begin()
        self._need("rotate", "place")
        if angle not in ANGLES:
            raise GameError("角度錯誤！只能是 0、90、180、270。")
        prev = self.rotation
        self.rotation = angle
        self.rotated = rotate_tile(self.hand, angle // 90)  # 永遠相對原始方向
        n = len(valid_placements(self.board, self.rotated))
        self.phase = "place" if n else "rotate"
        self.events.append({"type": "rotate", "angle": angle, "prev_angle": prev,
                            "valid_count": n})
        self.message = ("請點選高亮格放置。" if n else
                        "此角度目前沒有可接續放置的空位，請重新選擇旋轉角度。")

    def place(self, x, y):
        self._begin()
        self._need("place")
        try:
            coord = (int(x), int(y))
        except (TypeError, ValueError):
            raise GameError("座標必須是整數。")
        ok, reason = can_place(self.board, coord, self.rotated)
        if not ok:
            raise GameError(reason)
        tile = self.rotated
        tile["placed"] = True
        self.board[coord] = tile
        self.last_placed, self.hand, self.rotated = coord, None, None
        self.events.append({"type": "place", "x": coord[0], "y": coord[1],
                            "player": self.current, "is_land": tile["type"] != "building",
                            "tile": tile_to_json(tile)})
        if tile["type"] != "building":
            self.message = "這是「土地」板塊，無法放置米寶，本回合結束。"
            return self._end_turn()
        if not can_place_meeple(self.player, tile):
            self.message = "你的米寶已經用完了，無法放置米寶，本回合結束。"
            return self._end_turn()
        self.phase = "meeple"
        self.message = "要在這塊建築上放米寶嗎？"

    def meeple(self, put):
        self._begin()
        self._need("meeple")
        tile = self.board[self.last_placed]
        if put:
            if not can_place_meeple(self.player, tile):
                raise GameError("無法放置米寶（該格已有米寶或你沒有米寶）。")
            place_meeple(self.player, tile)
            self.events.append({"type": "meeple_placed", "x": self.last_placed[0],
                                "y": self.last_placed[1], "player": self.current,
                                "symbol": self.player["symbol"]})
            if self.player["meeples"] == 0:
                self.events.append({"type": "meeple_out", "player": self.current})
            self.message = f"{self.player['name']} 放置了米寶。"
        else:
            self.events.append({"type": "meeple_skipped", "player": self.current})
            self.message = f"{self.player['name']} 選擇不放米寶。"
        self._end_turn()

    def end_turn(self):
        """等同「不放米寶，結束回合」，僅在放米寶階段可用。"""
        self.meeple(False)

    def discard(self):
        self._begin()
        self._need("rotate", "place")
        self.events.append({"type": "unplaceable" if self.stuck else "discard",
                            "player": self.current, "tile": tile_to_json(self.hand)})
        self.discarded.append(self.hand)
        self.hand = self.rotated = None
        self.message = "卡牌無法放置，棄置此牌。" if self.stuck else "放棄此牌，本回合結束。"
        self._end_turn()

    # ---- 換手 / 終局 ----
    def _end_turn(self):
        self.stuck = False
        self.current, self.round = 1 - self.current, self.round + 1
        self.events.append({"type": "turn_end", "next": self.current})
        if RULES["check_game_over"](self.as_dict()):
            self._finish()
        else:
            self.phase = "draw"

    def _finish(self):
        self.phase = "over"
        buildings = RULES["score_buildings"](self.as_dict())
        w, reason = decide_winner(self.players)
        self.result = {
            "players": [dict(p) for p in self.players],
            "buildings": buildings, "winner": w,
            "winner_name": self.players[w]["name"] if w is not None else None,
            "tie": w is None, "reason": reason,
        }
        self.events.append({"type": "game_over"})

    # ---- 狀態 ----
    def to_state(self):
        valid = []
        if self.phase == "place" and self.rotated is not None:
            valid = [{"x": x, "y": y} for x, y in valid_placements(self.board, self.rotated)]
        return {
            "players": [dict(p, out_of_meeples=p["meeples"] == 0) for p in self.players],
            "board": [{"x": x, "y": y, "tile": tile_to_json(t)}
                      for (x, y), t in sorted(self.board.items(), key=lambda i: (i[0][1], i[0][0]))],
            "deck_count": len(self.deck), "current": self.current,
            "current_name": self.player["name"], "round": self.round,
            "phase": self.phase, "phase_label": PHASE_LABELS[self.phase],
            "hand": tile_to_json(self.rotated) if self.rotated else None,
            "hand_original": tile_to_json(self.hand) if self.hand else None,
            "rotation": self.rotation, "valid_placements": valid,
            "stuck": self.stuck, "events": self.events, "message": self.message,
            "last_placed": list(self.last_placed) if self.last_placed else None,
            "result": self.result,
        }
