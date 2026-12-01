import {readFile, mkdir, writeFile, copyFile} from 'node:fs/promises';
import {resolve, basename} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const catalogRoot = resolve(process.argv[2] || resolve(root, 'catalog'));
const output = resolve(root, 'dist');
const catalog = JSON.parse(await readFile(resolve(catalogRoot, 'catalog.json'), 'utf8'));
const families = new Map(catalog.families.map(family => [family.id, family.tr]));
const visible = catalog.products.filter(item => item.status === 'verified' && item.image && item.summary?.tr && item.specs?.length);
const products = [];
for (const family of families.keys()) {
  const item = visible.find(item => item.family === family);
  if (item) products.push(item);
  if (products.length === 3) break;
}
if (!products.length) throw new Error('No verified, illustrated catalog entries found.');
const maven = new URL(process.env.MAVEN_URL || 'https://meric-baski.vercel.app/');
if (!['https:', 'http:'].includes(maven.protocol)) throw new Error('MAVEN_URL must use HTTP(S).');

const escape = input => String(input ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

await mkdir(resolve(output, 'images'), {recursive:true});
for (const item of products) {
  await copyFile(resolve(catalogRoot, 'images', basename(item.image)), resolve(output, 'images', basename(item.image)));
}

const hero = products[0];
const cards = products.map((item, index) => `
<article class="product">
  <div class="product-copy">
    <p class="eyebrow">${escape(families.get(item.family))}</p>
    <h3>${escape(item.model)}</h3>
    <p class="summary">${escape(item.summary.tr)}</p>
    <details${index === 0 ? ' open' : ''}>
      <summary>Teknik özellikler</summary>
      <dl>${item.specs.map(spec => `<div><dt>${escape(spec.tr)}</dt><dd>${escape(spec.value)}</dd></div>`).join('')}</dl>
      <p class="source">${escape(item.model)} ürün broşürü · s. ${escape(item.source.page)}</p>
    </details>
  </div>
  <figure><img src="./images/${escape(basename(item.image))}" alt="${escape(item.model)}" loading="lazy" decoding="async"></figure>
</article>`).join('');

const template = await readFile(resolve(root, 'template.html'), 'utf8');
await writeFile(resolve(output, 'index.html'), template.replace(/\{\{(MAVEN|CARDS|HERO_IMAGE|HERO_MODEL)\}\}/g, (_, key) => ({
  MAVEN: escape(maven.href), CARDS: cards, HERO_IMAGE: escape(basename(hero.image)), HERO_MODEL: escape(hero.model)
})[key]));
await copyFile(resolve(root, 'styles.css'), resolve(output, 'styles.css'));
console.log('Built preview for ' + products.map(item => item.model).join(', '));
