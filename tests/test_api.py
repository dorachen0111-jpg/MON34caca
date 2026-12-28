"""API 測試（Flask test client）。"""
import unittest
import app as appmod


class TestApi(unittest.TestCase):
    def setUp(self):
        self.c = appmod.app.test_client()

    def post(self, path, **body):
        return self.c.post(path, json=body)

    def test_requires_game(self):
        appmod.GAME = None
        r = self.c.get("/api/state"); self.assertEqual(r.status_code, 400)
        self.assertIn("error", r.get_json())

    def test_new_game_validation(self):
        for names in (["", "b"], ["a", "a"]):
            r = self.post("/api/new_game", players=names); self.assertEqual(r.status_code, 400)
        r = self.post("/api/new_game", players=["小明", "小華"], seed=5)
        self.assertEqual(r.status_code, 200); s = r.get_json()
        self.assertEqual(s["phase"], "draw"); self.assertEqual(s["deck_count"], 23)

    def test_full_turn_and_errors(self):
        self.post("/api/new_game", players=["小明", "小華"], seed=5)
        self.assertEqual(self.post("/api/place", x=1, y=0).status_code, 400)
        s = self.post("/api/draw").get_json(); self.assertEqual(s["phase"], "rotate")
        self.assertEqual(self.post("/api/rotate", angle=45).status_code, 400)
        for a in (0, 90, 180, 270):
            s = self.post("/api/rotate", angle=a).get_json()
            if s["valid_placements"]: break
        if not s["valid_placements"]:
            s = self.post("/api/discard").get_json(); self.assertEqual(s["current"], 1); return
        v = s["valid_placements"][0]
        s = self.post("/api/place", x=v["x"], y=v["y"]).get_json()
        self.assertIn(s["phase"], ("meeple", "draw"))
        self.assertEqual(self.c.get("/api/result").status_code, 400)

    def test_index(self):
        self.assertEqual(self.c.get("/").status_code, 200)


if __name__ == "__main__":
    unittest.main()
