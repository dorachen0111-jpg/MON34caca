const puppeteer = require('puppeteer-core'); let chromium = require('@sparticuz/chromium'); chromium = chromium.default || chromium;
(async () => {
  const browser = await puppeteer.launch({ args: [...chromium.args.filter(a=>a!=='--single-process'), '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist','--disable-dev-shm-usage','--single-process=false'], executablePath: await chromium.executablePath(), headless: 'shell', defaultViewport: { width: 800, height: 520 } });
  browser.on('disconnected',()=>console.log('BROWSER DISCONNECTED')); const page = await browser.newPage(); page.on('close',()=>console.log('PAGE CLOSED')); const errs = []; global.__errs = errs;
  page.on('console', m => { if (['error','warning'].includes(m.type())) errs.push(m.type()+': '+m.text()); });
  page.on('close', () => errs.push('PAGE CLOSED')); page.on('error', e => errs.push('CRASH: '+e.message)); page.on('framenavigated', f => errs.push('NAV: '+f.url())); page.on('requestfailed', r => errs.push('REQFAIL: '+r.url())); page.on('pageerror', e => errs.push('PAGEERROR: '+e.message));
  await page.goto('http://localhost:'+(process.env.PORT||5000)+'/', { waitUntil: 'load' });
  await page.type('#name1', '小明'); await page.type('#name2', '小華'); await page.click('#btn-start');
  await new Promise(r => setTimeout(r, 2500));
  const ok3d = await page.evaluate(() => Scene3D.ok); console.log('3D ok:', ok3d); await page.screenshot({ path: '/home/claude/t/start.png' });
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const waitIdle = async () => { for (let i = 0; i < 120; i++) { const d = await page.evaluate(() => document.getElementById('btn-draw').disabled || document.querySelector('#hud').hidden); if (!d) return; await sleep(250);} };
  let turns = 0, phaseLog = [];
  const T0=Date.now(); for (let step = 0; step < 400 && Date.now()-T0 < (+process.env.CAP||100000); step++) { process.stdout.write('.');
    await waitIdle();
    const st = await page.evaluate(() => fetch('/api/state').then(r => r.json()));
    if (st.phase === 'over') break;
    if (st.phase === 'draw') { await page.click('#btn-draw'); turns++; }
    else if (st.phase === 'rotate') {
      if (st.stuck) await page.click('#btn-discard');
      else { let done = false; for (const a of [0,90,180,270]) { await waitIdle(); await page.click(`.rot[data-angle="${a}"]`); await sleep(700); await waitIdle(); const s2 = await page.evaluate(() => fetch('/api/state').then(r => r.json())); if (s2.phase === 'place') { done = true; break; } } if (!done) await page.click('#btn-discard'); }
    } else if (st.phase === 'place') { const b = await page.$('#coord-list .coord'); await b.click(); }
    else if (st.phase === 'meeple') { await page.click(Math.random() < .8 ? '#btn-meeple-yes' : '#btn-meeple-no'); }
    await sleep(400);
  }
  await sleep(1500); await waitIdle();
  for (let i = 0; i < 80; i++) { const shown = await page.evaluate(() => !document.getElementById('result-screen').hidden); if (shown) break; await sleep(1000); }
  const shown = await page.evaluate(() => !document.getElementById('result-screen').hidden);
  console.log('draws:', turns, 'result screen shown:', shown);
  await page.screenshot({ path: '/home/claude/t/final.png' });
  console.log('errors/warnings:', errs.length); errs.slice(0, 15).forEach(e => console.log(' ', e));
  await browser.close();
})().catch(e => { console.error('SMOKE FAIL', e.message); console.error(global.__errs); process.exit(1); });
