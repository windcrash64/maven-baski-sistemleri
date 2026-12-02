# Baskı Sistemleri

Maven ana firmasına bağlı bağımsız Türkçe ürün markası sitesi. Proje başlığı, marka ismi belirlenene kadar kullanılan bir tanımdır.

Node.js 20 veya üzeriyle `node build.mjs` komutunu çalıştırın. Statik çıktı `dist/` dizininde oluşur. `dist/` dizinini bir statik web sunucusuyla açın.

Varsayılan katalog yolu `catalog/` dizinidir. Farklı bir kaynaktan derlemek için katalog dizinini ilk argüman olarak verin. Alt markanın kapsamını bu depodaki catalog/catalog.json ürün kimlikleri belirler. Harici bir katalog verilirse aynı modeller oradan okunur. Eksik veya doğrulanmamış bir model derlemeyi durdurur. Görseller katalogdaki dosya adlarıyla `catalog/images/` altında yer alır.

Vercel deposu için kaynak dosyaları ve seçili katalog görsellerini birlikte yükleyin. `MAVEN_URL` ortam değişkeni kurumsal site bağlantısını günceller.

Ana görsel bu site için üretilmiş rulo ve levha malzeme etüdüdür. Teknik bölümde AJ-2513 UV / AJ-2513T UV broşürünün ikinci sayfasındaki ön ve yan görünüşler kullanılır. Çizginin beyaz olarak gösterildiği petrol mavisi zemin bir sunum kararıdır. Teknik özelliklerin altında özgün açık zeminli çizim okunur. Hibrit modelin üç görünüşü ve rulodan ruloya modelin mekanizma fotoğrafı da kendi broşürlerinin ikinci sayfasından alınmıştır. Ürün fotoğrafları ve ölçüler ayrı tutulur. Katalog JavaScript gerektirmez.

Marka sitesinde üç model adresi, karşılaştırma, uygulama sayfası ve marka hakkında sayfası bulunur. Teklif bağlantıları model seçimini Maven’e taşır. Ürün sahibi veya üretici olarak üçüncü taraf model kodları yeniden adlandırılmaz.

## Görsel üretim

Markanın ana görseli Blender 5.1 ile kurulan sahneden gelir. Kamera, ışık, malzeme geometrisi ve yüzey deseni `studio/material-study.py` içindedir. Blender’ın arka planda çalışan Cycles motoru ile tekrar üretmek için:

```sh
blender -b --factory-startup --python-exit-code 1 -P studio/material-study.py -- plates/material-study.webp 1500
blender -b --factory-startup --python-exit-code 1 -P studio/material-study.py -- plates/material-study-mobile.webp 720
```

Web sitesi hazır WebP dosyalarını sunar. Blender yalnız tasarım aşamasında kullanılır. Model ve uygulama görselleri gerçek broşür kaynaklarıyla eşleşir. Tasarım ilkeleri ve iki sitenin ortak mobil kontrol komutu Maven deposunda yer alır.
