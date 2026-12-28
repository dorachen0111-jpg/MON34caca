"""規則測試。執行：python -m pytest tests -v（於專案根目錄）"""
import contextlib, importlib.util, io, os, random, copy, unittest

from game import tiles as T, board as B, scoring as S
from game.engine import Game, GameError
from game.config import ANGLES

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_spec = importlib.util.spec_from_file_location("orig", os.path.join(ROOT, "original", "carcassonne_cli.py"))
orig = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(orig)


def mk(name, number, placed=True):
    for t in T.build_raw_tiles():
        if t["name"] == name and t["number"] == number:
            return {**t, "placed": placed, "meeple": None, "meeple_symbol": None, "meeples": []}
    raise KeyError((name, number))


def land(n=1, placed=True):
    return mk("土地", n, placed)


class TestRotate(unittest.TestCase):
    def test_clockwise_mapping(self):
        t = mk("紅樓", 1)  # right=切1 bottom=切2
        r = T.rotate_tile(t, 1)
        self.assertEqual(r["edges"], {"top": "土地", "right": "土地", "bottom": "紅樓_切1", "left": "紅樓_切2"})

    def test_four_turns_identity_and_no_mutation(self):
        t = mk("誠正大樓", 2); before = copy.deepcopy(t)
        self.assertEqual(T.rotate_tile(t, 4)["edges"], t["edges"])
        T.rotate_tile(t, 3)
        self.assertEqual(t, before)

    def test_engine_rotation_is_not_cumulative(self):
        g = Game(["甲", "乙"], seed=3); g.draw()
        g.rotate(90); a = g.rotated["edges"]
        g.rotate(90); self.assertEqual(g.rotated["edges"], a)
        g.rotate(0); self.assertEqual(g.rotated["edges"], g.hand["edges"])


class TestEdges(unittest.TestCase):
    def test_compat(self):
        c = B.is_edge_compatible
        self.assertTrue(c("土地", "土地"))
        self.assertFalse(c("土地", "紅樓_切1"))
        self.assertFalse(c("紅樓_切1", "土地"))
        self.assertTrue(c("紅樓_切1", "紅樓_切1"))
        self.assertFalse(c("紅樓_切1", "紅樓_切2"))
        self.assertFalse(c("紅樓_切1", "中山館_切1"))

    def test_labels(self):
        self.assertEqual(T.format_edge_label("紅樓_切1"), "紅樓(切口A)")
        self.assertEqual(T.format_edge_label("誠正大樓_切2"), "誠正大樓(切口B)")


class TestPlacement(unittest.TestCase):
    def test_occupied_and_isolated(self):
        board = {(0, 0): land()}
        self.assertEqual(B.can_place_tile_at(board, (0, 0), land(2))[1], "該位置已經有板塊了。")
        ok, why = B.can_place_tile_at(board, (5, 5), land(2))
        self.assertFalse(ok); self.assertIn("必須接著", why)

    def test_mismatch_reason_is_specific(self):
        board = {(0, 0): mk("紅樓", 1)}  # right=切1
        ok, why = B.can_place_tile_at(board, (1, 0), land(2))
        self.assertFalse(ok); self.assertIn("(0, 0)", why); self.assertIn("紅樓(切口A)", why)

    def test_unbounded_extension(self):
        board = {(0, 0): land()}
        self.assertTrue(B.can_place_tile_at(board, (-1, 0), land(2))[0])
        board[(-1, 0)] = land(2); board[(-2, 0)] = land(3)
        self.assertTrue(B.can_place_tile_at(board, (-3, 0), land(4))[0])

    def test_cut_to_cut_ok(self):
        board = {(0, 0): mk("紅樓", 1)}  # right=切1
        self.assertTrue(B.can_place_tile_at(board, (1, 0), mk("紅樓", 2))[0])  # left=切1
        self.assertFalse(B.can_place_tile_at(board, (1, 0), mk("紅樓", 3))[0])

    def test_same_building_cannot_be_back_to_back(self):
        board = {(0, 0): mk("紅樓", 2)}  # left=切1，其餘土地
        far = mk("紅樓", 3)  # top=切2
        ok, why = B.can_place_tile_at(board, (1, 0), T.rotate_tile(far, 0))
        self.assertFalse(ok); self.assertIn("背對背", why)

    def test_first_of_building_only_needs_compatible_edges(self):
        board = {(0, 0): land()}
        t = mk("中山館", 3)  # top=切2，其餘土地
        self.assertFalse(B.can_place_tile_at(board, (0, 1), t)[0])  # 切口朝向土地：不合法
        self.assertTrue(B.can_place_tile_at(board, (1, 0), t)[0])   # 土地朝向土地：合法（場上尚無中山館）

    def test_valid_placements_sorted_by_y_then_x(self):
        board = {(0, 0): land()}
        v = B.get_valid_placements(board, land(2))
        self.assertEqual(v, [(0, -1), (-1, 0), (1, 0), (0, 1)])


class TestEngine(unittest.TestCase):
    def test_name_validation(self):
        for names in (["", "b"], ["a", " "], ["a", "a"], ["a"]):
            with self.assertRaises(GameError):
                Game(names)

    def test_initial_state(self):
        g = Game(["甲", "乙"], seed=1)
        self.assertEqual(len(g.deck), 23); self.assertEqual(list(g.board), [(0, 0)])
        self.assertEqual([p["meeples"] for p in g.players], [6, 6])
        self.assertEqual([p["symbol"] for p in g.players], ["①", "②"])

    def _setup(self, board, deck, names=("甲", "乙")):
        g = Game(list(names), seed=0); g.board = board; g.deck = deck; return g

    def test_land_tile_auto_switches_and_no_meeple(self):
        g = self._setup({(0, 0): land()}, [land(2), land(3)])
        g.draw(); g.rotate(0); g.place(1, 0)
        self.assertEqual(g.phase, "draw"); self.assertEqual(g.current, 1); self.assertEqual(g.round, 2)
        self.assertEqual(g.players[0]["meeples"], 6)

    def test_building_meeple_flow_and_one_per_tile(self):
        g = self._setup({(0, 0): land()}, [T.rotate_tile(mk("中山館", 3), 1), land(2)])
        g.draw(); g.rotate(0)  # 引擎旋轉相對原始；改用 90°
        g.rotate(90); g.place(1, 0)
        self.assertEqual(g.phase, "meeple")
        g.meeple(True)
        self.assertEqual(g.players[0]["meeples"], 5)
        self.assertEqual(len(g.board[(1, 0)]["meeples"]), 1)
        self.assertEqual(g.current, 1)

    def test_skip_meeple_via_end_turn(self):
        g = self._setup({(0, 0): land()}, [mk("中山館", 3), land(2)])
        g.draw(); g.rotate(90); g.place(1, 0)
        g.end_turn()
        self.assertEqual(g.players[0]["meeples"], 6); self.assertEqual(g.current, 1)
        with self.assertRaises(GameError):
            g.end_turn()

    def test_building_with_zero_meeples_auto_ends(self):
        g = self._setup({(0, 0): land()}, [mk("中山館", 3), land(2)])
        g.players[0]["meeples"] = 0
        g.draw(); g.rotate(90); g.place(1, 0)
        self.assertEqual(g.phase, "draw"); self.assertEqual(g.current, 1)

    def test_meeple_out_event(self):
        g = self._setup({(0, 0): land()}, [mk("中山館", 3), land(2), land(3)])
        g.players[0]["meeples"] = 1
        g.draw(); g.rotate(90); g.place(1, 0); g.meeple(True)
        self.assertTrue(any(e["type"] == "meeple_out" for e in g.events))
        self.assertEqual(g.phase, "draw")  # 單方用盡，遊戲繼續

    def test_both_zero_meeples_ends_game(self):
        g = self._setup({(0, 0): land()}, [mk("中山館", 3), land(2), land(3)])
        g.players[1]["meeples"] = 0; g.players[0]["meeples"] = 1
        g.draw(); g.rotate(90); g.place(1, 0); g.meeple(True)
        self.assertEqual(g.phase, "over"); self.assertIsNotNone(g.result)

    def test_deck_empty_ends_game_after_last_turn(self):
        g = self._setup({(0, 0): land()}, [land(2)])
        g.draw(); g.rotate(0); g.place(1, 0)
        self.assertEqual(g.phase, "over")

    def test_stuck_detection_and_discard(self):
        g = self._setup({(0, 0): mk("紅樓", 2)}, [mk("紅樓", 3), land(2)])
        g.draw()
        self.assertTrue(g.stuck)
        g.discard()
        self.assertTrue(any(e["type"] == "unplaceable" for e in g.events))
        self.assertEqual(g.current, 1); self.assertEqual(len(g.discarded), 1)
        self.assertEqual(g.players[0]["meeples"], 6)

    def test_voluntary_discard(self):
        g = self._setup({(0, 0): land()}, [land(2), land(3)])
        g.draw(); g.rotate(0); g.discard()
        self.assertTrue(any(e["type"] == "discard" for e in g.events))
        self.assertEqual(g.current, 1)

    def test_illegal_actions_raise(self):
        g = Game(["甲", "乙"], seed=1)
        with self.assertRaises(GameError): g.rotate(90)
        with self.assertRaises(GameError): g.place(1, 0)
        g.draw()
        with self.assertRaises(GameError): g.draw()
        with self.assertRaises(GameError): g.rotate(45)
        with self.assertRaises(GameError): g.meeple(True)


def _game(players, board, deck=None):
    return {"players": players, "board": board, "tile_deck": deck or []}


def _pl(a="甲", b="乙"):
    return [{"name": a, "meeples": 3, "score": 0, "buildings": [], "symbol": "①"},
            {"name": b, "meeples": 3, "score": 0, "buildings": [], "symbol": "②"}]


def _with_meeple(tile, p):
    tile["meeples"].append({"player": p["name"], "symbol": p["symbol"]}); return tile


class TestScoring(unittest.TestCase):
    def test_majority_gets_3_and_tie_nobody(self):
        pl = _pl(); b = {}
        b[(0, 0)] = _with_meeple(mk("紅樓", 1), pl[0])
        b[(1, 0)] = _with_meeple(mk("紅樓", 2), pl[0])
        b[(0, 3)] = _with_meeple(mk("紅樓", 3), pl[1])
        b[(5, 5)] = _with_meeple(mk("中山館", 1), pl[0])
        b[(6, 5)] = _with_meeple(mk("中山館", 2), pl[1])  # 平手
        S.score_buildings(_game(pl, b))
        self.assertEqual(pl[0]["score"], 3); self.assertEqual(pl[0]["buildings"], ["紅樓"])
        self.assertEqual(pl[1]["score"], 0)

    def test_zero_zero_no_score(self):
        pl = _pl(); S.score_buildings(_game(pl, {(0, 0): land()}))
        self.assertEqual([p["score"] for p in pl], [0, 0])

    def test_scoring_is_by_name_not_connectivity(self):
        pl = _pl(); b = {(0, 0): _with_meeple(mk("文薈樓", 1), pl[1]),
                         (9, 9): _with_meeple(mk("文薈樓", 3), pl[1])}
        S.score_buildings(_game(pl, b)); self.assertEqual(pl[1]["score"], 3)

    def test_winner_rules(self):
        a, b = _pl()
        a["score"], b["score"] = 6, 3; self.assertEqual(S.decide_winner([a, b]), (0, "score"))
        a["score"], b["score"] = 3, 3
        a["buildings"], b["buildings"] = ["x"], []; self.assertEqual(S.decide_winner([a, b]), (0, "buildings"))
        a["buildings"] = []; self.assertEqual(S.decide_winner([a, b]), (None, "tie"))

    def test_game_over_conditions(self):
        pl = _pl()
        self.assertTrue(S.check_game_over(_game(pl, {}, [])))
        self.assertFalse(S.check_game_over(_game(pl, {}, [1])))
        pl[0]["meeples"] = 0; self.assertFalse(S.check_game_over(_game(pl, {}, [1])))
        pl[1]["meeples"] = 0; self.assertTrue(S.check_game_over(_game(pl, {}, [1])))


class TestAgainstOriginal(unittest.TestCase):
    """以固定隨機種子比對移植版與 original/carcassonne_cli.py。"""

    def test_deck_order_same_for_seeds(self):
        for seed in range(60):
            random.seed(seed); ob, od = orig.initialize_board()
            nb, nd = B.init_board(random.Random(seed))
            self.assertEqual(ob, nb, seed); self.assertEqual(od, nd, seed)

    def test_rotate_equal(self):
        for t in T.build_raw_tiles():
            t = {**t, "placed": False, "meeple": None, "meeple_symbol": None, "meeples": []}
            for k in range(8):
                self.assertEqual(orig.rotate_tile(t, k), T.rotate_tile(t, k))

    def test_placement_rules_equal_over_random_games(self):
        checks = 0
        for seed in range(25):
            g = Game([f"甲{seed}", f"乙{seed}"], seed=seed)
            rnd = random.Random(seed)
            while g.phase != "over":
                g.draw()
                hand = g.hand
                for k in range(4):
                    rt = T.rotate_tile(hand, k)
                    self.assertEqual(orig.get_valid_placements(g.board, rt),
                                     B.get_valid_placements(g.board, rt))
                    cands = {c for (x, y) in g.board for c, _, _ in B.get_neighbors((x, y))}
                    cands |= {(0, 0), (40, 40)}
                    for c in cands:
                        self.assertEqual(orig.can_place_tile_at(g.board, c, rt),
                                         B.can_place_tile_at(g.board, c, rt))
                        checks += 1
                opts = [k for k in range(4) if B.get_valid_placements(g.board, T.rotate_tile(hand, k))]
                if not opts:
                    g.discard(); continue
                g.rotate(90 * rnd.choice(opts))
                x, y = rnd.choice([(c[0], c[1]) for c in B.get_valid_placements(g.board, g.rotated)])
                g.place(x, y)
                if g.phase == "meeple":
                    g.meeple(rnd.random() < 0.7)
        self.assertGreater(checks, 1000)

    def test_scoring_equal_over_random_games(self):
        for seed in range(25):
            g = Game(["甲", "乙"], seed=seed); rnd = random.Random(seed + 100)
            while g.phase != "over":
                g.draw()
                opts = [k for k in range(4) if B.get_valid_placements(g.board, T.rotate_tile(g.hand, k))]
                if not opts:
                    g.discard(); continue
                g.rotate(90 * rnd.choice(opts))
                x, y = rnd.choice(B.get_valid_placements(g.board, g.rotated)); g.place(x, y)
                if g.phase == "meeple": g.meeple(rnd.random() < 0.8)
            # 以遊戲結束前的盤面重算：先還原玩家分數再用原程式計分
            ref = {"players": [{**p, "score": 0, "buildings": []} for p in g.players],
                   "board": g.board, "tile_deck": []}
            with contextlib.redirect_stdout(io.StringIO()):
                orig.calculate_scores(ref)
            self.assertEqual([(p["score"], p["buildings"]) for p in ref["players"]],
                             [(p["score"], p["buildings"]) for p in g.players], seed)
            # 勝負：原程式邏輯
            w = g.result["winner"]; a, b = ref["players"]
            exp = (0 if a["score"] > b["score"] else 1 if b["score"] > a["score"] else
                   0 if len(a["buildings"]) > len(b["buildings"]) else
                   1 if len(b["buildings"]) > len(a["buildings"]) else None)
            self.assertEqual(w, exp)


if __name__ == "__main__":
    unittest.main()
