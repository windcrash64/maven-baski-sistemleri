// Baskı Sistemleri static build. Zero dependencies, Node 20+.
//   node build.mjs            -> dist/
//   SHOW_BRAND=0 node build.mjs   overrides catalogue/config.json showManufacturerBrand (for testing)
//   MAVEN_URL=https://...     company site that receives quote requests
import {readFile, writeFile, mkdir, rm, cp, readdir} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {strings, familyCopy, site} from './src/strings.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, 'dist');
const cat = p => resolve(root, 'catalogue', p);
const json = async p => JSON.parse(await readFile(p, 'utf8'));

// ---------- data ----------
const config = await json(cat('config.json'));
if (process.env.SHOW_BRAND === '0') config.showManufacturerBrand = false;
if (process.env.SHOW_BRAND === '1') config.showManufacturerBrand = true;
const SHOW_BRAND = config.showManufacturerBrand === true;
const specMeta = await json(cat('specs.json'));
const families = (await json(cat('families.json'))).families;
const products = [];
for (const f of families) {
  const data = await json(cat(f.file));
  for (const p of data.products) products.push({...p, familyLabel: f.label});
}
const byId = new Map(products.map(p => [p.id, p]));
const maven = new URL(process.env.MAVEN_URL || 'https://meric-baski.vercel.app/');
// Absolute origin for OG and hreflang: site.json "url" once the domain is decided, else the Vercel deployment URL.
// Production builds point OG/hreflang at the public production alias; per-deployment URLs sit behind Vercel's login.
const vercelHost = process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
const origin = site.url ? site.url.replace(/\/$/, '') : vercelHost ? `https://${vercelHost}` : '';
const NAME = site.name;

// i18n parity: same keys in both locales, or no build.
{
  const a = Object.keys(strings.tr).sort().join(), b = Object.keys(strings.en).sort().join();
  if (a !== b) throw new Error('strings.tr and strings.en have different keys');
  for (const id of families.map(f => f.id)) if (!familyCopy[id]?.tr || !familyCopy[id]?.en) throw new Error('familyCopy missing ' + id);
}

// Real brochure images kept from the December site (not in the shared catalogue).
const plates = {
  'aj-2513-uv': {file: 'aj-2513-elevations.webp', page: 2},
  'aj-2513t-uv': {file: 'aj-2513-elevations.webp', page: 2},
  'aj-1800h': {file: 'aj-1800h-elevations.webp', page: 2},
  'aj-1800ht': {file: 'aj-1800h-elevations.webp', page: 2},
};
const appPhotos = {
  'aj-1602-uv': {page: 2, files: [
    {file: 'vitrin-folyosu.webp', alt: {tr: 'Cam vitrinde baskılı folyo', en: 'Printed film on a shop window'}},
    {file: 'magaza-grafigi.webp', alt: {tr: 'Mağaza içinde baskılı yüzey grafikleri', en: 'Printed graphics inside a shop'}},
  ]},
};

// Pixel size of the plate images (WebP header), so the browser reserves their space.
async function webpSize(file) {
  const b = await readFile(file), kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  throw new Error('not a webp: ' + file);
}
const plateSize = {};
for (const f of new Set([...Object.values(plates).map(x => x.file), ...Object.values(appPhotos).flatMap(x => x.files.map(y => y.file))])) plateSize[f] = await webpSize(resolve(root, 'public/plates', f));
const dims = f => `width="${plateSize[f][0]}" height="${plateSize[f][1]}"`;

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const MAKERS = Object.keys(config.manufacturerDisplayNames);
const makerRe = new RegExp(`\\b(${[...MAKERS, 'AINKJET', 'ORIC'].join('|')})\\b\\s*`, 'gi');
// Every catalogue string passes through here. With the brand switch off, maker names are removed.
const scrub = s => SHOW_BRAND ? String(s ?? '') : String(s ?? '').replace(makerRe, '').replace(/^[,;:\s]+/, '');
// Display-only typography: "2500 x 1300" -> "2500 × 1300". The catalogue text itself is not changed.
const times = t => t.replace(/(\d)\s*[x×*]\s*(?=\d)/g, '$1 × ');
const tx = (o, loc) => esc(times(scrub(o?.[loc])));
// Some sheets print the bed size in a row labelled "Printing Width"; the catalogue quotes that label.
// On the page the row is already labelled "print area", so show the plain value.
function specText(k, spec, loc) {
  const a = typeof spec.value === 'string' && spec.value.match(/^(\d+)\s*x\s*(\d+)$/);
  if (k === 'printArea' && a && /Printing Width/.test(spec.text.en)) return `${a[1]} × ${a[2]} mm`;
  // "Renkler: C, M, Y…" under the label "Renkler": drop the repeated label when a value follows it directly.
  const label = specMeta.labels[k]?.[loc], text = scrub(spec.text[loc]), lc = loc === 'tr' ? 'tr-TR' : 'en-GB';
  if (label && text.toLocaleLowerCase(lc).startsWith(label.toLocaleLowerCase(lc))) {
    const rest = text.slice(label.length).match(/^\s*:\s*(.+)$|^\s+([\dA-ZÇĞİÖŞÜ].*)$/su);
    if (rest) return esc(times((rest[1] ?? rest[2]).replace(/^./u, c => c.toLocaleUpperCase(lc))));
  }
  return tx(spec.text, loc);
}
// Rows where the sheet gives a time per sheet ("A2 sheet in 10 mins") instead of m²/h.
const perSheet = x => { const m = /A(\d)\s+sheet\s+in\s+(\d+)\s*min/i.exec(x.raw || ''); return m ? {sheet: 'A' + m[1], min: Number(m[2])} : null; };
const makerName = p => SHOW_BRAND ? config.manufacturerDisplayNames[p.brand] : null;
const HIDDEN_EXTRAS = new Set(['brand-oric', 'cover-icons', 'catalogue-advantages', 'tag']); // provenance and marketing tags, not machine facts

const num = (v) => {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') { const m = v.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)/); if (m) return Number(m[2]); const n = v.match(/^\s*(\d+(?:\.\d+)?)\s*$/); if (n) return Number(n[1]); }
  return null;
};
const area = v => { const m = typeof v === 'string' && v.match(/(\d+)\s*[x×]\s*(\d+)/); return m ? [Number(m[1]), Number(m[2])].sort((a, b) => b - a) : null; };

// The one number each machine is placed by on the tape.
function measure(p) {
  const s = p.specs, a = area(s.printArea?.value), pw = num(s.printWidth?.value), mw = num(s.mediaWidth?.value);
  const bedFirst = ['uv-flatbed', 'cutting-table', 'dtf-accessory'].includes(p.family);
  const bedKind = p.family === 'cutting-table' ? 'cut' : p.family === 'dtf-accessory' ? 'area' : 'bed';
  if (bedFirst && a) return {kind: bedKind, w: a[0], d: a[1], spec: 'printArea'};
  if (pw) return {kind: 'print', w: pw, spec: 'printWidth', range: typeof s.printWidth.value === 'string' ? s.printWidth.value : null, area: a};
  if (a) return {kind: bedKind, w: a[0], d: a[1], spec: 'printArea'};
  if (mw) return {kind: 'media', w: mw, spec: 'mediaWidth'};
  return null;
}
// Overall machine width only where the sheet labels the axes "W x D x H".
function machineWidth(p) {
  const v = p.specs.dimensions?.value;
  if (typeof v === 'string' && /W x D x H/.test(v)) { const m = v.match(/^(\d{3,5})/); if (m) return Number(m[1]); }
  return null;
}
const fmtM = (mm, loc, digits = 2) => (mm / 1000).toLocaleString(loc === 'tr' ? 'tr-TR' : 'en-GB', {minimumFractionDigits: digits, maximumFractionDigits: digits}) + ' m';
const fmtNum = (n, loc) => n.toLocaleString(loc === 'tr' ? 'tr-TR' : 'en-GB');
function widthText(m, loc) {
  if (!m) return strings[loc].unknown;
  if (m.d) return `${fmtM(m.w, loc)} × ${fmtM(m.d, loc).replace(' m', '')} m`.replace(/ m × /, ' × ');
  if (m.range) { const [lo, hi] = m.range.split('-').map(Number); return `${fmtM(lo, loc)} – ${fmtM(hi, loc)}`.replace(/ m – /, ' – '); }
  return fmtM(m.w, loc);
}
const BOARD = [2440, 1220];
const boardFits = m => m && m.d && m.w >= BOARD[0] && m.d >= BOARD[1];
for (const p of products) { p.m = measure(p); p.mw = machineWidth(p); }

const unitText = (u, loc) => ({'m2/h': strings[loc].unitPerHour, 'm/h': strings[loc].unitMeterHour, 'm/min': strings[loc].unitMeterMin})[u] ?? esc(u ?? '');
function topSpeed(p, loc) {
  const sp = p.speeds.filter(s => s.unit === 'm2/h' && num(s.value) != null);
  if (!sp.length) return null;
  const best = sp.reduce((a, b) => num(b.value) > num(a.value) ? b : a);
  return `${fmtNum(num(best.value), loc)} ${unitText(best.unit, loc)}`;
}
const pageList = p => [...new Set(p.sources.flatMap(s => s.pages))].sort((a, b) => a - b);

// ---------- routes ----------
const R = {
  tr: {home: '/', family: f => `/makineler/${f}/`, product: p => `/makineler/${p.family}/${p.id}/`, compare: '/karsilastir/', brand: '/marka/',
    quote: p => new URL(`teklif-al/?model=${encodeURIComponent(p.id)}`, maven).href, maven: maven.href},
  en: {home: '/en/', family: f => `/en/machines/${f}/`, product: p => `/en/machines/${p.family}/${p.id}/`, compare: '/en/compare/', brand: '/en/brand/',
    quote: p => new URL(`en/request-a-quote/?model=${encodeURIComponent(p.id)}`, maven).href, maven: new URL('en/', maven).href},
};
const other = loc => loc === 'tr' ? 'en' : 'tr';

// ---------- the tape ----------
const TAPE_MM = 5400;
const pct = mm => (mm / TAPE_MM * 100).toFixed(3) + '%';
function tapeScale(loc) {
  let s = '';
  for (let m = 0; m <= 5; m++) s += `<span class="tape-num" style="left:${pct(m * 1000)}">${m}</span>`;
  return `<div class="tape-band" aria-hidden="true">${s}<span class="tape-unit">m</span></div>`;
}
// marks: [{mm, href, label, count, active}]
// Marks closer than CLUSTER_MM share one link: at the smallest width where the links are
// active (64rem) 160 mm of tape is ~27 px, so every slot clears the 24 px target minimum.
const CLUSTER_MM = 160;
function hitSlots(marks) {
  const sorted = [...marks].sort((a, b) => a.mm - b.mm), clusters = [];
  for (const m of sorted) { const c = clusters.at(-1); if (c && m.mm - c.at(-1).mm < CLUSTER_MM) c.push(m); else clusters.push([m]); }
  return clusters.map((c, i) => {
    const prev = clusters[i - 1], next = clusters[i + 1];
    const lo = Math.max(prev ? (prev.at(-1).mm + c[0].mm) / 2 : 0, c[0].mm - 150);
    const hi = Math.min(next ? (c.at(-1).mm + next[0].mm) / 2 : TAPE_MM, c.at(-1).mm + 150);
    return {lo, hi, href: c[0].href, label: c.map(m => m.label).join('; ')};
  });
}
function tape({loc, marks = [], fill = null, label, photo = null, compact = false, legend = ''}) {
  const L = strings[loc];
  const max = Math.max(1, ...marks.map(m => m.count || 1));
  const byMm = [...marks].sort((a, b) => a.mm - b.mm);
  const crowded = m => { const i = byMm.indexOf(m); return i > 0 && m.mm - byMm[i - 1].mm < CLUSTER_MM && !crowded(byMm[i - 1]); };
  const vis = byMm.map((m, i) => `<span class="stem${m.active ? ' is-active' : ''}" style="left:${pct(m.mm)};--h:${(0.35 + 0.65 * (m.count || 1) / max).toFixed(3)}"><span class="stem-line"></span>${compact ? `<span class="stem-w${i % 2 ? ' low' : ''}">${esc(m.short)}</span>` : `<span class="stem-count${crowded(m) ? ' low' : ''}">${m.count}</span>`}</span>`).join('');
  const hits = hitSlots(marks).map(h => `<a class="hit" href="${esc(h.href)}" style="left:${pct(h.lo)};width:${pct(h.hi - h.lo)}" aria-label="${esc(h.label)}"><span class="hit-tip${h.lo > TAPE_MM * .6 ? ' end' : ''}" aria-hidden="true">${esc(h.label)}</span></a>`).join('');
  const stems = marks.length ? `<div class="stems-vis" aria-hidden="true">${vis}</div><div class="hits">${hits}</div>` : '';
  const fillEl = fill ? `<span class="tape-fill" style="left:${pct(fill.from)};width:${pct(fill.to - fill.from)}"></span>` : '';
  const photoEl = photo ? `<div class="tape-stage"><img src="${esc(photo.src)}" alt="${esc(photo.alt)}" width="${photo.width}" height="${photo.height}" style="left:${pct(photo.from)};width:${pct(photo.to - photo.from)}"${photo.eager ? ' fetchpriority="high"' : ' loading="lazy"'}></div>` : '';
  return `<figure class="tape${compact ? ' tape--compact' : ''}" aria-label="${esc(label)}">
  ${photoEl}<div class="tape-body">${fillEl}${tapeScale(loc)}</div>${stems ? `<div class="stems">${stems}</div>` : ''}${legend ? `<figcaption class="stems-legend">${legend}</figcaption>` : ''}
</figure>`;
}
function groupByWidth(list) {
  const g = new Map();
  for (const p of list) if (p.m) { const k = p.m.w; if (!g.has(k)) g.set(k, []); g.get(k).push(p); }
  return [...g.entries()].sort((a, b) => a[0] - b[0]);
}

// ---------- page shell ----------
const css = await readFile(resolve(root, 'src/styles.css'), 'utf8');
const cssHash = (await import('node:crypto')).createHash('sha1').update(css).digest('hex').slice(0, 8);
const railHash = (await import('node:crypto')).createHash('sha1').update(await readFile(resolve(root, 'src/rail.js'))).digest('hex').slice(0, 8);
const jsHash = (await import('node:crypto')).createHash('sha1').update(await readFile(resolve(root, 'src/compare.js'))).digest('hex').slice(0, 8);
function shell({loc, title, description, path, altPath, body, page}) {
  const rails = body.includes('data-rail');
  const L = strings[loc];
  const nav = [['navMachines', R[loc].home + '#aileler'], ['navCompare', R[loc].compare], ['navBrand', R[loc].brand]]
    .map(([k, h]) => `<a href="${h}"${page === k ? ' aria-current="page"' : ''}>${L[k]}</a>`).join('');
  return `<!doctype html>
<html lang="${loc}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${esc(title)}${title === NAME ? '' : ' · ' + esc(NAME)}</title>
<meta name="description" content="${esc(description)}">
${origin ? `<link rel="alternate" hreflang="${loc}" href="${origin}${path}"><link rel="alternate" hreflang="${other(loc)}" href="${origin}${altPath}"><link rel="alternate" hreflang="x-default" href="${origin}${loc === 'tr' ? path : altPath}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(NAME)}"><meta property="og:locale" content="${loc === 'tr' ? 'tr_TR' : 'en_GB'}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">${origin ? `<meta property="og:url" content="${origin}${path}">` : ''}
<meta property="og:image" content="${origin}/og${loc === 'en' ? '-en' : ''}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(L.ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest"><meta name="theme-color" content="#e6e3dc">
<link rel="preload" href="/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css?v=${cssHash}">
</head>
<body>
<a class="skip" href="#main">${L.skip}</a>
<header class="site-head"><div class="wrap head-bar">
  <a class="wordmark" href="${R[loc].home}"><span class="wm-mark" aria-hidden="true"></span><span class="wm-name">${esc(NAME)}</span><span class="wm-sub">${L.brandSub}</span></a>
  <nav class="head-nav" aria-label="${loc === 'tr' ? 'Ana menü' : 'Main menu'}">${nav}<a class="lang" href="${altPath}" hreflang="${other(loc)}" lang="${other(loc)}" aria-label="${L.otherLang}, ${L.otherLangLabel}">${L.otherLang}</a></nav>
</div></header>
<main id="main">
${body}
</main>
<footer class="site-foot"><div class="wrap foot-grid">
  <div><p class="foot-name">${esc(NAME)}</p><p>${L.brandSub}</p></div>
  <p>${L.footerNote}</p>
  <p><a href="${R[loc].maven}">${L.brandMaven} ↗</a><br><span class="foot-count">${L.footerCatalogue(products.length)}</span></p>
</div></footer>
${rails ? `<script src="/rail.js?v=${railHash}" defer></script>` : ''}
</body></html>`;
}
const pages = [];
const addPage = (path, html) => pages.push([path, html]);
const img = p => `/img/${p.id}.webp`;
// Two catalogue entries can share a model name (AJ-9060X4 UV); the variant tells them apart in lists and titles.
const modelLabel = (p, loc) => p.model + (p.variant && products.some(x => x !== p && x.model === p.model) ? ` · ${scrub(p.variant[loc])}` : '');
const altOf = (p, loc) => scrub(p.image.alt?.[loc] || p.model);

// ---------- rails ----------
// A rail is a horizontally scrolling row (scroll-snap, native scrolling, no autoplay, no dots).
// Below its breakpoint it scrolls with the next card peeking; above it the same list is a static grid.
// src/rail.js adds the "2 / 5" counter, the prev/next buttons and focus-into-view; without JS it still scrolls.
function rail({loc, label, cls, items, id}) {
  const L = strings[loc];
  return `<div class="rail ${cls}" role="region" aria-label="${esc(label)}" data-rail>
    <ol class="rail-track" id="${id}" style="--cols:${Math.min(items.length, 5)}">${items.join('')}</ol>
    <div class="rail-bar" data-rail-bar hidden><span class="rail-count" data-rail-count></span><span class="rail-btns"><button type="button" class="rail-btn" data-dir="-1" aria-controls="${id}" aria-label="${esc(L.railPrev)}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg></button><button type="button" class="rail-btn" data-dir="1" aria-controls="${id}" aria-label="${esc(L.railNext)}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg></button></span></div>
  </div>`;
}

// ---------- home ----------
function homePage(loc) {
  const L = strings[loc];
  const placed = products.filter(p => p.m);
  const groups = groupByWidth(placed);
  const hero = byId.get('a-3202uv');
  const heroMw = hero.mw, heroOff = (heroMw - hero.m.w) / 2;
  const marks = groups.map(([w, list]) => ({mm: w, count: list.length, href: `${R[loc].compare}#w-${w}`, label: `${fmtM(w, loc)}: ${L.tapeCount(list.length)}`}));
  const minW = groups[0][0], maxW = groups.at(-1)[0];

  const widthRows = groups.map(([w, list]) => `<li class="w-row${list.length > 4 ? ' w-row--many' : ''}" id="w-${w}">
    <a class="w-fig" href="${R[loc].compare}#w-${w}">${fmtM(w, loc)}</a>
    <span class="w-bar" style="--w:${(w / TAPE_MM).toFixed(4)}" aria-hidden="true"></span>
    <span class="w-models">${list.map(p => `<a href="${R[loc].product(p)}">${esc(modelLabel(p, loc))}</a>`).join('<span aria-hidden="true">&nbsp;· </span>')}</span>
  </li>`).join('');

  const beds = [];
  for (const p of products.filter(p => p.family === 'uv-flatbed' && p.m?.d)) {
    const key = `${p.m.w}x${p.m.d}`; let b = beds.find(x => x.key === key);
    if (!b) beds.push(b = {key, m: p.m, list: []});
    b.list.push(p);
  }
  beds.sort((a, b) => a.m.w * a.m.d - b.m.w * b.m.d);
  // every plan shares the scale of the largest bed or the board, so they compare by eye
  const common = {w: Math.max(BOARD[0], ...beds.map(b => b.m.w)), d: Math.max(BOARD[1], ...beds.map(b => b.m.d))};
  const boardBlock = `<section class="board-sec" aria-labelledby="board-t"><div class="wrap">
    <h2 id="board-t" class="sec-title">${L.boardTitle}</h2>
    <p class="sec-lead">${L.boardLead}</p>
    ${rail({loc, id: 'beds', cls: 'rail--bed', label: L.railBeds, items: beds.map(b => `<li class="bed-item rail-item">
      ${bedPlan(b.m, loc, common)}
      <p class="bed-size">${widthText(b.m, loc)}</p>
      <p class="bed-verdict ${boardFits(b.m) ? 'fits' : 'nofit'}">${boardFits(b.m) ? L.boardFits : L.boardNoFit}</p>
      <p class="bed-models">${b.list.map(p => `<a href="${R[loc].product(p)}">${esc(modelLabel(p, loc))}</a>`).join('')}</p>
    </li>`)})}
    <p class="legend"><span class="lg lg-bed"></span>${L.boardLegendBed} <span class="lg lg-board"></span>${L.boardLegendBoard}</p>
  </div></section>`;

  const famRows = families.map(f => {
    const list = products.filter(p => p.family === f.id);
    const ws = list.filter(p => p.m).map(p => p.m.w);
    const pic = list.find(p => p.scope !== 'series-catalogue') ?? list[0];
    const [lo, hi] = [Math.min(...ws), Math.max(...ws)];
    const range = !ws.length ? '' : lo === hi ? fmtM(lo, loc) : `${fmtM(lo, loc).replace(' m', '')}–${fmtM(hi, loc)}`;
    return `<li class="fam-tile">
      <a class="fam-link" href="${R[loc].family(f.id)}">
        <span class="fam-name">${esc(f.label[loc])}</span>
        <span class="fam-meta"><span>${L.familyCount(list.length)}</span>${range ? `<span class="sep"> · </span><span>${range}</span>` : ''}</span>
        <span class="fam-text">${esc(familyCopy[f.id][loc])}</span>
        <span class="fam-pic" aria-hidden="true"><img src="${img(pic)}" alt="" loading="lazy" width="${pic.image.width}" height="${pic.image.height}"></span>
      </a></li>`;
  }).join('') + `<li class="fam-tile fam-tile--cmp">
      <a class="fam-link" href="${R[loc].compare}">
        <span class="fam-name">${L.compareTileName}</span>
        <span class="fam-meta"><span>${L.compareTileMeta(products.length)}</span></span>
        <span class="fam-text">${L.compareTileText}</span>
        <span class="fam-arrow" aria-hidden="true">→</span>
      </a></li>`;

  const body = `<section class="hero"><div class="wrap">
    <h1 class="hero-title">${L.heroTitle}</h1>
    <p class="hero-lead">${L.heroLead(placed.length, fmtM(minW, loc), fmtM(maxW, loc))}</p>
  </div>
  <div class="wrap-wide">
    ${tape({loc, marks, label: L.tapeLabel, legend: L.stemsLegend, fill: {from: heroOff, to: heroOff + hero.m.w},
      photo: {src: img(hero), alt: altOf(hero, loc), width: hero.image.width, height: hero.image.height, from: 0, to: heroMw, eager: true}})}
    <p class="tape-caption"><a href="${R[loc].product(hero)}">${esc(L.heroCaption(hero.model, fmtM(heroMw, loc), fmtM(hero.m.w, loc)))}</a></p>
  </div></section>
  <nav class="wrap fam-inline" aria-label="${L.familiesTitle}">${families.map(f => `<a href="${R[loc].family(f.id)}">${esc(f.label[loc])}</a>`).join('')}</nav>
  <section class="wrap width-sec" aria-labelledby="w-t">
    <h2 id="w-t" class="sec-title">${L.byWidthTitle}</h2><p class="sec-lead">${L.byWidthLead}</p>
    <ol class="w-list">${widthRows}</ol>
  </section>
  ${boardBlock}
  <section class="wrap fam-sec" id="aileler" aria-labelledby="f-t">
    <h2 id="f-t" class="sec-title">${L.familiesTitle}</h2>
    <ol class="fam-grid">${famRows}</ol>
  </section>
  <section class="maven-sec"><div class="wrap maven-in">
    <h2 class="sec-title">${L.mavenTitle}</h2><p>${L.mavenText}</p><a class="btn" href="${R[loc].maven}">${L.mavenLink} ↗</a>
  </div></section>`;
  return shell({loc, title: NAME, description: L.metaHome, path: R[loc].home, altPath: R[other(loc)].home, body, page: 'home'});
}

// Flatbed plan drawn to scale with a 122 × 244 board laid on it.
// `common` = all plans share the biggest bed's scale so they compare by eye.
function bedPlan(m, loc, common) {
  const L = strings[loc];
  const scaleW = common ? common.w + 100 : Math.max(m.w, BOARD[0]) + 100;
  const scaleH = common ? common.d + 100 : Math.max(m.d, BOARD[1]) + 100;
  const bx = 20, by = 20;
  return `<svg class="plan" viewBox="0 0 ${scaleW + 40} ${scaleH + 40}" role="img" aria-label="${esc(`${L.boardLegendBed} ${widthText(m, loc)}, ${L.boardLegendBoard}: ${boardFits(m) ? L.boardFits : L.boardNoFit}`)}">
    <rect class="plan-bed" x="${bx}" y="${by}" width="${m.w}" height="${m.d}"/>
    <rect class="plan-board" x="${bx}" y="${by}" width="${BOARD[0]}" height="${BOARD[1]}"/>
  </svg>`;
}

// ---------- family ----------
function keyFacts(p, loc) {
  const L = strings[loc], s = p.specs;
  const rows = [];
  if (s.printHeads) rows.push([L.keyHeads, tx(s.printHeads.text, loc)]);
  if (s.inkType) rows.push([L.keyInk, tx(s.inkType.text, loc)]);
  else if (s.colors) rows.push([L.keyColors, tx(s.colors.text, loc)]);
  const ts = topSpeed(p, loc); if (ts) rows.push([L.keySpeed, ts]);
  return rows.length ? `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '';
}
function familyPage(f, loc) {
  const L = strings[loc];
  const list = products.filter(p => p.family === f.id).sort((a, b) => (a.m?.w ?? 0) - (b.m?.w ?? 0));
  const primary = list.filter(p => p.scope !== 'series-catalogue');
  const series = list.filter(p => p.scope === 'series-catalogue');
  const groups = groupByWidth(list);
  const marks = groups.map(([w, ps]) => ({mm: w, count: ps.length, short: fmtM(w, loc).replace(' m', ''), href: `#m-${ps[0].id}`, label: `${fmtM(w, loc)}: ${ps.map(p => p.model).join(', ')}`}));
  const card = p => `<li class="mc" id="m-${p.id}">
    <a class="mc-pic${p.image.transparent ? '' : ' on-sheet'}" href="${R[loc].product(p)}" tabindex="-1" aria-hidden="true"><img src="${img(p)}" alt="" loading="lazy" width="${p.image.width}" height="${p.image.height}"></a>
    <div class="mc-head">
      <h3 class="mc-model"><a href="${R[loc].product(p)}" lang="en">${esc(p.model)}</a></h3>
      ${p.variant ? `<p class="mc-variant">${tx(p.variant, loc)}</p>` : ''}
      <p class="mc-width"><span class="kind">${p.m ? L.widthKind[p.m.kind] : ''}</span>${widthText(p.m, loc)}</p>
    </div>
    ${keyFacts(p, loc)}</li>`;
  const ws = list.filter(p => p.m).map(p => p.m.w);
  const body = `<div class="wrap crumbs-wrap"><nav class="crumbs" aria-label="${L.breadcrumbs}"><a href="${R[loc].home}">${L.home}</a><span aria-hidden="true">/</span><span>${esc(f.label[loc])}</span></nav></div>
  <section class="wrap fam-head">
    <h1 class="page-title">${esc(f.label[loc])}</h1>
    <p class="fam-headline">${L.familyCount(list.length)}${ws.length ? ` · ${L.familyRange(fmtM(Math.min(...ws), loc), fmtM(Math.max(...ws), loc))}` : ''}</p>
    <p class="sec-lead">${esc(familyCopy[f.id][loc])}</p>
  </section>
  ${marks.length ? `<div class="wrap-wide">${tape({loc, marks, label: L.tapeLabel, compact: true})}</div>` : ''}
  ${primary.length ? `<section class="wrap mc-sec"><h2 class="sub-title">${f.id === 'dtf-accessory' ? L.familyAccessory : L.familyPrimary}</h2><ol class="mc-list">${primary.map(card).join('')}</ol></section>` : ''}
  ${series.length ? `<section class="wrap mc-sec"><h2 class="sub-title">${L.familySeries}</h2><p class="note">${L.familySeriesNote}</p><ol class="mc-list mc-list--small">${series.map(card).join('')}</ol></section>` : ''}`;
  return shell({loc, title: f.label[loc], description: familyCopy[f.id][loc], path: R[loc].family(f.id), altPath: R[other(loc)].family(f.id), body, page: 'navMachines'});
}

// ---------- product ----------
function productPage(p, loc) {
  const L = strings[loc], s = p.specs;
  const maker = makerName(p);
  const sib = products.filter(x => x.family === p.family && x.id !== p.id).sort((a, b) => (a.m?.w ?? 1e9) - (b.m?.w ?? 1e9) || a.model.localeCompare(b.model));
  // The 7 models nearest in width (same width first), left to right by width, plus a tile to the whole family.
  const near = [...sib].sort((a, b) => Math.abs((a.m?.w ?? 1e9) - (p.m?.w ?? 0)) - Math.abs((b.m?.w ?? 1e9) - (p.m?.w ?? 0)) || a.model.localeCompare(b.model)).slice(0, 7)
    .sort((a, b) => (a.m?.w ?? 1e9) - (b.m?.w ?? 1e9) || a.model.localeCompare(b.model));
  const off = p.mw && p.m ? (p.mw - p.m.w) / 2 : 0;
  const photoOnTape = p.mw && p.mw <= TAPE_MM && p.m?.kind === 'print';
  const tapeEl = p.m ? tape({loc, label: L.tapeThis(widthText(p.m, loc)), compact: true,
    fill: {from: photoOnTape ? off : 0, to: (photoOnTape ? off : 0) + p.m.w},
    photo: photoOnTape ? {src: img(p), alt: '', width: p.image.width, height: p.image.height, from: 0, to: p.mw} : null}) : '';
  const speeds = p.speeds.length ? (() => {
    const max = Math.max(...p.speeds.map(x => num(x.value) ?? 0)) || 1;
    return `<section class="wrap block" aria-labelledby="sp-t"><h2 id="sp-t" class="sub-title">${L.speedsTitle}</h2><p class="note">${L.speedsLead}</p>
    <ol class="speeds">${p.speeds.map(x => { const v = num(x.value), ps = v == null ? perSheet(x) : null; return `<li><span class="sp-mode">${ps ? esc(x.resolution ? times(x.resolution) : L.perSheetMode) : `${tx(x.mode, loc)}${x.resolution && !String(x.mode[loc]).includes(x.resolution) ? ` · ${esc(x.resolution)}` : ''}`}</span>
      <span class="sp-bar" style="--v:${v ? (v / max).toFixed(3) : 0}" aria-hidden="true"></span>
      <span class="sp-val">${v != null ? `${esc(typeof x.value === 'string' ? x.value.replace('.', loc === 'tr' ? ',' : '.') : fmtNum(v, loc))} ${unitText(x.unit, loc)}` : ps ? esc(L.perSheet(ps.sheet, ps.min)) : L.unknown}</span>
      <span class="pg">${L.pageAbbr} ${x.source.page}</span></li>`; }).join('')}</ol></section>`;
  })() : '';
  const specRows = specMeta.order.filter(k => s[k]).map(k => `<div><dt>${esc(specMeta.labels[k][loc])}</dt><dd>${specText(k, s[k], loc)}</dd><dd class="pg">${L.pageAbbr} ${s[k].source.page}</dd></div>`).join('');
  const extras = p.extras.filter(e => !HIDDEN_EXTRAS.has(e.key));
  const printsOn = p.applications ? `<ul class="prints-list">${p.applications[loc].map(a => `<li>${esc(scrub(a))}</li>`).join('')}</ul><p class="note">${L.printsOnSource(p.applications.source.page)}</p>`
    : p.printsOn ? `<p class="prints-text">${tx(p.printsOn, loc)}</p><p class="note">${L.printsOnSource(p.printsOn.source.page)}</p>` : '';
  const plate = plates[p.id];
  const apps = appPhotos[p.id];
  const sources = p.sources.map(src => `${SHOW_BRAND ? `<span lang="en">${esc(src.file)}</span>` : L.sourcePage}, ${L.pageAbbr} ${src.pages.join(', ')}`).join('; ');
  const bed = p.family === 'uv-flatbed' && p.m?.d;
  const body = `<div class="wrap crumbs-wrap"><nav class="crumbs" aria-label="${L.breadcrumbs}"><a href="${R[loc].home}">${L.home}</a><span aria-hidden="true">/</span><a href="${R[loc].family(p.family)}">${esc(p.familyLabel[loc])}</a><span aria-hidden="true">/</span><span lang="en">${esc(p.model)}</span></nav></div>
  <section class="wrap pd-hero">
    <figure class="pd-pic${p.image.transparent ? '' : ' on-sheet'}"><img src="${img(p)}" alt="${esc(altOf(p, loc))}" width="${p.image.width}" height="${p.image.height}" fetchpriority="high"></figure>
    <div class="pd-copy">
      <p class="pd-family"><a href="${R[loc].family(p.family)}">${esc(p.familyLabel[loc])}</a>${maker ? ` · ${L.maker}: <span lang="en">${esc(maker)}</span>` : ''}</p>
      <h1 class="pd-model" lang="en">${esc(p.model)}</h1>
      ${p.variant ? `<p class="pd-variant">${tx(p.variant, loc)}</p>` : ''}
      ${p.m ? `<p class="pd-width"><span class="kind">${L.widthKind[p.m.kind]}</span><span class="big">${widthText(p.m, loc)}</span></p>` : ''}
      <p class="pd-summary">${tx(p.summary, loc)}</p>
      <p class="pd-actions"><a class="btn" href="${esc(R[loc].quote(p))}">${L.quote} ↗</a><a class="text-link" href="#teknik">${L.toSpecs} ↓</a></p>
      <p class="note">${L.quoteNote}</p>
    </div>
  </section>
  ${p.scope === 'series-catalogue' ? `<p class="wrap warn">${L.seriesWarning}</p>` : ''}
  ${tapeEl ? `<div class="wrap-wide pd-tape">${tapeEl}<p class="tape-caption">${esc(L.tapeThis(widthText(p.m, loc)))}${photoOnTape ? ' ' + esc(L.machineAtScale(fmtM(p.mw, loc))) : ''}</p></div>` : ''}
  ${bed ? `<section class="board-sec board-sec--one"><div class="wrap board-one">${bedPlan(p.m, loc, false)}<div><h2 class="sub-title">${L.boardTitle}</h2><p class="bed-verdict big ${boardFits(p.m) ? 'fits' : 'nofit'}">${boardFits(p.m) ? L.boardFits : L.boardNoFit}</p><p class="legend"><span class="lg lg-bed"></span>${L.boardLegendBed} ${widthText(p.m, loc)} <span class="lg lg-board"></span>${L.boardLegendBoard}</p></div></div></section>` : ''}
  ${printsOn ? `<section class="wrap block" aria-labelledby="po-t"><h2 id="po-t" class="sub-title">${L.printsOnTitle}</h2>${printsOn}</section>` : ''}
  ${apps ? `<section class="wrap block"><h2 class="sub-title">${L.appPhotosTitle}</h2><div class="apps">${apps.files.map(a => `<figure><img src="/plates/${a.file}" ${dims(a.file)} alt="${esc(a.alt[loc])}" loading="lazy"></figure>`).join('')}</div><p class="note">${L.appPhotosCaption(apps.page)}</p></section>` : ''}
  ${speeds}
  <section class="wrap block" id="teknik" aria-labelledby="sx-t"><h2 id="sx-t" class="sub-title">${L.specsTitle}</h2><p class="note">${L.specsNote}</p>
    <dl class="specs">${specRows}</dl>
    ${extras.length ? `<h3 class="mini-title">${L.extrasTitle}</h3><dl class="specs specs--extras">${extras.map(e => `<div><dt>${tx(e.label, loc)}</dt><dd>${tx(e.text, loc)}</dd><dd class="pg">${L.pageAbbr} ${e.source.page}</dd></div>`).join('')}</dl>` : ''}
    <p class="source-line"><strong>${L.sourceLine}:</strong> ${sources}</p>
  </section>
  ${plate ? `<section class="wrap block"><h2 class="sub-title">${L.drawingTitle}</h2><figure class="plate"><img src="/plates/${plate.file}" ${dims(plate.file)} alt="${esc(`${p.model}: ${L.drawingTitle}`)}" loading="lazy"><figcaption>${esc(L.drawingCaption(p.model, plate.page))}</figcaption></figure></section>` : ''}
  ${sib.length ? `<nav class="wrap block sib" aria-labelledby="sib-t"><h2 id="sib-t" class="sub-title">${L.sameFamily}</h2>${rail({loc, id: 'sib', cls: 'rail--sib', label: L.railSiblings, items: [...near.map(x => `<li class="sib-card rail-item"><a href="${R[loc].product(x)}"><span class="sib-pic${x.image.transparent ? '' : ' on-sheet'}" aria-hidden="true"><img src="${img(x)}" alt="" loading="lazy" width="${x.image.width}" height="${x.image.height}"></span><span class="sib-model" lang="en">${esc(x.model)}</span>${x.variant ? `<small>${tx(x.variant, loc)}</small>` : ''}<span class="sib-w">${widthText(x.m, loc)}</span></a></li>`), `<li class="sib-card sib-card--all rail-item"><a href="${R[loc].family(p.family)}"><span class="sib-model">${L.sibAllName}</span><span class="sib-w">${L.sibAllMeta(sib.length + 1)}</span><span class="fam-arrow" aria-hidden="true">→</span></a></li>`]})}</nav>` : ''}`;
  return shell({loc, title: modelLabel(p, loc), description: scrub(p.summary[loc]), path: R[loc].product(p), altPath: R[other(loc)].product(p), body, page: 'navMachines'});
}

// ---------- compare / search ----------
function comparePage(loc) {
  const L = strings[loc];
  const sorted = [...products].sort((a, b) => (a.m?.w ?? 1e9) - (b.m?.w ?? 1e9) || a.model.localeCompare(b.model));
  let lastW = null;
  const rows = sorted.map(p => {
    const anchor = p.m && p.m.w !== lastW ? ` id="w-${p.m.w}"` : '';
    if (p.m) lastW = p.m.w;
    const hay = [p.model, p.familyLabel.tr, p.familyLabel.en, scrub(p.summary[loc]), p.specs.printHeads?.text[loc], p.specs.inkType?.text[loc], p.printsOn?.[loc], ...(p.applications?.[loc] || []), maker(p)].filter(Boolean).join(' ').toLocaleLowerCase(loc === 'tr' ? 'tr-TR' : 'en-GB');
    return `<tr${anchor} data-family="${p.family}" data-hay="${esc(scrub(hay))}">
      <th scope="row"><a href="${R[loc].product(p)}" lang="en">${esc(p.model)}</a>${p.variant ? `<small>${tx(p.variant, loc)}</small>` : ''}</th>
      <td data-label="${L.colWidth}" class="c-w"><span class="c-in">${p.m ? `<span class="c-bar" style="--w:${(p.m.w / TAPE_MM).toFixed(4)}" aria-hidden="true"></span>` : ''}${widthText(p.m, loc)}</span></td>
      <td data-label="${L.colFamily}">${esc(p.familyLabel[loc])}</td>
      <td data-label="${L.colHeads}">${p.specs.printHeads ? tx(p.specs.printHeads.text, loc) : L.unknown}</td>
      <td data-label="${L.colInk}">${p.specs.inkType ? tx(p.specs.inkType.text, loc) : L.unknown}</td>
      <td data-label="${L.colSpeed}">${topSpeed(p, loc) ?? L.unknown}</td>
    </tr>`;
  }).join('');
  const body = `<section class="wrap fam-head"><h1 class="page-title">${L.compareTitle}</h1><p class="sec-lead">${L.compareLead}</p></section>
  <div class="wrap filter" data-filter hidden>
    <label class="f-search"><span>${L.searchLabel}</span><input type="search" placeholder="${esc(L.searchPlaceholder)}" autocomplete="off" data-q></label>
    <label class="f-fam"><span>${L.familyFilter}</span><select data-fam><option value="">${L.allFamilies}</option>${families.map(f => `<option value="${f.id}">${esc(f.label[loc])}</option>`).join('')}</select></label>
    <p class="f-count" aria-live="polite" data-count data-one="${esc(L.resultsCount(1))}" data-many="${esc(L.resultsCount(2).replace('2', '{n}'))}">${L.resultsCount(products.length)}</p>
  </div>
  <noscript><p class="wrap note">${L.noJs}</p></noscript>
  <div class="wrap"><table class="cmp"><thead><tr><th scope="col">${L.colModel}</th><th scope="col">${L.colWidth}</th><th scope="col">${L.colFamily}</th><th scope="col">${L.colHeads}</th><th scope="col">${L.colInk}</th><th scope="col">${L.colSpeed}</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="empty" data-empty hidden>${L.noResults}</p></div>
  <script src="/compare.js?v=${jsHash}" defer></script>`;
  return shell({loc, title: L.compareTitle, description: L.compareLead, path: R[loc].compare, altPath: R[other(loc)].compare, body, page: 'navCompare'});
}
function maker(p) { return makerName(p); }

function brandPage(loc) {
  const L = strings[loc];
  const body = `<section class="wrap fam-head brand-page"><h1 class="page-title">${L.brandTitle}</h1><p class="sec-lead">${L.brandLead}</p>
    <div class="prose"><p>${L.brandBody1}</p><p>${L.brandBody2}</p><p><a class="btn" href="${R[loc].maven}">${L.brandMaven} ↗</a></p></div></section>`;
  return shell({loc, title: L.navBrand, description: L.brandLead, path: R[loc].brand, altPath: R[other(loc)].brand, body, page: 'navBrand'});
}
function notFound() {
  const L = strings.tr;
  return shell({loc: 'tr', title: L.notFoundTitle, description: L.notFoundTitle, path: '/404', altPath: '/en/', page: '',
    body: `<section class="wrap fam-head"><h1 class="page-title">${L.notFoundTitle}</h1><p class="sec-lead">${L.notFoundText} <a href="/karsilastir/">/karsilastir/</a></p></section>
<section class="wrap fam-head" lang="en"><h2 class="page-title">${strings.en.notFoundTitle}</h2><p class="sec-lead">${strings.en.notFoundText} <a href="/en/compare/">/en/compare/</a></p></section>`});
}

// ---------- write ----------
for (const loc of ['tr', 'en']) {
  addPage(R[loc].home, homePage(loc));
  addPage(R[loc].compare, comparePage(loc));
  addPage(R[loc].brand, brandPage(loc));
  for (const f of families) addPage(R[loc].family(f.id), familyPage(f, loc));
  for (const p of products) addPage(R[loc].product(p), productPage(p, loc));
}

await rm(out, {recursive: true, force: true});
for (const [path, html] of pages) {
  const dir = resolve(out, '.' + path);
  await mkdir(dir, {recursive: true});
  await writeFile(resolve(dir, 'index.html'), html);
}
await writeFile(resolve(out, '404.html'), notFound());
await writeFile(resolve(out, 'styles.css'), css);
await cp(resolve(root, 'src/compare.js'), resolve(out, 'compare.js'));
await cp(resolve(root, 'src/rail.js'), resolve(out, 'rail.js'));
await cp(resolve(root, 'public'), out, {recursive: true});
await writeFile(resolve(out, 'site.webmanifest'), JSON.stringify({
  name: NAME, short_name: NAME, lang: 'tr', start_url: '/', display: 'browser', background_color: '#e6e3dc', theme_color: '#e6e3dc',
  icons: [{src: '/icon-192.png', sizes: '192x192', type: 'image/png'}, {src: '/icon-512.png', sizes: '512x512', type: 'image/png'}, {src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml'}],
}, null, 2));
await mkdir(resolve(out, 'img'), {recursive: true});
for (const p of products) await cp(cat(p.image.web), resolve(out, 'img', p.id + '.webp'));

// ---------- guards ----------
// 1. No prices or cost terms anywhere in the output. 2. No maker name when the switch is off.
// Currency codes are matched case-sensitively ("Try something shorter" is not TRY).
const priceRe = /(₺|\$\s?\d|€|\b(?:USD|EUR|TRY|RMB|CNY|FOB|EXW|KDV)\b|\b[Ff]iyat|\b[Pp]rices?\b)/;
const brandRe = /\b(ainkjet|lanqi|ruiyin|fayon|oric)\b/i;
let problems = [];
async function scan(dir) {
  for (const e of await readdir(dir, {withFileTypes: true})) {
    const f = resolve(dir, e.name);
    if (e.isDirectory()) await scan(f);
    else if (/\.(html|js|css)$/.test(e.name)) {
      const text = await readFile(f, 'utf8');
      const visible = text.replace(/<script[\s\S]*?<\/script>/g, '');
      const pm = visible.match(priceRe); if (pm) problems.push(`price-like "${pm[0]}" in ${f}`);
      if (!SHOW_BRAND) { const bm = text.match(brandRe); if (bm) problems.push(`maker name "${bm[0]}" in ${f}`); }
    }
  }
}
await scan(out);
if (problems.length) { console.error(problems.slice(0, 20).join('\n')); throw new Error(`${problems.length} guard failure(s)`); }
console.log(`Built ${pages.length + 1} pages (${products.length} products × 2 locales), maker names ${SHOW_BRAND ? 'shown' : 'hidden'}. Guards passed: no prices${SHOW_BRAND ? '' : ', no maker names'}.`);
