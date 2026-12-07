// Full crawl at 360/768/1440: status, console errors, failed requests, overflow, tap targets, alt, lang, link targets, quote hrefs, lang switch.
import {createRequire} from 'node:module';
const require = createRequire((process.env.PLAYWRIGHT_DIR || process.cwd()) + '/package.json');
const {chromium} = require('playwright');
import {writeFile} from 'node:fs/promises';
const base = process.argv[2] || 'http://localhost:4173';
const outFile = process.argv[3] || 'crawl.json';
const browser = await chromium.launch();
const seen = new Set(['/', '/en/']); const queue = ['/', '/en/'];
const findings = []; const add = (sev, kind, page, vp, detail) => findings.push({sev, kind, page, vp, detail});
const assetRefs = new Map(); const anchorRefs = []; const quoteLinks = []; const langLinks = new Map(); const ids = new Map();
const failed = []; const pageInfo = new Map();
async function visit(ctx, path, vp, collect) {
  const page = await ctx.newPage(); const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror ' + e.message));
  page.on('response', r => { if (r.status() >= 400) failed.push({page: path, url: r.url(), status: r.status()}); });
  const resp = await page.goto(base + path, {waitUntil: 'load'});
  await page.evaluate(() => document.fonts.ready);
  if (resp.status() !== 200) add('P0', 'status', path, vp, resp.status());
  const r = await page.evaluate(() => {
    const out = {};
    out.lang = document.documentElement.lang;
    out.overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    out.wide = out.overflow > 0 ? [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(0, 5).map(e => e.tagName + '.' + e.className) : [];
    const ctl = [...document.querySelectorAll('a[href],button,input,select,summary,[tabindex]:not([tabindex="-1"])')];
    out.small = [];
    for (const e of ctl) {
      const b = e.getBoundingClientRect(); if (!b.width || !b.height) continue;
      const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue;
      if (b.width < 24 || b.height < 43.5) {
        // WCAG 2.5.8 inline exception: link inside a sentence
        const inline = cs.display === 'inline' && /^(P|LI|DD|SPAN|SMALL|TD|FIGCAPTION)$/.test(e.parentElement.tagName) && e.parentElement.textContent.trim().length > e.textContent.trim().length + 3;
        out.small.push({sig: e.tagName + '.' + (e.className || e.parentElement.className), w: Math.round(b.width), h: Math.round(b.height), inline, text: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30)});
      }
    }
    out.noAlt = [...document.images].filter(i => !i.hasAttribute('alt')).map(i => i.src);
    out.hrefs = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'));
    out.assets = [...document.querySelectorAll('img[src],link[href],script[src]')].map(e => e.getAttribute('src') || e.getAttribute('href'));
    out.ids = [...document.querySelectorAll('[id]')].map(e => e.id);
    out.quotes = [...document.querySelectorAll('a.btn')].map(a => a.href).filter(h => /teklif|quote/.test(h));
    out.langHref = document.querySelector('.head-nav .lang')?.getAttribute('href');
    out.title = document.title;
    out.desc = document.querySelector('meta[name=description]')?.content || '';
    out.og = !!document.querySelector('meta[property="og:image"]');
    out.manifest = !!document.querySelector('link[rel=manifest]');
    out.h1 = document.querySelectorAll('h1').length;
    out.upper = [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).textTransform === 'uppercase' && e.childElementCount === 0).map(e => e.textContent.trim()).slice(0, 10);
    return out;
  });
  const isEn = path.startsWith('/en/');
  if (r.lang !== (isEn ? 'en' : 'tr')) add('P1', 'lang', path, vp, r.lang);
  if (r.overflow > 0) add('P1', 'overflow', path, vp, `${r.overflow}px ${r.wide.join(' ')}`);
  for (const s of r.small) if (!s.inline) add(s.w < 24 || s.h < 24 ? 'P1' : 'P2', 'tap', path, vp, `${s.sig} ${s.w}x${s.h} "${s.text}"`);
  if (r.noAlt.length) add('P1', 'alt', path, vp, r.noAlt.join(' '));
  if (errs.length) add('P0', 'console', path, vp, errs.join(' | '));
  if (r.h1 !== 1) add('P2', 'h1', path, vp, r.h1);
  if (r.upper.length) add('P2', 'uppercase', path, vp, r.upper.join(' / '));
  if (collect) {
    pageInfo.set(path, r); ids.set(path, new Set(r.ids));
    for (const h of r.hrefs) {
      if (/^https?:/.test(h)) continue;
      const u = new URL(h, base + path); const p = u.pathname;
      if (u.hash) anchorRefs.push({from: path, to: p, hash: u.hash.slice(1)});
      if (!seen.has(p) && !/\.(webp|png|svg|css|js|woff2)$/.test(p)) { seen.add(p); queue.push(p); }
    }
    for (const a of r.assets) { const p = new URL(a, base + path).pathname; if (!assetRefs.has(p)) assetRefs.set(p, path); }
    for (const q of r.quotes) quoteLinks.push({from: path, href: q});
    langLinks.set(path, r.langHref);
  }
  await page.close();
}
const vps = {1440: {width: 1440, height: 900}, 768: {width: 768, height: 1024}, 360: {width: 360, height: 780}};
const ctxs = {}; for (const [k, v] of Object.entries(vps)) ctxs[k] = await browser.newContext({viewport: v, deviceScaleFactor: 1, hasTouch: k === '360', isMobile: k === '360'});
// crawl at 1440 collecting
while (queue.length) { const p = queue.shift(); await visit(ctxs[1440], p, 1440, true); }
const all = [...seen];
for (const vp of [768, 360]) for (const p of all) await visit(ctxs[vp], p, vp, false);
// assets + anchors
for (const [p, from] of assetRefs) { const r = await fetch(base + p); if (r.status !== 200) add('P0', 'asset', from, '-', `${p} ${r.status}`); }
for (const a of anchorRefs) { if (!ids.get(a.to)?.has(a.hash)) add('P1', 'anchor', a.from, '-', `${a.to}#${a.hash} missing`); }
for (const f of failed) add('P0', 'request', f.page, '-', `${f.url} ${f.status}`);
// quote hrefs
for (const q of quoteLinks) {
  const u = new URL(q.href); const id = q.from.split('/').filter(Boolean).at(-1);
  const en = q.from.startsWith('/en/');
  const okPath = en ? u.pathname.endsWith('/en/request-a-quote/') : u.pathname.endsWith('/teklif-al/');
  if (!okPath || u.searchParams.get('model') !== id) add('P1', 'quote', q.from, '-', q.href);
}
// lang switch round trip
const toEn = p => p; 
for (const [p, h] of langLinks) {
  if (!h) { add('P1', 'langswitch', p, '-', 'no lang link'); continue; }
  if (!langLinks.has(h)) { add('P1', 'langswitch', p, '-', `target ${h} not crawled`); continue; }
  if (langLinks.get(h) !== p) add('P1', 'langswitch', p, '-', `${h} links back to ${langLinks.get(h)}`);
}
// meta
const meta = {pages: all.length, assets: assetRefs.size, anchors: anchorRefs.length, quotes: quoteLinks.length,
  noOg: [...pageInfo].filter(([, r]) => !r.og).length, noManifest: [...pageInfo].filter(([, r]) => !r.manifest).length,
  dupTitles: Object.entries([...pageInfo].reduce((a, [p, r]) => (a[r.title] = (a[r.title] || 0) + 1, a), {})).filter(([, n]) => n > 1)};
await browser.close();
await writeFile(outFile, JSON.stringify({meta, findings}, null, 1));
const agg = {}; for (const f of findings) { const k = `${f.sev} ${f.kind} ${f.kind === 'tap' ? f.detail.replace(/ \d+x\d+.*/, '') + ' ' + f.vp : ''}`; agg[k] = (agg[k] || 0) + 1; }
console.log(JSON.stringify(meta)); console.log(agg);
