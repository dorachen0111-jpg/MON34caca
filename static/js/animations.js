/* 動畫與演出：抽牌、旋轉、落位、土地、米寶、無法放置、米寶用盡、插旗、結算。 */
const Anim = (() => {
  const list = []; let enabled = true;
  const E = {
    linear: (t) => t, out: (t) => 1 - Math.pow(1 - t, 3),
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    back: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    bounce: (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function tween(ms, fn, ease = "out") {
    if (!enabled) { try { fn(1, 1); } catch (e) {} return Promise.resolve(); }
    return new Promise((res) => list.push({ t: 0, ms, fn, e: E[ease] || E.out, res }));
  }
  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const a = list[i]; a.t += dt * 1000; const p = Math.min(1, a.t / a.ms);
      try { a.fn(a.e(p), p); } catch (e) { console.warn("動畫錯誤", e); a.t = a.ms; }
      if (p >= 1) { list.splice(i, 1); a.res(); }
    }
  }
  const el = (id) => document.getElementById(id);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ok = () => Scene3D.ok;

  async function banner(text, ms = 1100) {
    const b = el("banner"); b.textContent = text; b.classList.remove("show"); void b.offsetWidth; b.classList.add("show");
    await wait(ms); b.classList.remove("show");
  }
  function ticker(text) {
    const t = document.createElement("div"); t.className = "tk"; t.textContent = text; el("ticker").appendChild(t);
    setTimeout(() => t.remove(), 9000);
  }

  // 抽牌：牌堆圖示飛向手牌區
  async function flyDeck() {
    const from = el("deck-info").getBoundingClientRect(), to = el("hand-canvas").getBoundingClientRect();
    const d = document.createElement("div"); d.className = "deck-fly"; document.body.appendChild(d);
    const a = d.animate([{ left: from.left + "px", top: from.top + "px", transform: "scale(1) rotate(0)" },
      { left: to.left + to.width / 2 - 25 + "px", top: to.top + to.height / 2 - 25 + "px", transform: "scale(2.2) rotate(360deg)" }],
      { duration: 550, easing: "ease-in-out" });
    try { await a.finished; } catch (e) {} d.remove();
  }

  const key = (x, y) => x + "," + y;
  // 落位：先完成旋轉再平穩落入，伴隨彈跳與灰塵
  async function placeTile(t, x, y, rot) {
    if (!ok()) return;
    const g = M.tile(t), p = Scene3D.cellPos(x, y);
    g.position.copy(p).add(V(0, 5, 4)); g.rotation.y = 0; g.scale.setScalar(1.15);
    Scene3D.tileGroup.add(g); Scene3D.tiles.set(key(x, y), g);
    Cam.focus(p, 8, 700);
    const s = g.position.clone(), end = p.clone().add(V(0, 0.45, 0)), r0 = g.rotation.y;
    await Anim.tween(650, (e) => { g.position.lerpVectors(s, end, e); g.position.y += Math.sin(e * Math.PI) * 1.2; g.rotation.y = r0 * (1 - e); g.scale.setScalar(1.15 - 0.15 * e); }, "inOut");
    await Anim.tween(380, (e) => { g.position.y = p.y + 0.45 * (1 - E.bounce(e)); }, "linear");
    g.position.copy(p); FX.dust(p.clone().add(V(0, 0.15, 0))); Sfx.play("land");
  }

  // 土地演出：草樹搖晃 + 小動物
  async function landShow(x, y, t) {
    if (!ok()) return;
    const g = Scene3D.tiles.get(key(x, y)); if (!g) return;
    g.userData.boostUntil = performance.now() + 2800; Sfx.play("pop");
    const kind = t.number % 3, an = kind === 0 ? M.bird() : kind === 1 ? M.rabbit() : M.squirrel();
    const base = Scene3D.cellPos(x, y), goal = base.clone().add(V(0.1, 0.14, 0.05)), st = base.clone().add(V(-1.2, 0.14, 0.7));
    an.position.copy(st); Scene3D.scene.add(an);
    const isBird = kind === 0; if (isBird) st.y = 1.6;
    await tween(1100, (e) => {
      an.position.lerpVectors(st, goal, e); if (isBird) an.position.y = 1.6 * (1 - e) + 0.14 * e + Math.sin(e * 20) * 0.05; else an.position.y = 0.14 + Math.abs(Math.sin(e * 14)) * 0.12;
      an.lookAt(goal.x, an.position.y, goal.z);
      if (an.userData.wings) { const w = Math.sin(e * 60) * 0.8; an.userData.wings[0].rotation.z = w; an.userData.wings[1].rotation.z = -w; }
    }, "linear");
    await wait(900);
    await tween(400, (e) => { an.scale.setScalar(1 - e); });
    Scene3D.scene.remove(an);
  }

  // 放米寶：提示光圈後落地彈跳
  async function placeMeeple(x, y, pi) {
    if (!ok()) return;
    Scene3D.setRing(null);
    const m = M.meeple(pi), slot = Scene3D.meepleSlot(x, y);
    m.position.copy(slot).add(V(0, 3, 0)); Scene3D.tileGroup.add(m); Scene3D.meeples.push({ mesh: m, x, y, player: pi });
    Cam.focus(slot, 5.5, 600);
    await tween(500, (e) => { m.position.y = slot.y + 3 * (1 - e); }, "linear");
    await tween(420, (e) => { m.position.y = slot.y + 0.6 * (1 - E.bounce(e)); m.scale.set(0.85 * (1 + 0.15 * (1 - e)), 0.85 * (1 - 0.15 * (1 - e)), 0.85 * (1 + 0.15 * (1 - e))); }, "linear");
    m.position.copy(slot); m.scale.setScalar(0.85); Sfx.play("meeple"); FX.sparkle(slot.clone().add(V(0, 0.3, 0)));
    await wait(250);
  }

  // 無法放置：提示詞 + 哭聲 + 板塊淡出
  async function unplaceable() {
    Sfx.play("cry");
    const fade = Scene3D.Hand.fadeOut();
    await Promise.all([banner("卡牌無法放置", 1500), fade]);
  }

  // 米寶用盡：米寶拖著行李箱離場
  async function meepleOut(pi, at) {
    banner("米寶沒了", 1600); Sfx.play("bag");
    if (!ok()) return;
    const base = at ? Scene3D.cellPos(at[0], at[1]).add(V(0.5, 0.14, 0.5)) : V(0, 0.14, 0);
    const m = M.meeple(pi), s = M.suitcase(); m.rotation.y = Math.PI / 2; s.rotation.y = Math.PI / 2;
    Scene3D.scene.add(m, s);
    await tween(2600, (e) => {
      const x = base.x + e * 7; m.position.set(x, base.y + Math.abs(Math.sin(e * 22)) * 0.05, base.z); m.rotation.z = Math.sin(e * 22) * 0.12;
      s.position.set(x - 0.42, base.y, base.z); s.rotation.z = Math.sin(e * 22 + 1) * 0.05;
    }, "linear");
    Scene3D.scene.remove(m, s);
  }

  // 終局：逐棟插旗、煙火、王冠
  async function scoring(result) {
    const P = result.players;
    for (const b of result.buildings) {
      const txt = b.tiles === 0 ? `${b.building}：未出現` : `${b.building}：${P[0].name} ${b.meeples[0]} 隻 / ${P[1].name} ${b.meeples[1]} 隻 → ` + (b.owner === null ? "無人得分" : `${b.owner_name} +${b.points}`);
      ticker(txt);
      if (b.tiles === 0 || !ok()) { await wait(500); continue; }
      let c = b.coords[0];
      if (b.owner !== null) { const f = Scene3D.meeples.find((m) => m.player === b.owner && b.coords.some((q) => q[0] === m.x && q[1] === m.y)); if (f) c = [f.x, f.y]; }
      const p = Scene3D.cellPos(c[0], c[1]);
      const focusing = Cam.focus(p, 6.5, 1500);
      await wait(750);
      if (b.owner !== null) await plantFlag(p, b.owner);
      await focusing;
      await wait(350);
    }
  }
  async function plantFlag(p, owner) {
    const f = M.flag(owner); f.position.copy(p).add(V(0, 0.95, 0)); f.scale.y = 0.01; Scene3D.scene.add(f); Scene3D.flags.push(f);
    Sfx.play("flag"); FX.sparkle(p.clone().add(V(0, 1.4, 0)));
    await tween(700, (e) => { f.scale.y = Math.max(0.01, e); f.userData.cloth.position.y = 0.68 * e; }, "back");
  }
  async function celebrate(result) {
    if (result.tie) { Sfx.play("tie"); await banner("平手！", 2200); return; }
    Sfx.play("fanfare"); banner(`${result.winner_name} 獲勝！`, 2400);
    if (!ok()) return;
    const w = Scene3D.meeples.find((m) => m.player === result.winner);
    if (w) {
      const cr = M.crown(), top = w.mesh.position.clone().add(V(0, 0.43, 0)); cr.position.copy(top).add(V(0, 3, 0)); Scene3D.scene.add(cr);
      Cam.focus(w.mesh.position.clone(), 4.5, 3200);
      await tween(800, (e) => { cr.position.y = top.y + 3 * (1 - E.bounce(e)); }, "linear");
      Sfx.play("sparkle"); FX.sparkle(top);
      tween(1600, (e) => { w.mesh.position.y = 0.14 + Math.abs(Math.sin(e * Math.PI * 4)) * 0.18; cr.position.y = w.mesh.position.y + 0.43; }, "linear");
    }
    const b = Scene3D.bounds(), cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    for (let i = 0; i < 9; i++) { Sfx.play("boom"); FX.firework(V(cx + (Math.random() - 0.5) * 8, 3.5 + Math.random() * 3, cz + (Math.random() - 0.5) * 6)); if (i % 3 === 0) FX.confetti(V(cx, 6, cz)); await wait(380); }
  }
  return { E, tween, wait, update, banner, ticker, flyDeck, placeTile, landShow, placeMeeple, unplaceable, meepleOut, scoring, celebrate, set enabled(v) { enabled = v; } };
})();
