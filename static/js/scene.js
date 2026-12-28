/* Three.js 場景：校園環境、燈光、棋盤同步、可放高亮、手牌 3D 預覽。 */
const Scene3D = (() => {
  const T = THREE;
  const S = { ok: false, tiles: new Map(), meeples: [], flags: [], clouds: [] };
  let renderer, scene, camera, controls, clock, ghostGroup, gridLines, ring;
  const V = (x, y, z) => new T.Vector3(x, y, z);

  S.cellPos = (x, y) => V(x, 0, y);
  S.meepleSlot = (x, y) => V(x - 0.32, 0.14, y + 0.32);
  S.bounds = () => {
    let b = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
    for (const k of S.tiles.keys()) { const [x, y] = k.split(",").map(Number); b = { minX: Math.min(b.minX, x), maxX: Math.max(b.maxX, x), minZ: Math.min(b.minZ, y), maxZ: Math.max(b.maxZ, y) }; }
    return b;
  };

  function skyTexture() {
    return M.canvasTex(8, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#5ec0ff"); gr.addColorStop(0.6, "#bfe9ff"); gr.addColorStop(1, "#fff3d6"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  }
  function buildEnvironment() {
    scene.background = skyTexture(); scene.fog = new T.Fog(0xcdeeff, 70, 170);
    scene.add(new T.HemisphereLight(0xeaf6ff, 0xb6d99a, 0.65));
    const sun = new T.DirectionalLight(0xfff0d0, 0.6); sun.position.set(9, 16, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 60;
    sun.shadow.bias = -0.0004; sun.shadow.radius = 5; scene.add(sun);
    const fill = new T.DirectionalLight(0xbfe0ff, 0.4); fill.position.set(-8, 6, -6); scene.add(fill);

    const ground = new T.Mesh(new T.CircleGeometry(140, 48), new T.MeshLambertMaterial({ color: 0x8fd16a }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);
    const pad = new T.Mesh(new T.PlaneGeometry(27, 27), new T.MeshLambertMaterial({ color: 0xa5de7c }));
    pad.rotation.x = -Math.PI / 2; pad.position.y = -0.005; pad.receiveShadow = true; scene.add(pad);
    const path = new T.Mesh(new T.RingGeometry(14.2, 15.8, 64), new T.MeshLambertMaterial({ color: 0xf0dfb5 }));
    path.rotation.x = -Math.PI / 2; path.position.y = 0.0; scene.add(path);
    for (let i = 0; i < 2; i++) { // 十字步道
      const w = new T.Mesh(new T.PlaneGeometry(i ? 120 : 2.2, i ? 2.2 : 120), new T.MeshLambertMaterial({ color: 0xf0dfb5 }));
      w.rotation.x = -Math.PI / 2; w.position.y = -0.01; scene.add(w);
    }
    // 圍牆
    const fm = M.mat(0xfff4dc), pm = M.mat(0xe0a96d);
    for (let s = 0; s < 4; s++) {
      const side = new T.Group();
      for (let i = -10; i <= 10; i++) { const p = M.box(0.18, 0.9, 0.18, pm, i * 1.5, 0.45, 0); side.add(p); }
      side.add(M.box(31.5, 0.12, 0.08, fm, 0, 0.7, 0)); side.add(M.box(31.5, 0.12, 0.08, fm, 0, 0.35, 0));
      side.rotation.y = s * Math.PI / 2; side.position.set(Math.sin(s * Math.PI / 2) * 16, 0, Math.cos(s * Math.PI / 2) * 16); scene.add(side);
    }
    // 樹木與花叢
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2, r = 18 + rnd() * 26, t = M.tree(2.2 + rnd() * 1.8, rnd() < 0.2);
      t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); scene.add(t);
    }
    for (let i = 0; i < 60; i++) { const a = rnd() * 6.28, r = 17 + rnd() * 6, f = M.flower([0xff6b9a, 0xffd35c, 0xffffff, 0xb28dff][i % 4]); f.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); f.scale.setScalar(2); scene.add(f); }
    // 遠景校園建築
    ["紅樓", "誠正大樓", "中山館", "文薈樓", "麗文書局"].forEach((n, i) => {
      const a = i / 5 * Math.PI * 2 + 0.5, b = M.farBuilding(n, 4.5); b.position.set(Math.cos(a) * 52, 0, Math.sin(a) * 52); b.rotation.y = -a + Math.PI / 2; scene.add(b);
    });
    // 雲
    for (let i = 0; i < 9; i++) { const c = M.cloud(); c.position.set((i - 4) * 16 + 3, 16 + (i % 3) * 3, -30 - (i % 4) * 12); c.scale.setScalar(1.4 + (i % 3) * 0.4); scene.add(c); S.clouds.push(c); }
  }

  // ---------- 手牌 3D 預覽 ----------
  const Hand = { cum: 0 };
  let hR, hS, hC, holder, hCur = null;
  Hand.init = (canvas) => {
    hR = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); hR.setPixelRatio(Math.min(2, devicePixelRatio));
    hR.setSize(canvas.width, canvas.height, false);
    hS = new T.Scene(); hC = new T.PerspectiveCamera(36, canvas.width / canvas.height, 0.1, 20); hC.position.set(0, 2.1, 1.7); hC.lookAt(0, 0, 0);
    hS.add(new T.HemisphereLight(0xffffff, 0xcfe8b0, 1.1)); const d = new T.DirectionalLight(0xfff0d0, 1); d.position.set(2, 4, 2); hS.add(d);
    holder = new T.Group(); hS.add(holder);
  };
  Hand.clear = () => { if (!holder) return; if (hCur) { holder.remove(hCur); hCur = null; } holder.visible = true; };
  Hand.show = async (tile) => {
    if (!hR) return; Hand.clear(); hCur = M.tile(tile); holder.add(hCur); Hand.cum = 0; holder.rotation.y = 0; holder.scale.setScalar(0.01);
    await Anim.tween(650, (e) => { holder.scale.setScalar(Math.max(0.01, e)); holder.rotation.y = -(1 - e) * Math.PI * 2; }, "back");
    holder.rotation.y = 0;
  };
  Hand.rotateTo = async (angle) => {
    if (!hCur) return; const delta = (((angle - (Hand.cum % 360)) % 360) + 360) % 360; if (!delta) return;
    const c0 = Hand.cum; await Anim.tween(250 + delta * 2, (e) => { holder.rotation.y = -(c0 + delta * e) * Math.PI / 180; }, "inOut"); Hand.cum = c0 + delta;
  };
  Hand.fadeOut = async () => {
    if (!hCur) return; await Anim.tween(900, (e) => { holder.scale.setScalar(Math.max(0.01, 1 - e)); holder.position.y = -e * 0.4; holder.rotation.z = e * 0.5; }, "linear");
    Hand.clear(); holder.position.y = 0; holder.rotation.z = 0; holder.scale.setScalar(1);
  };
  S.Hand = Hand;

  // ---------- 初始化 ----------
  S.init = (container, handCanvas) => {
    try {
      if (!window.THREE) throw new Error("Three.js 未載入");
      renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(container.clientWidth, container.clientHeight); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      
      container.appendChild(renderer.domElement);
      scene = new T.Scene(); camera = new T.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 400);
      camera.position.set(0, 14, 11); controls = new T.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = 1.3; controls.minPolarAngle = 0.15;
      controls.minDistance = 4; controls.maxDistance = 70; controls.screenSpacePanning = false;
      controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.DOLLY, RIGHT: T.MOUSE.PAN };
      S.scene = scene; S.camera = camera; S.controls = controls; S.renderer = renderer;
      S.tileGroup = new T.Group(); scene.add(S.tileGroup); ghostGroup = new T.Group(); scene.add(ghostGroup);
      buildEnvironment(); FX.init(scene); Cam.init(camera, controls); if (handCanvas) Hand.init(handCanvas);
      clock = new T.Clock(); S.ok = true; Anim.enabled = true;
      addEventListener("resize", () => { const w = container.clientWidth, h = container.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); });
      loop();
    } catch (e) { console.error("3D 初始化失敗：", e); S.ok = false; Anim.enabled = false; }
    return S.ok;
  };

  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, clock.getDelta()), t = clock.elapsedTime, now = performance.now();
    Anim.update(dt); FX.update(dt);
    for (const s of M.swayers) { const boosted = s.obj.parent && s.obj.parent.userData.boostUntil > now; s.obj.rotation.z = Math.sin(t * 1.6 + s.ph) * s.amp * (boosted ? 6 : 1); }
    for (const c of S.clouds) { c.position.x += dt * 0.4; if (c.position.x > 90) c.position.x = -90; }
    for (const f of S.flags) { const p = f.userData.cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 5 + p.getX(i) * 12) * 0.03 * (p.getX(i) + 0.17) / 0.34); p.needsUpdate = true; }
    const pulse = 0.35 + 0.2 * Math.sin(t * 4); ghostGroup.children.forEach((g) => { g.material.opacity = pulse; g.position.y = 0.05 + 0.02 * Math.sin(t * 4); });
    if (ring) { ring.scale.setScalar(1 + 0.08 * Math.sin(t * 5)); ring.rotation.z = t; }
    controls.update(); renderer.render(scene, camera);
    if (hR) { if (holder && hCur) holder.position.y = Math.sin(t * 2) * 0.03 * (holder.scale.x > 0.99 ? 1 : 0); hR.render(hS, hC); }
  }

  // ---------- 棋盤同步 ----------
  S.syncBoard = (list) => {
    if (!S.ok) return;
    for (const it of list) {
      const k = it.x + "," + it.y;
      if (!S.tiles.has(k)) { const g = M.tile(it.tile); g.position.copy(S.cellPos(it.x, it.y)); S.tileGroup.add(g); S.tiles.set(k, g); }
      for (const m of it.tile.meeples) {
        const pi = m.symbol === "①" ? 0 : 1;
        if (!S.meeples.some((q) => q.x === it.x && q.y === it.y)) { const mm = M.meeple(pi); mm.position.copy(S.meepleSlot(it.x, it.y)); S.tileGroup.add(mm); S.meeples.push({ mesh: mm, x: it.x, y: it.y, player: pi }); }
      }
    }
    // 半透明格線：標示可延伸的空位
    if (gridLines) { scene.remove(gridLines); gridLines.geometry.dispose(); }
    const have = new Set(list.map((i) => i.x + "," + i.y)), empt = new Set(), pts = [];
    for (const it of list) for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const k = (it.x + dx) + "," + (it.y + dy); if (!have.has(k)) empt.add(k); }
    for (const k of empt) { const [x, y] = k.split(",").map(Number), h = 0.47, yy = 0.03; pts.push(x - h, yy, y - h, x + h, yy, y - h, x + h, yy, y - h, x + h, yy, y + h, x + h, yy, y + h, x - h, yy, y + h, x - h, yy, y + h, x - h, yy, y - h); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    gridLines = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); scene.add(gridLines);
  };
  S.setGhosts = (cells) => {
    if (!S.ok) return;
    while (ghostGroup.children.length) { const c = ghostGroup.children.pop(); c.geometry.dispose(); c.material.dispose(); }
    for (const c of cells) {
      const m = new T.Mesh(new T.PlaneGeometry(0.9, 0.9), new T.MeshBasicMaterial({ color: 0x5dff8f, transparent: true, opacity: 0.45, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(c.x, 0.05, c.y); m.userData.cell = { x: c.x, y: c.y }; ghostGroup.add(m);
    }
  };
  S.setRing = (cell) => {
    if (!S.ok) return;
    if (ring) { scene.remove(ring); ring = null; }
    if (!cell) return;
    ring = new T.Mesh(new T.TorusGeometry(0.44, 0.03, 8, 40), new T.MeshBasicMaterial({ color: 0xffd35c }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(cell.x, 0.2, cell.y); scene.add(ring);
  };
  // 點擊拾取：可放高亮格 或 最後放置的板塊
  S.pick = (ev, lastCell) => {
    if (!S.ok) return null;
    const r = renderer.domElement.getBoundingClientRect(), ndc = new T.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    const rc = new T.Raycaster(); rc.setFromCamera(ndc, camera);
    const hit = rc.intersectObjects(ghostGroup.children)[0]; if (hit) return { kind: "ghost", cell: hit.object.userData.cell };
    if (lastCell) { const g = S.tiles.get(lastCell[0] + "," + lastCell[1]); if (g && rc.intersectObject(g, true).length) return { kind: "tile" }; }
    return null;
  };
  return S;
})();
