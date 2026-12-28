/* 粒子：灰塵、閃光、煙火、彩帶。以 THREE.Points 實作，生命結束自動釋放。 */
const FX = (() => {
  const list = []; let scene = null;
  function init(s) { scene = s; }
  function burst(pos, o = {}) {
    if (!scene) return;
    const n = o.count || 24, palette = o.colors || [o.color || 0xffffff];
    const p = new Float32Array(n * 3), col = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) {
      p[i * 3] = pos.x; p[i * 3 + 1] = pos.y; p[i * 3 + 2] = pos.z;
      const c = new THREE.Color(palette[i % palette.length]); col.set([c.r, c.g, c.b], i * 3);
      const a = Math.random() * Math.PI * 2, sp = (o.speed || 1) * (0.4 + Math.random() * 0.8);
      const up = o.sphere ? (Math.random() * 2 - 1) : Math.random() * (o.up === undefined ? 0.6 : o.up);
      const h = o.sphere ? Math.sqrt(1 - up * up) : 1;
      v.push(new THREE.Vector3(Math.cos(a) * sp * h, (o.sphere ? up : up) * sp * (o.sphere ? 1 : 1.5), Math.sin(a) * sp * h));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: o.size || 0.07, vertexColors: true, transparent: true, depthWrite: false, opacity: 1 });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
    list.push({ pts, g, m, v, age: 0, life: o.life || 1, grav: o.gravity === undefined ? 2.5 : o.gravity });
  }
  function dust(pos) { burst(pos, { count: 16, color: 0xe9dcb8, speed: 0.8, size: 0.09, life: 0.7, gravity: 0.5, up: 0.3 }); }
  function sparkle(pos) { burst(pos, { count: 18, colors: [0xfff1a8, 0xffffff, 0xffd35c], speed: 0.9, size: 0.08, life: 0.9, gravity: -0.3, sphere: true }); }
  function firework(pos) {
    const pal = [[0xff5a7a, 0xffd35c], [0x6ee7ff, 0xffffff], [0xb28dff, 0xff9ad5], [0x9bff7a, 0xfff176]][Math.floor(Math.random() * 4)];
    burst(pos, { count: 70, colors: pal, speed: 3, size: 0.14, life: 1.5, gravity: 2.2, sphere: true });
  }
  function confetti(pos) { burst(pos, { count: 40, colors: [0xff5a7a, 0xffd35c, 0x6ee7ff, 0x9bff7a], speed: 2, size: 0.1, life: 2, gravity: 2, up: 1 }); }
  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i]; f.age += dt;
      const a = f.g.attributes.position;
      for (let k = 0; k < f.v.length; k++) {
        f.v[k].y -= f.grav * dt;
        a.array[k * 3] += f.v[k].x * dt; a.array[k * 3 + 1] += f.v[k].y * dt; a.array[k * 3 + 2] += f.v[k].z * dt;
      }
      a.needsUpdate = true; f.m.opacity = Math.max(0, 1 - f.age / f.life);
      if (f.age >= f.life) { scene.remove(f.pts); f.g.dispose(); f.m.dispose(); list.splice(i, 1); }
    }
  }
  return { init, burst, dust, sparkle, firework, confetti, update };
})();
