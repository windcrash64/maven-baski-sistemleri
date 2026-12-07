// Live test loop (docs/overnight-2026-12-07/live-test-report.md). Run from a folder that has playwright + axe-core installed:
//   node build.mjs; node scripts/live-test/server.mjs dist 4173
//   PLAYWRIGHT_DIR=<dir with playwright> node scripts/live-test/crawl.mjs http://localhost:4173 crawl.json
//   PLAYWRIGHT_DIR=<dir> node scripts/live-test/flows.mjs http://localhost:4173 L1   (axe-core resolved from the cwd)
//   node scripts/live-test/meta.mjs http://localhost:4173
//   CHROME_PATH=<chromium> scripts/live-test/lh.sh 4173 L1
// Interaction flows, keyboard focus-visible audit, axe, screenshots.
import {createRequire} from 'node:module';
const require = createRequire((process.env.PLAYWRIGHT_DIR || process.cwd()) + '/package.json');
const {chromium} = require('playwright');
import {readFile, writeFile, mkdir} from 'node:fs/promises';
const base = process.argv[2] || 'http://localhost:4173';
const tag = process.argv[3] || 'L1';
const shots = `shots-${tag}`; await mkdir(shots, {recursive: true});
const axeSrc = await readFile(createRequire(process.cwd() + '/package.json').resolve('axe-core/axe.min.js'), 'utf8');
const browser = await chromium.launch();
const log = []; const ok = (name, cond, detail = '') => { log.push({name, pass: !!cond, detail}); console.log(cond ? 'PASS' : 'FAIL', name, detail); };
const ctxFor = w => browser.newContext({viewport: {width: w, height: w === 360 ? 780 : w === 768 ? 1024 : 900}, hasTouch: w === 360, isMobile: w === 360});
const c1440 = await ctxFor(1440), c360 = await ctxFor(360), c768 = await ctxFor(768);
let p = await c1440.newPage();

// nav
await p.goto(base + '/'); await p.click('.head-nav a[href="/karsilastir/"]'); ok('nav: Karşılaştır', p.url().endsWith('/karsilastir/'));
await p.click('.head-nav a[href="/marka/"]'); ok('nav: Marka', p.url().endsWith('/marka/'));
await p.click('.wordmark'); ok('nav: wordmark home', new URL(p.url()).pathname === '/');
await p.click('.head-nav a[href="/#aileler"]'); ok('nav: Makineler anchor', p.url().endsWith('/#aileler') && await p.evaluate(() => document.querySelector('#aileler').getBoundingClientRect().top < 50));
// language switch keeps page
await p.goto(base + '/makineler/uv-flatbed/aj-2513-uv/'); await p.click('.head-nav .lang'); ok('lang switch TR→EN product', new URL(p.url()).pathname === '/en/machines/uv-flatbed/aj-2513-uv/');
await p.click('.head-nav .lang'); ok('lang switch EN→TR product', new URL(p.url()).pathname === '/makineler/uv-flatbed/aj-2513-uv/');
await p.goto(base + '/en/compare/'); await p.click('.head-nav .lang'); ok('lang switch compare', new URL(p.url()).pathname === '/karsilastir/');

// tape: hover, keyboard, click
await p.goto(base + '/');
const stem = p.locator('.hits .hit').nth(5);
await stem.hover(); await p.waitForTimeout(300);
const tip = await stem.locator('.hit-tip').evaluate(e => ({vis: getComputedStyle(e).display !== 'none', text: e.textContent}));
const bg = await stem.evaluate(e => getComputedStyle(e).backgroundColor);
ok('tape: hover shows slot tint + label', tip.vis && bg !== 'rgba(0, 0, 0, 0)', JSON.stringify(tip) + ' ' + bg);
await p.locator('.hits .hit').last().hover(); await p.waitForTimeout(250);
ok('tape: no overflow while the last tip shows', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
const stemsInfo = await p.$$eval('.hits .hit', els => els.map(e => { const b = e.getBoundingClientRect(); return {l: b.left, r: b.right, w: b.width, href: e.getAttribute('href'), label: e.getAttribute('aria-label')}; }));
let overlaps = 0; for (let i = 1; i < stemsInfo.length; i++) if (stemsInfo[i].l < stemsInfo[i - 1].r - 0.5) overlaps++;
ok('tape: slots do not overlap (1440)', overlaps === 0, `${overlaps} overlaps of ${stemsInfo.length}`);
ok('tape: every slot has aria-label', stemsInfo.every(s => s.label));
ok('tape: every slot >= 24px wide (1440)', stemsInfo.every(s => s.w >= 24), stemsInfo.map(s => Math.round(s.w)).join(','));
const href5 = stemsInfo[5].href; await stem.click(); await p.waitForURL(/karsilastir/);
const tgt = await p.evaluate(() => { const t = document.querySelector(':target'); return t ? {id: t.id, top: Math.round(t.getBoundingClientRect().top)} : null; });
ok('tape: slot click → compare row targeted', p.url().endsWith(href5) && tgt && '#' + tgt.id === '#' + href5.split('#')[1], JSON.stringify(tgt));
{ const q = await c768.newPage(); await q.goto(base + '/'); ok('tape: slots hidden below 64rem (768)', await q.$$eval('.hits', h => h.every(e => getComputedStyle(e).display === 'none'))); await q.close(); }
// keyboard on tape
await p.goto(base + '/'); let reached = false;
for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement.classList.contains('hit'))) { reached = true; break; } }
const stemFocus = reached ? await p.evaluate(() => getComputedStyle(document.activeElement).boxShadow + ' tip=' + getComputedStyle(document.activeElement.firstElementChild).display) : 'n/a';
ok('tape: slots reachable by Tab with ring + label', reached && !stemFocus.startsWith('none') && !stemFocus.endsWith('none'), stemFocus);
if (reached) { await Promise.all([p.waitForURL(/karsilastir/), p.keyboard.press('Enter')]); ok('tape: Enter on slot navigates', p.url().includes('/karsilastir/#w-')); }
// family compact tape
await p.goto(base + '/makineler/uv-flatbed/');
const fstem = p.locator('.hits .hit').first(); const fh = await fstem.getAttribute('href'); await fstem.click();
ok('family tape: stem → card anchor', await p.evaluate(h => !!document.querySelector(h) && location.hash === h, fh), fh);
const famOverlap = await p.$$eval('.stem-w', els => { const bs = els.map(e => e.getBoundingClientRect()); let n = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) n++; } return n; });
ok('family tape: width labels do not collide (1440)', famOverlap === 0, famOverlap);

// compare filter TR
for (const [loc, path, famParam, word] of [['tr', '/karsilastir/', 'uv-roll', 'vinil'], ['en', '/en/compare/', 'uv-roll', 'vinyl']]) {
  await p.goto(base + path);
  const cnt = () => p.locator('[data-count]').textContent();
  const visible = () => p.$$eval('.cmp tbody tr', rs => rs.filter(r => !r.hidden).length);
  ok(`${loc} compare: starts with 72`, (await visible()) === 72, await cnt());
  await p.fill('[data-q]', 'ricoh'); const nr = await visible(); ok(`${loc} compare: "ricoh" narrows`, nr > 0 && nr < 72, `${nr} / ${await cnt()}`);
  await p.selectOption('[data-fam]', famParam); const nf = await visible(); ok(`${loc} compare: + family narrows`, nf <= nr && (await p.$$eval('.cmp tbody tr:not([hidden])', rs => rs.every(r => r.dataset.family === 'uv-roll'))), `${nf} / ${await cnt()}`);
  await p.fill('[data-q]', 'zzzz'); ok(`${loc} compare: empty state shown`, (await visible()) === 0 && await p.isVisible('[data-empty]'), await cnt());
  await p.fill('[data-q]', ''); await p.selectOption('[data-fam]', ''); ok(`${loc} compare: reset → 72`, (await visible()) === 72 && !(await p.isVisible('[data-empty]')));
  await p.fill('[data-q]', '3200'); ok(`${loc} compare: "3200" finds 3.2 m machines`, (await visible()) > 5, await cnt());
  await p.goto(base + path + `?q=${word}&aile=uv-roll`); ok(`${loc} compare: URL params prefill`, (await p.inputValue('[data-q]')) === word && (await visible()) > 0 && (await p.inputValue('[data-fam]')) === 'uv-roll', await cnt());
}
// Turkish casing in search
await p.goto(base + '/karsilastir/');
for (const q of ['VİNİL', 'VINIL', 'vınıl', 'İnkjet', 'RICOH', 'ıf1313', 'baski', 'KAĞIT']) { await p.fill('[data-q]', q); const n = await p.$$eval('.cmp tbody tr', rs => rs.filter(r => !r.hidden).length); ok(`tr compare casing "${q}"`, n > 0, n); }

// 404
const r404 = await p.goto(base + '/yok-boyle-bir-sayfa/'); ok('404 status', r404.status() === 404, r404.status());
ok('404 content', (await p.textContent('h1')).includes('Bu sayfa yok'));
const r404en = await p.goto(base + '/en/no-such-page/'); ok('404 EN status', r404en.status() === 404, `${r404en.status()} h1="${await p.textContent('h1')}" lang=${await p.getAttribute('html', 'lang')}`);

// focus-visible audit on representative pages, 1440 + 360
const reps = ['/', '/en/', '/makineler/uv-flatbed/', '/en/machines/uv-roll/', '/makineler/uv-flatbed/aj-2513-uv/', '/en/machines/textile-tx/aj-3204tx/', '/karsilastir/', '/en/compare/', '/marka/', '/yok/'];
for (const [w, ctx] of [[1440, c1440], [360, c360]]) {
  const q = await ctx.newPage(); const missing = new Set(); let total = 0;
  for (const path of reps) {
    await q.goto(base + path); await q.evaluate(() => document.fonts.ready);
    const n = await q.$$eval('a[href],button,input,select,[tabindex]:not([tabindex="-1"])', es => es.length);
    const seenEl = new Set();
    for (let i = 0; i < n + 5; i++) {
      await q.keyboard.press('Tab');
      const info = await q.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return {key: e.outerHTML.slice(0, 80), ring: (cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0)), vis: b.width > 0 && b.height > 0, sig: e.tagName + '.' + e.className}; });
      if (!info) continue; if (seenEl.has(info.key)) break; seenEl.add(info.key); total++;
      if (!info.ring || !info.vis) missing.add(`${path} ${info.sig} ring=${info.ring} vis=${info.vis}`);
    }
  }
  ok(`focus-visible ring on every Tab stop (${w})`, missing.size === 0, `${total} stops; ${[...missing].slice(0, 8).join(' | ')}`);
  await q.close();
}

// axe
const axePages = ['/', '/en/', '/makineler/uv-flatbed/', '/en/machines/uv-flatbed/', '/makineler/uv-flatbed/aj-2513-uv/', '/en/machines/uv-flatbed/aj-2513-uv/', '/karsilastir/', '/en/compare/'];
const axeOut = {};
for (const [w, ctx] of [[1440, c1440], [360, c360]]) {
  const q = await ctx.newPage();
  for (const path of axePages) {
    await q.goto(base + path); await q.addScriptTag({content: axeSrc});
    const res = await q.evaluate(async () => { const r = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']}}); return r.violations.map(v => ({id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 2).map(x => x.target.join(' ') + ' :: ' + (x.failureSummary || '').split('\n')[1])})); });
    axeOut[`${w} ${path}`] = res;
  }
  await q.close();
}
const axeTotal = Object.values(axeOut).reduce((a, v) => a + v.reduce((b, x) => b + x.n, 0), 0);
ok('axe: zero violations on 8 pages × 2 viewports', axeTotal === 0, `${axeTotal} nodes`);
for (const [k, v] of Object.entries(axeOut)) if (v.length) console.log('  axe', k, JSON.stringify(v));

// screenshots
const shotPages = {
  'tr-home': '/', 'en-home': '/en/', 'tr-family-uv-flatbed': '/makineler/uv-flatbed/', 'en-family-textile-tx': '/en/machines/textile-tx/',
  'tr-product-aj-2513-uv': '/makineler/uv-flatbed/aj-2513-uv/', 'en-product-a-6090-uv': '/en/machines/uv-flatbed/a-6090-uv/', 'tr-product-sparse-aj-3204pf': '/makineler/textile-tx/aj-3204pf/',
  'tr-product-fg3220pro': '/makineler/uv-flatbed/fg3220pro/', 'tr-compare': '/karsilastir/', 'tr-404': '/yok/',
};
for (const [w, ctx] of [[1440, c1440], [768, c768], [360, c360]]) {
  const q = await ctx.newPage();
  for (const [name, path] of Object.entries(shotPages)) {
    if (w === 768 && !['tr-home', 'tr-product-aj-2513-uv', 'tr-compare'].includes(name)) continue;
    await q.goto(base + path); await q.evaluate(() => document.fonts.ready);
    await q.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; } await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))); });
    await q.screenshot({path: `${shots}/${name}-${w}.png`, fullPage: true});
  }
  await q.close();
}
// compare empty state screenshot
{ const q = await c360.newPage(); await q.goto(base + '/karsilastir/?q=zzzz'); await q.screenshot({path: `${shots}/tr-compare-empty-360.png`}); await q.close(); }
await browser.close();
await writeFile(`flows-${tag}.json`, JSON.stringify({log, axeOut}, null, 1));
console.log(`${log.filter(x => x.pass).length}/${log.length} passed`);
