/* Web Audio 程序化合成音效（不載入外部音檔）。 */
const Sfx = (() => {
  let ctx = null, muted = false;
  function ac() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function tone(freq, dur, { type = "sine", vol = 0.15, at = 0, slide = 0, vib = 0 } = {}) {
    const c = ac(); if (!c || muted) return;
    const t0 = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 7; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur); }
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, { vol = 0.12, at = 0, freq = 1200 } = {}) {
    const c = ac(); if (!c || muted) return;
    const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = "lowpass"; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(c.currentTime + at);
  }
  const P = {
    draw() { tone(520, .12, { type: "triangle", slide: 400 }); noise(.12, { vol: .06, freq: 3000 }); },
    rotate() { tone(660, .07, { type: "square", vol: .06 }); },
    land() { noise(.15, { vol: .2, freq: 500 }); tone(120, .15, { type: "sine", vol: .25, slide: -60 }); },
    pop() { tone(880, .1, { type: "sine", slide: 500 }); tone(1320, .1, { at: .08, vol: .1 }); },
    meeple() { tone(400, .12, { type: "sine", slide: 300 }); tone(700, .12, { at: .1, slide: -200 }); },
    cry() { // 哭聲：下行顫音
      [0, .45, .9].forEach((a, i) => tone(520 - i * 70, .42, { type: "sawtooth", vol: .08, at: a, slide: -220, vib: 25 }));
    },
    bag() { tone(300, .2, { type: "triangle", slide: -120 }); tone(250, .2, { at: .22, type: "triangle", slide: -100 }); },
    flag() { [523, 659, 784].forEach((f, i) => tone(f, .14, { at: i * .08, type: "triangle" })); },
    boom() { noise(.5, { vol: .25, freq: 300 }); tone(90, .4, { vol: .2, slide: -40 }); },
    sparkle() { for (let i = 0; i < 4; i++) tone(1200 + Math.random() * 1500, .08, { at: i * .05, vol: .05 }); },
    fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .22, { at: i * .16, type: "triangle", vol: .13 })); },
    tie() { [440, 440, 392].forEach((f, i) => tone(f, .25, { at: i * .22, type: "triangle" })); },
    error() { tone(200, .15, { type: "square", vol: .07 }); },
  };
  return {
    play(name) { try { P[name] && P[name](); } catch (e) { console.warn("音效失敗", e); } },
    unlock() { ac(); },
    toggle() { muted = !muted; return muted; },
    get muted() { return muted; },
  };
})();
