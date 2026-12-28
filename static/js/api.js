/* JSON API 呼叫：前端只送操作，所有規則由後端判定。 */
const API = (() => {
  async function call(path, method = "GET", body) {
    let r;
    try {
      r = await fetch(path, { method, headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (e) { throw new Error("無法連線到伺服器，請確認後端已啟動。"); }
    let j = {};
    try { j = await r.json(); } catch (e) { j = { error: "伺服器回應格式錯誤。" }; }
    if (!r.ok) throw new Error(j.error || "操作失敗。");
    return j;
  }
  return {
    newGame: (names) => call("/api/new_game", "POST", { players: names }),
    state: () => call("/api/state"),
    draw: () => call("/api/draw", "POST", {}),
    rotate: (angle) => call("/api/rotate", "POST", { angle }),
    place: (x, y) => call("/api/place", "POST", { x, y }),
    discard: () => call("/api/discard", "POST", {}),
    meeple: (place) => call("/api/meeple", "POST", { place }),
    endTurn: () => call("/api/end_turn", "POST", {}),
    result: () => call("/api/result"),
  };
})();
