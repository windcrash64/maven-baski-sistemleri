const familyNotes = {
  'uv-flatbed': 'Levha ve rijit parçalar sabit tabla üzerinde konumlanır. İş ölçüsünü baskı alanıyla, parça yüksekliğini seçilen konfigürasyonla karşılaştırın.',
  'uv-roll': 'Esnek malzeme baskı ünitesine rulodan beslenir. Vitrin folyosu veya mağaza grafiğinde kullanılabilir baskı enini tasarımın en geniş noktasıyla karşılaştırın.',
  'uv-hybrid': 'Hibrit düzende rulo ve levha aynı baskı hattında ilerler. Rijit malzeme için giriş ve çıkışta gereken taşıma alanını hesaba katın.',
};

export function seriesPage({item,family,plate,photo,escape,displaySpec,maven,otherProducts}) {
  const model = escape(item.model);
  const quote = new URL('teklif-al/',maven);
  quote.searchParams.set('model',item.id);
  return `<div class="wrap inner-page">
    <nav class="crumb" aria-label="Sayfa yolu"><a href="../../#modeller">Modeller</a><span>/</span>${escape(family)}</nav>
    <header class="series-head"><h1>${model}</h1><p>${escape(item.summary.tr)}</p></header>
    <section class="series-intro"><figure class="product-stage"><img src="../../images/${photo}" alt="${model} baskı makinesi"></figure>
      <div><h2>Teknik özellikler</h2><dl class="spec-table">${item.specs.map(s=>`<div><dt>${escape(s.tr)}</dt><dd>${escape(displaySpec(s))}</dd></div>`).join('')}</dl>
      <a class="series-link" href="${escape(quote.href)}">Maven’de teklif talebi hazırla ↗</a></div></section>
    <section class="reading"><div><h2>Malzeme ve iş akışı</h2><p>${escape(familyNotes[item.family] ?? item.summary.tr)}</p></div>
    ${plate?`<figure class="technical-plate"><a href="../../plates/${plate.file}"><img loading="lazy" src="../../plates/${plate.file}" alt="${model}, ${plate.caption}"></a><figcaption>${plate.caption} · ${model} üretici broşürü, s. 2</figcaption></figure>`:''}</section>
    <nav class="series-next" aria-label="Diğer seriler"><h2>Diğer modeller</h2>${otherProducts.map(p=>`<a href="../${encodeURIComponent(p.id)}/">${escape(p.model)} →</a>`).join('')}</nav>
  </div>`;
}

export function aboutPage(maven,escape) {
  return `<article class="wrap inner-page">
    <header class="series-head"><h1>Marka hakkında</h1><p>Baskı Sistemleri, Maven’in dijital baskı alanındaki ürün markasıdır.</p></header>
    <section class="reading"><h2>Ürün kapsamı</h2><div><p>Üç UV baskı sistemi üzerinden düz tabla, rulo ve hibrit baskı yöntemlerini inceleyebilirsiniz. Her model kendi makine fotoğrafı, baskı ölçüleri ve üretici broşüründen alınan teknik bilgilerle sunulur.</p><a class="series-link" href="../#modeller">Modelleri incele →</a></div></section>
    <section class="reading"><h2>Maven ile bağlantı</h2><div><p>Maven ana firmadır. Daha geniş makine kataloğu, mürekkep ve sarf bilgileri, teknik servis ve teklif hazırlama kurumsal sitede yer alır. Buradaki bir modelden teklif sayfasına geçtiğinizde model seçiminiz korunur.</p><a class="series-link" href="${escape(new URL('kurumsal/',maven).href)}">Maven hakkında ↗</a></div></section>
  </article>`;
}

export function applicationPage(rollModel) {
  return `<article class="wrap inner-page">
    <header class="series-head"><h1>Vitrin ve mağaza grafikleri</h1><p>Cam cephede grafik ve mağaza içinde yönlendirme, rulo baskının iki kullanım alanıdır. Görseller AJ-1602 UV üretici broşüründeki uygulama örnekleridir.</p></header>
    <div class="application-spreads">
      <figure><img src="../plates/vitrin-folyosu.webp" alt="Cam kapı ve vitrin boyunca uzanan renkli grafik"><figcaption><h2>Vitrin folyosu</h2><p>Cam paneller arasındaki birleşim ve kapı açıklığı, görselin parçalara nasıl ayrılacağını belirler.</p></figcaption></figure>
      <figure><img src="../plates/magaza-grafigi.webp" alt="Mağazanın iç mekânında kullanılan renkli yüzey grafikleri"><figcaption><h2>Mağaza içi grafik</h2><p>Görüş mesafesi, kaplanacak yüzey ve aydınlatma, numunenin değerlendirileceği koşullardır.</p></figcaption></figure>
    </div><small class="source">AJ-1602 UV · Üretici broşürü, s. 2</small>
    ${rollModel ? `<div><a class="series-link" href="../modeller/${encodeURIComponent(rollModel.id)}/">AJ-1602 UV modelini incele →</a></div>` : ''}
  </article>`;
}

export function comparisonPage({products,families,escape,displaySpec}) {
  const fields = ['Baskı alanı','Baskı genişliği','Baskı kafası','Malzeme kalınlığı','Mürekkep'];
  const rows = fields.map(field => {
    const cells = products.map(p => {
      const spec = p.specs.find(s=>s.tr === field);
      const fallback = field === 'Baskı genişliği' && p.family === 'uv-flatbed' ? 'Tabla ölçüsüne bakın' :
        field === 'Baskı alanı' && p.family === 'uv-roll' ? 'Rulo besleme' : 'Katalog kaydında yok';
      return `<td><small>${escape(p.model)}</small>${spec ? escape(displaySpec(spec)) : '<span class="unspecified">'+fallback+'</span>'}</td>`;
    });
    return `<tr><th scope="row">${field}</th>${cells.join('')}</tr>`;
  });
  return `<article class="wrap inner-page compare-page">
    <header class="series-head"><h1>Modelleri karşılaştır</h1><p>Tabla ölçüsü levhanın iki kenarını, baskı genişliği ruloda kullanılabilir eni gösterir. Değerler seçili üç serinin üretici broşürlerinden alınmıştır.</p></header>
    <div class="compare-models">${products.map(p=>`<a href="../modeller/${encodeURIComponent(p.id)}/"><img src="../images/${escape(p.image.split('/').at(-1))}" alt="" width="260" height="120"><small>${escape(families.get(p.family))}</small><strong>${escape(p.model)} ↗</strong></a>`).join('')}</div>
    <table class="compare-table"><caption>Broşürlerde belirtilen konfigürasyonlar</caption><thead><tr><th scope="col">Teknik özellik</th>${products.map(p=>`<th scope="col">${escape(p.model)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>
  </article>`;
}
