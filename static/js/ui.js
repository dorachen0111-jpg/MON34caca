/* HUD 與操作介面：計分板、手牌資訊、操作按鈕、訊息、結算畫面。 */
const UI = (() => {
  const $ = (id) => document.getElementById(id);
  const PCOL = ["var(--p0)", "var(--p1)"];
  let busy = false, last = null;

  function msg(text, isError = false) { const m = $("message"); m.textContent = text || ""; m.className = isError ? "error" : ""; }
  function edgeInfo(h) {
    if (!h) return "";
    const l = h.labels, kind = h.type === "building" ? `建築 ➔ ${h.name} #${h.number}` : `土地 #${h.number}`;
    return `<b>${kind}</b><br>上：${l.top}<br>右：${l.right}<br>下：${l.bottom}<br>左：${l.left}`;
  }
  function render(s) {
    if (!s) return; last = s;
    s.players.forEach((p, i) => {
      const dots = "●".repeat(p.meeples) + "○".repeat(6 - p.meeples);
      $("pcard" + i).className = "pcard" + (s.current === i && s.phase !== "over" ? " active" : "");
      $("pcard" + i).innerHTML = `<div class="nm"><span class="dot" style="background:${PCOL[i]}">${p.symbol}</span>${esc(p.name)}</div>
        <div class="st">分數 <b>${p.score}</b>　米寶 <span style="color:${i ? "#1b8a80" : "#d24a1f"}">${dots}</span> ${p.meeples}/6<br>佔領：${p.buildings.length ? esc(p.buildings.join("、")) : "—"}</div>`;
    });
    $("round-info").textContent = `第 ${s.round} 回合`;
    $("turn-info").innerHTML = s.phase === "over" ? "遊戲結束" : `輪到：<b>${esc(s.current_name)}</b> ${s.players[s.current].symbol}`;
    $("deck-info").textContent = `牌堆 ${s.deck_count} 張`;
    $("phase-label").textContent = s.phase_label;
    $("edge-info").innerHTML = s.phase === "draw" ? "請先抽牌。" : s.phase === "meeple" ? "已放置建築板塊。" : edgeInfo(s.hand || s.hand_original);
    const ph = s.phase;
    $("row-draw").hidden = ph !== "draw";
    $("row-rotate").hidden = !(ph === "rotate" || ph === "place");
    $("row-coords").hidden = ph !== "place";
    $("row-meeple").hidden = ph !== "meeple";
    document.querySelectorAll(".rot").forEach((b) => { b.classList.toggle("on", +b.dataset.angle === s.rotation && ph !== "draw"); b.disabled = busy || s.stuck; });
    $("btn-cw").disabled = busy || s.stuck;
    $("btn-draw").disabled = busy; $("btn-discard").disabled = busy;
    $("btn-meeple-yes").disabled = busy; $("btn-meeple-no").disabled = busy;
    $("btn-discard").textContent = s.stuck ? "棄置此牌" : "放棄此牌 (q)";
    const cl = $("coord-list"); cl.innerHTML = "";
    (s.valid_placements || []).forEach((c) => { const b = document.createElement("button"); b.className = "btn small coord"; b.textContent = `(${c.x}, ${c.y})`; b.disabled = busy; b.dataset.x = c.x; b.dataset.y = c.y; cl.appendChild(b); });
    if (s.message && !$("message").classList.contains("error")) msg(s.message);
  }
  function esc(t) { return String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function setBusy(b) { busy = b; if (last) render(last); }
  function showHud() { $("start-screen").hidden = true; $("hud").hidden = false; }
  function showResult(r) {
    const P = r.players;
    const rows = r.buildings.map((b) => `<tr><td>${b.building}</td><td>${b.meeples[0]}</td><td>${b.meeples[1]}</td><td>${b.owner === null ? "—" : esc(b.owner_name) + " +" + b.points}</td></tr>`).join("");
    const win = r.tie ? "🤝 平手！雙方積分與佔領建築數相同" : `🏆 ${esc(r.winner_name)} 獲勝！（${r.reason === "score" ? "總分較高" : "同分，佔領建築較多"}）`;
    $("result-body").innerHTML = `<h2>結算</h2><div class="win">${win}</div>
      <table><tr><th>建築</th><th>${P[0].symbol} ${esc(P[0].name)}</th><th>${P[1].symbol} ${esc(P[1].name)}</th><th>歸屬</th></tr>${rows}</table>
      <p>${P.map((p) => `${p.symbol} ${esc(p.name)}：<b>${p.score}</b> 分，佔領 ${p.buildings.length} 棟`).join("<br>")}</p>
      <button id="btn-restart" class="btn primary">重新開始</button>`;
    $("result-screen").hidden = false; $("btn-restart").onclick = () => location.reload();
  }
  return { $, render, msg, setBusy, showHud, showResult };
})();
