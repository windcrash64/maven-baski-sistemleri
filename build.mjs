import {readFile, mkdir, writeFile, copyFile, cp} from 'node:fs/promises';
import {resolve, basename} from 'node:path';
import { seriesPage, aboutPage, applicationPage, comparisonPage } from './brand-pages.mjs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const catalogRoot = resolve(process.argv[2] || resolve(root, 'catalog'));
const output = resolve(root, 'dist');
const catalog = JSON.parse(await readFile(resolve(catalogRoot, 'catalog.json'), 'utf8'));
const families = new Map(catalog.families.map(family => [family.id, family.tr]));
// Brand membership is curated in this repository, including when refreshing from the full corporate catalogue.
const selection = JSON.parse(await readFile(resolve(root,'catalog/catalog.json'),'utf8')).products.map(p=>p.id);
const products = selection.map(id => {
  const item = catalog.products.find(p => p.id === id);
  if (!item || item.status !== 'verified' || !item.image || !item.summary?.tr || !item.specs?.length || !families.has(item.family)) {
    throw new Error('Missing verified brand model: '+id);
  }
  return item;
});
if (!products.length) throw new Error('The brand catalogue is empty.');
const maven = new URL(process.env.MAVEN_URL || 'https://meric-baski.vercel.app/');
if (!['https:', 'http:'].includes(maven.protocol)) throw new Error('MAVEN_URL must use HTTP(S).');

const escape = input => String(input ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

await mkdir(resolve(output, 'images'), {recursive:true});
for (const item of products) {
  await copyFile(resolve(catalogRoot, 'images', basename(item.image)), resolve(output, 'images', basename(item.image)));
}

const plates = {
  'aj-2513-uv-aj-2513t-uv': {file:'aj-2513-elevations.webp', caption:'Ön ve yan görünüş'},
  'aj-1800h-aj-1800ht': {file:'aj-1800h-elevations.webp', caption:'Ön, yan ve arka görünüş'},
  'aj-1602-uv': {file:'aj-1602-detail.webp', caption:'Makine ayrıntısı'},
};
const hero = products.find(item => item.id === 'aj-2513-uv-aj-2513t-uv') ?? products[0];
const cover = hero.id === 'aj-2513-uv-aj-2513t-uv' ? plates[hero.id] : null;
const turkishNumber = new Intl.NumberFormat('tr-TR', {maximumFractionDigits: 10, useGrouping:false});
function displaySpec(spec) {
  if (['Baskı alanı', 'Baskı genişliği', 'Tabla ölçüsü', 'Baskı boyutu'].includes(spec.tr)) {
    return spec.value.replace(/(?<![\w.,])\d+(?:,\d{3})*(?:\.\d+)?(?![\w.,])/g, value =>
      turkishNumber.format(Number(value.replaceAll(',', ''))));
  }
  return spec.value.replaceAll(' | ', ' · ').replaceAll('(opt.)', '(isteğe bağlı)');
}
const mainSpec = item => item.specs.find(spec => ['Baskı alanı', 'Baskı genişliği'].includes(spec.tr)) ?? item.specs[0];

const familyLinks = products.map(item => `
    <li><a href="#${escape(item.id)}">${escape(families.get(item.family))} <span aria-hidden="true">↘</span></a></li>`).join('');
const cards = products.map(item => {
  const primary = mainSpec(item);
  const plate = plates[item.id];
  const illustration = plate ? `<figure class="technical-plate"><img src="./plates/${plate.file}" alt="${escape(item.model)} · ${plate.caption}" loading="lazy"><figcaption>${plate.caption} · Üretici broşürü, s. 2</figcaption></figure>` : '';
  const additional = item.specs.filter(spec => spec !== primary);
  return `
<article class="product" id="${escape(item.id)}" aria-labelledby="${escape(item.id)}-title">
  <div class="product-stage"><img src="./images/${escape(basename(item.image))}" alt="${escape(item.model)} baskı makinesi" loading="lazy" decoding="async"></div>
  <div class="product-copy">
    <p class="eyebrow">${escape(families.get(item.family))}</p>
    <h3 id="${escape(item.id)}-title"><a href="./modeller/${encodeURIComponent(item.id)}/">${escape(item.model)}</a></h3>
    <p class="product-summary">${escape(item.summary.tr)}</p>
    <dl class="key-spec">
      <dt>${escape(primary.tr)}</dt><dd>${escape(displaySpec(primary))}</dd>
    </dl>${additional.length ? `
    <details>
      <summary>Diğer teknik özellikler</summary>
      <dl class="spec-table">${additional.map(spec => `<div><dt>${escape(spec.tr)}</dt><dd>${escape(displaySpec(spec))}</dd></div>`).join('')}</dl>
      <p class="source">Üretici broşürü, s. ${escape(item.sources?.[0]?.page ?? item.source.page)}</p>
      ${illustration}
    </details>` : `
    <p class="source">Üretici broşürü, s. ${escape(item.source.page)}</p>`}
    <a class="series-link" href="./modeller/${encodeURIComponent(item.id)}/">Model sayfası →</a>
  </div>
</article>`;
}).join('');

const template = await readFile(resolve(root, 'template.html'), 'utf8');
const home = await readFile(resolve(root,'home.html'),'utf8');
const substitutions = {
  MAVEN: escape(maven.href),
  CARDS: cards,
  FAMILIES: familyLinks,
  HERO_ID: escape(hero.id),
  HERO_MODEL: escape(hero.model),
  COVER_CLASS: cover ? 'linework' : '',
  COVER_SRC: cover ? './plates/' + cover.file : './images/' + escape(basename(hero.image)),
  COVER_ALT: cover ? escape(hero.model + ' ön ve yan teknik görünüşü') : escape(hero.model),
  COVER_CAPTION: cover ? 'Ön ve yan görünüş · Üretici broşürü, s. 2' : escape(families.get(hero.family)),
};

const fill = (source, values) => source.replace(/\{\{([A-Z_]+)\}\}/g, (_,key) => {
  if (!(key in values)) throw new Error('Missing template field ' + key);
  return values[key];
});
async function writePage(folder,base,title,description,body) {
  const directory = resolve(output,folder);
  await mkdir(directory,{recursive:true});
  const html = fill(template,{BASE:base,MAVEN:escape(maven.href),TITLE:escape(title),DESCRIPTION:escape(description),MAIN:body,PAGE:escape(folder.split('/')[0] || 'home'),
    APPLICATION_STATE:folder==='uygulamalar'?'aria-current="page"':'', BRAND_STATE:folder==='marka'?'aria-current="page"':''});
  await writeFile(resolve(directory,'index.html'),html);
}
await writePage('','./','UV baskı makineleri','Maven’in baskı sistemleri ürün markası. Seçili makineler, uygulamalar ve teknik çizimler.',fill(home,substitutions));
await writePage('karsilastir','../','Modelleri karşılaştır','Üç UV serisinin baskı ölçüleri ve kafa seçenekleri.', comparisonPage({products,families,escape,displaySpec}));
await writePage('marka','../','Marka hakkında','Baskı Sistemleri ürün markası ve ana firma Maven.',aboutPage(maven,escape));
await writePage('uygulamalar','../','Vitrin ve mağaza grafikleri','Vitrin ve mağaza grafiği uygulamaları.',applicationPage(products.find(p=>p.id === 'aj-1602-uv')));
for(const item of products) {
  const body = seriesPage({item,family:families.get(item.family),plate:plates[item.id],photo:escape(basename(item.image)),escape,displaySpec,maven,otherProducts:products.filter(p=>p.id!==item.id)});
  await writePage('modeller/'+item.id,'../../',item.model,item.summary.tr,body);
}
await Promise.all([
  copyFile(resolve(root, 'styles.css'), resolve(output, 'styles.css')),
  copyFile(resolve(root, 'favicon.svg'), resolve(output, 'favicon.svg')),
  cp(resolve(root, 'plates'), resolve(output, 'plates'), {recursive:true}),
  cp(resolve(root, 'fonts'), resolve(output, 'fonts'), {recursive: true}),
]);
console.log('Built preview for ' + products.map(item => item.model).join(', '));
