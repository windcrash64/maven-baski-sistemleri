import {readFile, mkdir, writeFile, copyFile, cp} from 'node:fs/promises';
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

const hero = products.find(item => item.family === 'uv-roll') ?? products[0];
const turkishNumber = new Intl.NumberFormat('tr-TR', {maximumFractionDigits: 10});
function displaySpec(spec) {
  if (['Baskı alanı', 'Baskı genişliği', 'Tabla ölçüsü', 'Baskı boyutu'].includes(spec.tr)) {
    return spec.value.replace(/(?<![\w.,])\d+(?:,\d{3})*(?:\.\d+)?(?![\w.,])/g, value =>
      turkishNumber.format(Number(value.replaceAll(',', ''))));
  }
  return spec.value.replaceAll(' | ', ' · ').replaceAll('(opt.)', '(isteğe bağlı)');
}
const mainSpec = item => item.specs.find(spec => ['Baskı alanı', 'Baskı genişliği'].includes(spec.tr)) ?? item.specs[0];
const heroSpec = mainSpec(hero);
const familyLinks = products.map(item => `
    <li><a href="#${escape(item.id)}">${escape(families.get(item.family))} <span aria-hidden="true">↘</span></a></li>`).join('');
const cards = products.map(item => {
  const primary = mainSpec(item);
  const additional = item.specs.filter(spec => spec !== primary);
  return `
<article class="product" id="${escape(item.id)}" aria-labelledby="${escape(item.id)}-title">
  <div class="product-stage"><img src="./images/${escape(basename(item.image))}" alt="${escape(item.model)} baskı makinesi" loading="lazy" decoding="async"></div>
  <div class="product-copy">
    <p class="eyebrow">${escape(families.get(item.family))}</p>
    <h3 id="${escape(item.id)}-title">${escape(item.model)}</h3>
    <p class="product-summary">${escape(item.summary.tr)}</p>
    <dl class="key-spec">
      <dt>${escape(primary.tr)}</dt><dd>${escape(displaySpec(primary))}</dd>
    </dl>${additional.length ? `
    <details>
      <summary>Diğer teknik özellikler</summary>
      <dl class="spec-table">${additional.map(spec => `<div><dt>${escape(spec.tr)}</dt><dd>${escape(displaySpec(spec))}</dd></div>`).join('')}</dl>
      <p class="source">Üretici broşürü, s. ${escape(item.source.page)}</p>
    </details>` : `
    <p class="source">Üretici broşürü, s. ${escape(item.source.page)}</p>`}
  </div>
</article>`;
}).join('');

const template = await readFile(resolve(root, 'template.html'), 'utf8');
const substitutions = {
  MAVEN: escape(maven.href),
  CARDS: cards,
  FAMILIES: familyLinks,
  HERO_ID: escape(hero.id),
  HERO_IMAGE: escape(basename(hero.image)),
  HERO_MODEL: escape(hero.model),
  HERO_FAMILY: escape(families.get(hero.family)),
  HERO_SPEC_LABEL: escape(heroSpec.tr),
  HERO_SPEC_VALUE: escape(displaySpec(heroSpec)),
};

await Promise.all([
  writeFile(resolve(output, 'index.html'), template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => substitutions[key])),
  copyFile(resolve(root, 'styles.css'), resolve(output, 'styles.css')),
  copyFile(resolve(root, 'favicon.svg'), resolve(output, 'favicon.svg')),
  cp(resolve(root, 'fonts'), resolve(output, 'fonts'), {recursive: true}),
]);
console.log('Built preview for ' + products.map(item => item.model).join(', '));
