/* 入口與狀態同步：送操作到後端 → 依事件列表播放演出 → 以後端狀態更新畫面。 */
(() => {
  let S = null, busy = false;
  const $ = UI.$;

  function lock(b) { busy = b; UI.setBusy(b); }

  async function handle(ev, st, prev) {
    switch (ev.type) {
      case "draw": Sfx.play("draw"); await Anim.flyDeck(); await Scene3D.Hand.show(ev.tile); break;
      case "rotate": Sfx.play("rotate"); await Scene3D.Hand.rotateTo(ev.angle); break;
      case "place": {
        Scene3D.setGhosts([]);
        await Anim.placeTile(ev.tile, ev.x, ev.y, prev ? prev.rotation : 0);
        Scene3D.Hand.clear(); Cam.fit(Scene3D.bounds());
        if (ev.is_land) await Anim.landShow(ev.x, ev.y, ev.tile);
        break;
      }
      case "meeple_placed": await Anim.placeMeeple(ev.x, ev.y, ev.player); break;
      case "meeple_skipped": Scene3D.setRing(null); break;
      case "meeple_out": await Anim.meepleOut(ev.player, st.last_placed); break;
      case "unplaceable": await Anim.unplaceable(); break;
      case "discard": await Scene3D.Hand.fadeOut(); break;
      case "game_over": {
        S = st; UI.render(st);
        const r = await API.result();
        await Anim.scoring(r); await Anim.celebrate(r); UI.showResult(r);
        break;
      }
    }
  }

  async function play(st) {
    for (const ev of st.events) { try { await handle(ev, st, S); } catch (e) { console.warn("演出失敗（不影響遊戲）：", e); } }
    try {
      Scene3D.syncBoard(st.board);
      Scene3D.setGhosts(st.valid_placements);
      Scene3D.setRing(st.phase === "meeple" && st.last_placed ? { x: st.last_placed[0], y: st.last_placed[1] } : null);
      if (!st.hand_original) Scene3D.Hand.clear();
    } catch (e) { console.warn(e); }
  }

  async function act(fn) {
    if (busy) return;
    lock(true);
    try {
      const st = await fn();
      UI.msg(""); await play(st); S = st;
    } catch (e) { UI.msg(e.message, true); Sfx.play("error"); }
    finally { lock(false); if (S) { $("message").className = $("message").classList.contains("error") ? "error" : ""; UI.render(S); } }
  }
  const run = (fn) => { Sfx.unlock(); UI.$("message").className = ""; return act(fn); };

  async function start() {
    const a = $("name1").value.trim(), b = $("name2").value.trim(), err = $("start-error");
    if (!a || !b) { err.textContent = "玩家名稱不能空白。"; return; }
    if (a === b) { err.textContent = "兩位玩家名稱不能重複。"; return; }
    err.textContent = ""; Sfx.unlock();
    try {
      const st = await API.newGame([a, b]);
      UI.showHud();
      if (!Scene3D.init($("stage"), $("hand-canvas"))) UI.msg("此瀏覽器無法啟用 3D，已切換為簡易模式（仍可完整遊玩）。", true);
      S = st; Scene3D.syncBoard(st.board); Cam.fit(Scene3D.bounds(), 10);
      Anim.banner("遊戲開始！", 1000); UI.render(st); UI.msg(st.message || "輪到玩家 ① 抽牌。");
      bindCanvas();
    } catch (e) { err.textContent = e.message; }
  }

  function bindCanvas() {
    if (!Scene3D.ok) return;
    const c = Scene3D.renderer.domElement; let down = null;
    c.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; });
    c.addEventListener("pointerup", (e) => {
      if (!down || busy || !S) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5; down = null; if (moved) return;
      const hit = Scene3D.pick(e, S.phase === "meeple" ? S.last_placed : null);
      if (!hit) return;
      if (hit.kind === "ghost" && S.phase === "place") run(() => API.place(hit.cell.x, hit.cell.y));
      else if (hit.kind === "tile" && S.phase === "meeple") run(() => API.meeple(true));
    });
  }

  $("btn-start").onclick = start;
  ["name1", "name2"].forEach((id) => $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") start(); }));
  $("btn-draw").onclick = () => run(() => API.draw());
  document.querySelectorAll(".rot").forEach((b) => (b.onclick = () => run(() => API.rotate(+b.dataset.angle))));
  $("btn-cw").onclick = () => run(() => API.rotate((((S ? S.rotation : 0) + 90) % 360)));
  $("btn-discard").onclick = () => run(() => API.discard());
  $("btn-meeple-yes").onclick = () => run(() => API.meeple(true));
  $("btn-meeple-no").onclick = () => run(() => API.endTurn());
  $("coord-list").addEventListener("click", (e) => { const b = e.target.closest(".coord"); if (b) run(() => API.place(+b.dataset.x, +b.dataset.y)); });
  $("btn-reset-cam").onclick = () => Cam.reset(Scene3D.bounds());
  $("btn-mute").onclick = () => { $("btn-mute").textContent = "音效：" + (Sfx.toggle() ? "關" : "開"); };
})();
