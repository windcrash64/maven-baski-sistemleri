// Draws the share images and icons from site.json + the catalogue, with the site's own fonts and tape motif.
// No generated imagery: it is the wordmark, the tape and one stem per catalogue print width.
//
//   node scripts/brand-assets.mjs
//
// Needs Playwright with Chromium (not a site dependency; the build stays dependency-free).
// If it is not installed here, point PLAYWRIGHT_DIR at a folder that has it, e.g.
//   PLAYWRIGHT_DIR=C:/work/system/tools node scripts/brand-assets.mjs
// Writes public/og.png, public/og-en.png, public/favicon.ico, public/apple-touch-icon.png,
// public/icon-192.png, public/icon-512.png. Run it again after changing the name in site.json.
import {readFile, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(process.env.PLAYWRIGHT_DIR ? resolve(process.env.PLAYWRIGHT_DIR, 'package.json') : resolve(root, 'package.json'));
const {chromium} = req('playwright');
const json = async p => JSON.parse(await readFile(resolve(root, p), 'utf8'));
const site = await json('site.json');
const families = (await json('catalogue/families.json')).families;

// Same placement rule as build.mjs measure(): flatbeds by bed length, otherwise print width, then media width.
const num = v => typeof v === 'number' ? v : typeof v === 'string' ? Number((v.match(/(\d+(?:\.\d+)?)\s*$/) || v.match(/(\d+)/) || [])[1]) || null : null;
const area = v => { const m = typeof v === 'string' && v.match(/(\d+)\s*[x×]\s*(\d+)/); return m ? Math.max(+m[1], +m[2]) : null; };
const widths = []; let count = 0;
for (const f of families) for (const p of (await json('catalogue/' + f.file)).products) {
  count++;
  const s = p.specs, bedFirst = ['uv-flatbed', 'cutting-table', 'dtf-accessory'].includes(p.family);
  const w = (bedFirst && area(s.printArea?.value)) || num(s.printWidth?.value) || area(s.printArea?.value) || num(s.mediaWidth?.value);
  if (w) widths.push(w);
}
const groups = Object.entries(widths.reduce((a, w) => (a[w] = (a[w] || 0) + 1, a), {})).map(([w, n]) => [+w, n]).sort((a, b) => a[0] - b[0]);
const TAPE = 5400, max = Math.max(...groups.map(g => g[1]));
const fmt = (mm, loc) => (mm / 1000).toLocaleString(loc === 'tr' ? 'tr-TR' : 'en-GB', {minimumFractionDigits: 2}) + ' m';

// Inlined as data: URLs; a page set with setContent() cannot load file:// fonts.
const fontData = {};
for (const f of ['archivo-latin-wdth-normal.woff2', 'archivo-latin-ext-wdth-normal.woff2', 'ibm-plex-mono-400.woff2']) fontData[f] = 'data:font/woff2;base64,' + (await readFile(resolve(root, 'public/fonts', f))).toString('base64');
const font = f => fontData[f];
const css = `
@font-face{font-family:Archivo;src:url("${font('archivo-latin-wdth-normal.woff2')}") format("woff2");font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Archivo;src:url("${font('archivo-latin-ext-wdth-normal.woff2')}") format("woff2");font-weight:100 900;font-stretch:62% 125%;unicode-range:U+0100-02BA}
@font-face{font-family:Plex;src:url("${font('ibm-plex-mono-400.woff2')}") format("woff2")}
*{margin:0;box-sizing:border-box}html,body{width:1200px;height:630px;overflow:hidden}
body{background:#e6e3dc;color:#14130f;font-family:Archivo,sans-serif;position:relative;-webkit-font-smoothing:antialiased}
.top{position:absolute;left:64px;top:56px;display:flex;align-items:center;gap:14px;font-size:22px;color:#4f4d46}
.mark{width:58px;height:22px;background:#ffcc00 repeating-linear-gradient(to right,#14130f 0 2px,transparent 2px 8px) top/100% 55% no-repeat}
h1{position:absolute;left:58px;top:104px;font-stretch:62%;font-weight:800;font-size:178px;line-height:.86;letter-spacing:-.01em}
.q{position:absolute;left:64px;top:282px;font-size:34px;font-weight:600;font-stretch:80%}
.n{position:absolute;left:64px;top:330px;font:400 21px/1.3 Plex,monospace;color:#4f4d46}
.tape{position:absolute;left:0;right:0;top:420px;height:64px;background:#ffcc00;
 background-image:repeating-linear-gradient(to right,#14130f 0 3px,transparent 3px calc(100%/5.4)),repeating-linear-gradient(to right,#14130f 0 2px,transparent 2px calc(100%/10.8)),repeating-linear-gradient(to right,#14130f 0 1px,transparent 1px calc(100%/54));
 background-size:100% 62%,100% 40%,100% 20%;background-repeat:no-repeat}
.num{position:absolute;bottom:6px;font:400 20px/1 Plex,monospace;padding-left:6px}
.stem{position:absolute;top:484px;width:3px;background:#14130f}
`;
function og(loc) {
  const tr = loc === 'tr';
  const nums = [0, 1, 2, 3, 4, 5].map(m => `<span class="num" style="left:${m * 1000 / TAPE * 100}%">${m}</span>`).join('') + `<span class="num" style="right:10px">m</span>`;
  const stems = groups.map(([w, n]) => `<span class="stem" style="left:calc(${w / TAPE * 100}% - 1.5px);height:${Math.round(22 + 96 * n / max)}px"></span>`).join('');
  return `<!doctype html><html lang="${loc}"><meta charset="utf-8"><style>${css}</style><body>
<div class="top"><span class="mark"></span>${tr ? 'Maven’in makine markası' : 'A machine brand of Maven'}</div>
<h1>${site.name}</h1>
<p class="q">${tr ? 'Kaç metre basıyorsunuz?' : 'How wide do you print?'}</p>
<p class="n">${tr ? `${widths.length} makine, baskı enine göre: ${fmt(groups[0][0], loc)} – ${fmt(groups.at(-1)[0], loc)}` : `${widths.length} machines by print width: ${fmt(groups[0][0], loc)} – ${fmt(groups.at(-1)[0], loc)}`}</p>
<div class="tape">${nums}</div>${stems}</body></html>`;
}
// Full-bleed icon (iOS and Android mask the corners themselves); same drawing as public/favicon.svg.
const icon = size => `<!doctype html><style>html,body{margin:0;width:${size}px;height:${size}px;overflow:hidden}</style>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}"><rect width="32" height="32" fill="#14130f"/><rect x="3" y="11" width="26" height="10" fill="#ffcc00"/><path d="M6 11v6M11 11v4M16 11v6M21 11v4M26 11v6" stroke="#14130f" stroke-width="1.6"/></svg>`;

const browser = await chromium.launch();
const shot = async (html, w, h, file) => {
  const page = await browser.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 1});
  await page.setContent(html, {waitUntil: 'load'}); await page.evaluate(() => document.fonts.ready);
  const buf = await page.screenshot({type: 'png'}); await page.close();
  if (file) await writeFile(resolve(root, 'public', file), buf);
  return buf;
};
await shot(og('tr'), 1200, 630, 'og.png');
await shot(og('en'), 1200, 630, 'og-en.png');
await shot(icon(180), 180, 180, 'apple-touch-icon.png');
await shot(icon(192), 192, 192, 'icon-192.png');
await shot(icon(512), 512, 512, 'icon-512.png');
// favicon.ico: 16 and 32 px PNGs in an ICO container (PNG-in-ICO is valid since Windows Vista).
const pngs = [await shot(icon(16), 16, 16), await shot(icon(32), 32, 32)];
const head = Buffer.alloc(6 + 16 * pngs.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
let offset = head.length;
pngs.forEach((b, i) => { const s = [16, 32][i], e = 6 + 16 * i; head.writeUInt8(s, e); head.writeUInt8(s, e + 1); head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(b.length, e + 8); head.writeUInt32LE(offset, e + 12); offset += b.length; });
await writeFile(resolve(root, 'public', 'favicon.ico'), Buffer.concat([head, ...pngs]));
await browser.close();
console.log(`Wrote og.png, og-en.png, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png for "${site.name}" (${count} machines, ${groups.length} widths).`);
