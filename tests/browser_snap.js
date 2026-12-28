let chromium = require('@sparticuz/chromium'); chromium = chromium.default || chromium; const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'], executablePath: await chromium.executablePath(), headless: 'shell', defaultViewport: { width: 1100, height: 700 } });
  const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:5002/'); await p.type('#name1', '小明'); await p.type('#name2', '小華'); await p.click('#btn-start'); await sleep(2500);
  const idle = async () => { for (let i = 0; i < 80; i++) { if (!(await p.evaluate(() => document.getElementById('btn-draw').disabled))) return; await sleep(250); } };
  for (let t = 0; t < 7; t++) {
    await idle(); let st = await p.evaluate(() => fetch('/api/state').then(r => r.json()));
    if (st.phase === 'over') break;
    await p.click('#btn-draw'); await sleep(300); await idle();
    st = await p.evaluate(() => fetch('/api/state').then(r => r.json()));
    if (st.stuck) { await p.click('#btn-discard'); continue; }
    for (const a of [0, 90, 180, 270]) { await p.click(`.rot[data-angle="${a}"]`); await sleep(500); await idle(); st = await p.evaluate(() => fetch('/api/state').then(r => r.json())); if (st.phase === 'place') break; }
    if (st.phase !== 'place') { await p.click('#btn-discard'); continue; }
    if (t === 6) { await p.screenshot({ path: 'hand.png' }); }
    await (await p.$('#coord-list .coord')).click(); await sleep(300); await idle();
    st = await p.evaluate(() => fetch('/api/state').then(r => r.json()));
    if (st.phase === 'meeple') { await p.click('#btn-meeple-yes'); await sleep(300); await idle(); }
  }
  await sleep(3500); await p.screenshot({ path: 'board.png' }); console.log('errors:', errs); await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
