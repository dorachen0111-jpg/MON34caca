/* 運鏡：自動框住棋盤、關鍵演出平滑聚焦後回到玩家視角、重設視角。 */
const Cam = (() => {
  let camera, ctl, busy = false;
  const DEF_DIR = () => new THREE.Vector3(0, 0.8, 0.62).normalize();
  function init(c, controls) { camera = c; ctl = controls; }
  function dirNow() { const d = camera.position.clone().sub(ctl.target); return d.lengthSq() < 1e-6 ? DEF_DIR() : d.normalize(); }
  async function go(pos, target, ms) {
    const p0 = camera.position.clone(), t0 = ctl.target.clone(); ctl.enabled = false;
    await Anim.tween(ms, (e) => { camera.position.lerpVectors(p0, pos, e); ctl.target.lerpVectors(t0, target, e); camera.lookAt(ctl.target); }, "inOut");
    ctl.enabled = true; ctl.update();
  }
  function fitPose(b, dir) {
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const ext = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 3;
    const dist = Math.max(9, ext * 0.95 + 4), target = new THREE.Vector3(cx, 0, cz);
    return { target, pos: target.clone().add(dir.multiplyScalar(dist)) };
  }
  async function fit(bounds, ms = 800) {
    if (!camera || busy) return; busy = true;
    try { const p = fitPose(bounds, dirNow()); await go(p.pos, p.target, ms); } finally { busy = false; }
  }
  async function reset(bounds) {
    if (!camera || busy) return; busy = true;
    try { const p = fitPose(bounds, DEF_DIR()); await go(p.pos, p.target, 700); } finally { busy = false; }
  }
  async function focus(point, dist = 7, hold = 900) {
    if (!camera || busy) return; busy = true;
    const savedPos = camera.position.clone(), savedTarget = ctl.target.clone();
    try {
      const d = dirNow(); await go(point.clone().add(d.multiplyScalar(dist)), point.clone(), 650);
      await Anim.wait(hold); await go(savedPos, savedTarget, 650);
    } finally { busy = false; }
  }
  return { init, fit, reset, focus };
})();
