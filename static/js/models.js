/* 程序化建模：板塊、五棟建築、米寶、旗子、王冠、行李箱、動植物。全部由程式碼生成。 */
const M = (() => {
  const T = THREE, PCOL = [0xff7043, 0x26a69a];
  const FONT = '"Microsoft JhengHei","Noto Sans TC","PingFang TC",sans-serif';
  const swayers = [];
  const STYLE = {
    "紅樓": { wall: 0xc9553d, roof: 0x7e3326, trim: 0xf2e6d0, tint: "#f3cfc4" },
    "誠正大樓": { wall: 0xf5ecd6, roof: 0xd9d2bd, trim: 0xbfe3f2, tint: "#f7f0dc" },
    "中山館": { wall: 0xe8ddc6, roof: 0x9e8f7a, trim: 0xffffff, tint: "#efe6d2" },
    "文薈樓": { wall: 0x8fa4e8, roof: 0x3f4e9c, trim: 0xe8eeff, tint: "#d5defa" },
    "麗文書局": { wall: 0xffd263, roof: 0xf08a3c, trim: 0xffffff, tint: "#ffefb8" },
  };
  const mat = (color, o = {}) => new T.MeshPhysicalMaterial(Object.assign(
    { color, roughness: 0.5, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.35 }, o));
  const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = sh(new T.Mesh(new T.BoxGeometry(w, h, d), m)); o.position.set(x, y, z); return o; };
  const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, s = 16) => { const o = sh(new T.Mesh(new T.CylinderGeometry(rt, rb, h, s), m)); o.position.set(x, y, z); return o; };
  const sph = (r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const o = sh(new T.Mesh(new T.SphereGeometry(r, 20, 14), m)); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o; };
  const cone = (r, h, m, x = 0, y = 0, z = 0, s = 16) => { const o = sh(new T.Mesh(new T.ConeGeometry(r, h, s), m)); o.position.set(x, y, z); return o; };

  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  function cutLabel(code) { if (code === "土地") return null; return code.endsWith("切1") ? "A" : "B"; }

  // ---------- 板塊頂面貼圖（名稱、編號、切口標示） ----------
  function tileTexture(tile) {
    return canvasTex(256, 256, (g, w, h) => {
      const st = STYLE[tile.name];
      g.fillStyle = tile.type === "land" ? "#b7e48a" : st.tint; g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
      if (tile.type === "land") { g.strokeStyle = "rgba(70,140,60,.45)"; g.lineWidth = 4; for (let i = 0; i < 26; i++) { const x = (i * 97) % 240 + 8, y = (i * 61) % 240 + 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y - 12); g.moveTo(x, y); g.lineTo(x + 4, y - 11); g.stroke(); } }
      g.fillStyle = "#3b3a52"; g.font = `bold 30px ${FONT}`; g.textAlign = "center";
      g.fillText(tile.type === "land" ? `土地 ${tile.number}` : `${tile.name} #${tile.number}`, w / 2, h - 16);
      const pos = { top: [w / 2, 34], bottom: [w / 2, h - 52], left: [24, h / 2 + 8], right: [w - 24, h / 2 + 8] };
      for (const s of ["top", "right", "bottom", "left"]) {
        const l = cutLabel(tile.edges[s]); if (!l) continue;
        g.fillStyle = l === "A" ? "#ffb300" : "#00acc1"; g.beginPath(); g.arc(pos[s][0], pos[s][1] - 8, 20, 0, 7); g.fill();
        g.fillStyle = "#fff"; g.font = `bold 26px ${FONT}`; g.fillText(l, pos[s][0], pos[s][1]);
      }
    });
  }

  // ---------- 建築 ----------
  function windows(g, W, H, y, glass, arch) {
    for (let r = 0; r < 4; r++) {
      const sub = new T.Group(); sub.rotation.y = r * Math.PI / 2;
      for (const k of [-W * 0.22, W * 0.22]) {
        sub.add(box(W * 0.16, H * 0.28, 0.02, glass, k, y, W / 2 + 0.01));
        if (arch) { const a = cyl(W * 0.08, W * 0.08, 0.02, glass, k, y + H * 0.14, W / 2 + 0.01, 14); a.rotation.x = Math.PI / 2; sub.add(a); }
      }
      g.add(sub);
    }
  }
  function addCore(g, name, num, full) {
    const s = STYLE[name], wall = mat(s.wall), roof = mat(s.roof), trim = mat(s.trim);
    const glass = mat(0x9fd8ff, { roughness: 0.08, clearcoat: 1, emissive: 0x2a5a7a, emissiveIntensity: 0.25 });
    const Y0 = 0.14, W = name === "中山館" ? 0.62 : 0.54, H = name === "麗文書局" ? 0.42 : (full ? 0.62 : 0.5);
    g.add(box(W, H, W, wall, 0, Y0 + H / 2, 0));
    if (name === "紅樓") {
      const r = cone(W * 0.85, 0.3, roof, 0, Y0 + H + 0.15, 0, 4); r.rotation.y = Math.PI / 4; g.add(r);
      windows(g, W, H, Y0 + H * 0.55, glass, true);
      g.add(box(W + 0.04, 0.04, W + 0.04, trim, 0, Y0 + H * 0.12, 0));
    } else if (name === "誠正大樓") {
      g.add(box(W + 0.05, 0.05, W + 0.05, trim, 0, Y0 + H + 0.025, 0));
      for (const yy of [0.3, 0.62]) for (let r = 0; r < 4; r++) { const sub = new T.Group(); sub.rotation.y = r * Math.PI / 2; sub.add(box(W * 0.8, H * 0.14, 0.02, glass, 0, Y0 + H * yy, W / 2 + 0.01)); g.add(sub); }
      if (full) g.add(box(0.2, 0.14, 0.2, trim, 0.1, Y0 + H + 0.12, 0.05));
    } else if (name === "中山館") {
      for (const x of [-0.22, -0.075, 0.075, 0.22]) g.add(cyl(0.035, 0.035, H * 0.85, trim, x, Y0 + H * 0.425, W / 2 + 0.1));
      g.add(box(W * 0.8, 0.05, 0.2, trim, 0, Y0 + H * 0.87, W / 2 + 0.1));
      const ped = cyl(0.3, 0.3, 0.2, roof, 0, Y0 + H * 0.87 + 0.13, W / 2 + 0.1, 3); ped.rotation.set(Math.PI / 2, 0, Math.PI / 2 * 0 + 0); ped.rotation.y = 0; ped.scale.set(1, 1, 0.5); g.add(ped);
      const dome = sh(new T.Mesh(new T.SphereGeometry(0.22, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), roof)); dome.position.set(0, Y0 + H, 0); g.add(dome);
      windows(g, W, H, Y0 + H * 0.45, glass, false);
    } else if (name === "文薈樓") {
      g.add(box(0.28, full ? 0.42 : 0.26, 0.28, wall, 0, Y0 + H + (full ? 0.21 : 0.13), 0));
      g.add(cone(0.24, full ? 0.34 : 0.24, roof, 0, Y0 + H + (full ? 0.59 : 0.38), 0, 4));
      g.add(box(W + 0.04, 0.04, W + 0.04, trim, 0, Y0 + H * 0.5, 0));
      windows(g, W, H, Y0 + H * 0.75, glass, true);
    } else { // 麗文書局：暖黃招牌店面
      const aw = box(W + 0.08, 0.03, 0.22, mat(0xe8503c), 0, Y0 + H * 0.72, W / 2 + 0.1); aw.rotation.x = 0.45; g.add(aw);
      g.add(box(W + 0.02, 0.05, W + 0.02, roof, 0, Y0 + H + 0.025, 0));
      const sign = new T.Mesh(new T.PlaneGeometry(0.5, 0.14), new T.MeshBasicMaterial({ map: canvasTex(256, 72, (c, w, h) => { c.fillStyle = "#fff6d8"; c.fillRect(0, 0, w, h); c.strokeStyle = "#e8503c"; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = "#7a3b12"; c.font = `bold 40px ${FONT}`; c.textAlign = "center"; c.fillText("麗文書局", w / 2, 50); }) }));
      sign.position.set(0, Y0 + H + 0.14, W / 2 - 0.02); g.add(sign);
      g.add(box(W * 0.8, H * 0.28, 0.02, glass, 0, Y0 + H * 0.35, W / 2 + 0.01));
    }
  }
  function buildingGroup(tile) {
    const g = new T.Group(), s = STYLE[tile.name], wall = mat(s.wall);
    addCore(g, tile.name, tile.number, tile.number === 1);
    const dirs = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
    for (const side of Object.keys(dirs)) {
      const code = tile.edges[side]; if (code === "土地") continue;
      const [dx, dz] = dirs[side], l = 0.5 - 0.27 + 0.02;
      const wing = box(dx ? l : 0.26, 0.3, dz ? l : 0.26, wall, dx * (0.27 + l / 2 - 0.02), 0.14 + 0.15, dz * (0.27 + l / 2 - 0.02)); g.add(wing);
      const isA = code.endsWith("切1");
      const stud = sph(0.065, mat(isA ? 0xffb300 : 0x00acc1, { clearcoat: 1 }), dx * 0.455, 0.14 + 0.32, dz * 0.455); g.add(stud);
      g.add(box(dx ? 0.03 : 0.3, 0.32, dz ? 0.03 : 0.3, mat(isA ? 0xffb300 : 0x00acc1), dx * 0.49, 0.3, dz * 0.49)); // 接合邊緣色帶
    }
    return g;
  }

  // ---------- 動植物 ----------
  function tree(sc = 1, palm = false) {
    const g = new T.Group(), trunk = mat(0x9a6a3f), leaf = mat(palm ? 0x4caf50 : 0x5fcf6a);
    if (palm) { const t = cyl(0.03, 0.05, 0.5, trunk, 0, 0.25, 0); g.add(t); for (let i = 0; i < 6; i++) { const l = box(0.28, 0.015, 0.07, leaf, 0, 0.52, 0); const p = new T.Group(); p.rotation.y = i * 1.05; l.position.x = 0.14; l.rotation.z = -0.4; p.add(l); p.position.y = 0; g.add(p); } }
    else { g.add(cyl(0.05, 0.07, 0.3, trunk, 0, 0.15, 0)); const a = sph(0.2, leaf, 0, 0.42, 0), b = sph(0.14, leaf, 0.1, 0.55, 0.03), c = sph(0.13, leaf, -0.09, 0.52, -0.04); g.add(a, b, c); }
    g.scale.setScalar(sc); swayers.push({ obj: g, ph: Math.random() * 6, amp: 0.035, kind: "plant" }); return g;
  }
  function bush(sc = 1) { const g = new T.Group(), m = mat(0x4fbf63); g.add(sph(0.13, m, 0, 0.1, 0), sph(0.1, m, 0.12, 0.08, 0.02), sph(0.1, m, -0.1, 0.08, 0.05)); g.scale.setScalar(sc); swayers.push({ obj: g, ph: Math.random() * 6, amp: 0.05, kind: "plant" }); return g; }
  function flower(color) { const g = new T.Group(); g.add(cyl(0.01, 0.01, 0.14, mat(0x4caf50), 0, 0.07, 0)); g.add(sph(0.04, mat(color), 0, 0.16, 0)); g.add(sph(0.018, mat(0xffe066), 0, 0.17, 0.03)); swayers.push({ obj: g, ph: Math.random() * 6, amp: 0.15, kind: "plant" }); return g; }
  function mushroom() { const g = new T.Group(); g.add(cyl(0.03, 0.035, 0.08, mat(0xfff3dd), 0, 0.04, 0)); const c = sph(0.07, mat(0xe8503c), 0, 0.09, 0, 1, 0.6, 1); g.add(c); return g; }
  function rock() { const g = new T.Group(); g.add(sph(0.1, mat(0xb9b4a6, { roughness: 0.8 }), 0, 0.05, 0, 1.2, 0.7, 1)); return g; }
  function rabbit() { const g = new T.Group(), w = mat(0xffffff); g.add(sph(0.07, w, 0, 0.07, 0, 1, 0.9, 1.3), sph(0.05, w, 0, 0.13, 0.07)); g.add(sph(0.018, w, -0.025, 0.21, 0.07, 1, 3.2, 1), sph(0.018, w, 0.025, 0.21, 0.07, 1, 3.2, 1)); g.add(sph(0.025, w, 0, 0.07, -0.09)); g.userData.hop = true; return g; }
  function squirrel() { const g = new T.Group(), b = mat(0xc77b3a); g.add(sph(0.06, b, 0, 0.07, 0, 1, 1, 1.4), sph(0.045, b, 0, 0.13, 0.07)); const tail = sph(0.06, b, 0, 0.14, -0.09, 0.6, 1.5, 0.8); tail.rotation.x = -0.4; g.add(tail); g.add(sph(0.015, mat(0x222222), 0.02, 0.14, 0.11)); g.userData.hop = true; return g; }
  function bird() { const g = new T.Group(), b = mat(0x4aa3ff); g.add(sph(0.05, b, 0, 0.06, 0)); g.add(cone(0.02, 0.05, mat(0xffb300), 0, 0.07, 0.06, 8)).rotation.x = Math.PI / 2; const wl = sph(0.035, mat(0x2f7fd8), -0.05, 0.07, 0, 0.3, 1, 1.4), wr = sph(0.035, mat(0x2f7fd8), 0.05, 0.07, 0, 0.3, 1, 1.4); g.add(wl, wr); g.userData.wings = [wl, wr]; return g; }
  function cloud() { const g = new T.Group(), m = new T.MeshLambertMaterial({ color: 0xffffff }); [[0, 0, 0, 2], [1.6, -0.2, 0.2, 1.5], [-1.6, -0.2, -0.1, 1.5], [0.7, .5, 0, 1.3]].forEach(([x, y, z, r]) => g.add(sph(r, m, x, y, z, 1, .7, 1))); return g; }

  // ---------- 角色與道具 ----------
  function meeple(pi) {
    const g = new T.Group(), c = mat(PCOL[pi], { clearcoat: 0.9 });
    g.add(sph(0.12, c, 0, 0.16, 0, 1, 1.25, 0.9)); g.add(sph(0.085, c, 0, 0.4, 0));
    g.add(sph(0.045, c, -0.13, 0.2, 0, 1, 1.6, 1), sph(0.045, c, 0.13, 0.2, 0, 1, 1.6, 1));
    g.add(sph(0.014, mat(0x222222), -0.03, 0.42, 0.075), sph(0.014, mat(0x222222), 0.03, 0.42, 0.075));
    const sym = new T.Mesh(new T.PlaneGeometry(0.14, 0.14), new T.MeshBasicMaterial({ transparent: true, map: canvasTex(64, 64, (x, w, h) => { x.fillStyle = "#fff"; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); x.fillStyle = "#3b3a52"; x.font = `bold 44px ${FONT}`; x.textAlign = "center"; x.fillText(pi === 0 ? "①" : "②", 32, 46); }) }));
    sym.position.set(0, 0.17, 0.115); g.add(sym);
    g.scale.setScalar(0.85); g.userData.player = pi; return g;
  }
  function flag(pi) {
    const g = new T.Group(); g.add(cyl(0.015, 0.015, 0.8, mat(0xeeeeee), 0, 0.4, 0, 8));
    const cl = sh(new T.Mesh(new T.PlaneGeometry(0.34, 0.22, 6, 1), mat(PCOL[pi], { side: T.DoubleSide })));
    cl.position.set(0.17, 0.68, 0); g.add(cl); g.add(sph(0.03, mat(0xffd35c), 0, 0.82, 0)); g.userData.cloth = cl; return g;
  }
  function crown() {
    const g = new T.Group(), gold = mat(0xffcc33, { metalness: 0.7, roughness: 0.25, clearcoat: 1 });
    g.add(cyl(0.11, 0.1, 0.07, gold, 0, 0.035, 0, 20));
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, c = cone(0.03, 0.12, gold, Math.cos(a) * 0.1, 0.12, Math.sin(a) * 0.1, 8); g.add(c); g.add(sph(0.02, mat(0xff4d6d), Math.cos(a) * 0.1, 0.19, Math.sin(a) * 0.1)); }
    return g;
  }
  function suitcase() {
    const g = new T.Group(), m = mat(0xd9534f);
    g.add(box(0.2, 0.15, 0.08, m, 0, 0.1, 0), box(0.1, 0.012, 0.012, mat(0x555555), 0, 0.185, 0));
    g.add(box(0.015, 0.2, 0.015, mat(0x777777), 0.07, 0.26, 0)); g.add(box(0.1, 0.015, 0.015, mat(0x777777), 0.03, 0.36, 0));
    g.add(cyl(0.02, 0.02, 0.02, mat(0x333333), -0.07, 0.02, 0, 8), cyl(0.02, 0.02, 0.02, mat(0x333333), 0.07, 0.02, 0, 8));
    return g;
  }

  // ---------- 板塊 ----------
  const LAND_DECOR = [
    (g) => { const t = tree(1.1); t.position.set(0.1, 0.14, -0.05); g.add(t); },
    (g) => { const b = bush(1.2); b.position.set(-0.1, 0.14, 0.05); g.add(b); [0xff6b9a, 0xffd35c, 0xffffff].forEach((c, i) => { const f = flower(c); f.position.set(0.12 + i * 0.1 - 0.1, 0.14, 0.2 - i * 0.1); g.add(f); }); },
    (g) => { [[-0.15, 0.1], [0.05, 0.18], [0.2, -0.1]].forEach(([x, z], i) => { const m = mushroom(); m.position.set(x, 0.14, z); m.scale.setScalar(1.3 - i * 0.2); g.add(m); }); },
    (g) => { [[-0.2, -0.1], [0.15, 0.1]].forEach(([x, z]) => { const t = tree(0.9); t.position.set(x, 0.14, z); g.add(t); }); },
    (g) => { [[-0.2, -0.15], [0, 0.1], [0.2, -0.1]].forEach(([x, z]) => { const t = tree(1, true); t.position.set(x, 0.14, z); g.add(t); }); },
    (g) => { const t = tree(1); t.position.set(-0.15, 0.14, -0.1); g.add(t); const b = bush(); b.position.set(0.18, 0.14, 0.15); g.add(b); },
    (g) => { [0xff6b9a, 0xb28dff, 0xffd35c, 0xffffff, 0xff9a5a].forEach((c, i) => { const f = flower(c); f.position.set(-0.25 + i * 0.12, 0.14, ((i * 37) % 5) * 0.08 - 0.15); g.add(f); }); },
    (g) => { const r = rock(); r.position.set(0.1, 0.14, 0.05); g.add(r); const b = bush(0.9); b.position.set(-0.2, 0.14, -0.15); g.add(b); },
    (g) => { const b = bush(1.3); b.position.set(0, 0.14, 0); g.add(b); const f = flower(0xff6b9a); f.position.set(0.2, 0.14, 0.2); g.add(f); },
  ];
  function tile(t) {
    const g = new T.Group();
    g.add(box(0.98, 0.14, 0.98, mat(t.type === "land" ? 0x8fd16a : 0xf1e4c3), 0, 0.07, 0));
    const top = new T.Mesh(new T.PlaneGeometry(0.94, 0.94), new T.MeshStandardMaterial({ map: tileTexture(t), roughness: 0.7 }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.1405; top.receiveShadow = true; g.add(top);
    if (t.type === "land") LAND_DECOR[(t.number - 1) % LAND_DECOR.length](g); else g.add(buildingGroup(t));
    g.userData.tile = t; return g;
  }
  // 遠景建築（無切口）
  function farBuilding(name, scale = 3) {
    const g = new T.Group(); addCore(g, name, 1, true); g.scale.setScalar(scale); return g;
  }
  return { PCOL, STYLE, mat, box, cyl, sph, cone, swayers, tile, tree, bush, flower, cloud, meeple, flag, crown, suitcase, rabbit, squirrel, bird, farBuilding, canvasTex };
})();
