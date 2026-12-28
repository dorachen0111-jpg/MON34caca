"""校園版卡卡頌 Flask 主程式。啟動：python app.py（http://127.0.0.1:5000）"""
import os
from flask import Flask, jsonify, request, render_template
from game.engine import Game, GameError

app = Flask(__name__)
app.config["JSON_AS_ASCII"] = False
GAME = None  # 單一對局（簡化版；Render 請維持單一 worker）


def _json():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise GameError("請求內容必須是 JSON 物件。")
    return data


def _game():
    if GAME is None:
        raise GameError("尚未開始遊戲，請先建立新遊戲。")
    return GAME


@app.errorhandler(GameError)
def on_game_error(e):
    return jsonify({"error": str(e)}), 400


@app.errorhandler(404)
def on_404(e):
    return jsonify({"error": "找不到此路徑。"}), 404


@app.route("/")
def index():
    return render_template("index.html")


@app.post("/api/new_game")
def new_game():
    global GAME
    d = _json()
    GAME = Game(d.get("players") or d.get("names"), seed=d.get("seed"))
    return jsonify(GAME.to_state())


@app.get("/api/state")
def state():
    return jsonify(_game().to_state())


@app.post("/api/draw")
def draw():
    g = _game(); g.draw(); return jsonify(g.to_state())


@app.post("/api/rotate")
def rotate():
    g = _game()
    try:
        angle = int(_json().get("angle"))
    except (TypeError, ValueError):
        raise GameError("角度必須是數字。")
    g.rotate(angle)
    return jsonify(g.to_state())


@app.post("/api/place")
def place():
    g = _game(); d = _json()
    g.place(d.get("x"), d.get("y"))
    return jsonify(g.to_state())


@app.post("/api/discard")
def discard():
    g = _game(); g.discard(); return jsonify(g.to_state())


@app.post("/api/meeple")
def meeple():
    g = _game(); d = _json()
    if not isinstance(d.get("place"), bool):
        raise GameError("place 必須是 true 或 false。")
    g.meeple(d["place"])
    return jsonify(g.to_state())


@app.post("/api/end_turn")
def end_turn():
    g = _game(); g.end_turn(); return jsonify(g.to_state())


@app.get("/api/result")
def result():
    g = _game()
    if g.result is None:
        raise GameError("遊戲尚未結束，沒有結算結果。")
    return jsonify(g.result)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
