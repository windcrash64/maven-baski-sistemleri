// OG image, manifest and icons: reachable, right size, name matches site.json
import {readFile} from 'node:fs/promises';
const base = process.argv[2]; const site = JSON.parse(await readFile(new URL('../../site.json', import.meta.url), 'utf8'));
const out = [];
const png = async p => { const r = await fetch(base + p); const b = Buffer.from(await r.arrayBuffer()); return {status: r.status, w: b.readUInt32BE(16), h: b.readUInt32BE(20)}; };
for (const [p, w, h] of [['/og.png', 1200, 630], ['/og-en.png', 1200, 630], ['/apple-touch-icon.png', 180, 180], ['/icon-192.png', 192, 192], ['/icon-512.png', 512, 512]]) { const r = await png(p); out.push([p, r.status === 200 && r.w === w && r.h === h, `${r.status} ${r.w}x${r.h}`]); }
const ico = await fetch(base + '/favicon.ico'); const ib = Buffer.from(await ico.arrayBuffer()); out.push(['/favicon.ico', ico.status === 200 && ib.readUInt16LE(2) === 1, `${ico.status} ${ib.readUInt16LE(4)} images`]);
const m = await (await fetch(base + '/site.webmanifest')).json(); out.push(['manifest name = site.json', m.name === site.name, m.name]);
const html = await (await fetch(base + '/en/')).text();
for (const k of ['og:image', 'og:title', 'twitter:card', 'rel="manifest"', 'apple-touch-icon']) out.push([`/en/ head has ${k}`, html.includes(k), '']);
for (const [n, ok, d] of out) console.log(ok ? 'PASS' : 'FAIL', n, d);
