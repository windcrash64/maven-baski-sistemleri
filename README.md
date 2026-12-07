# Baskı Sistemleri

Maven’in makine markasının sitesi. Türkçe `/`, İngilizce `/en/`. Makineler baskı enine göre tek bir sarı şerit (metre) üzerinde dizilir; konsept `docs/concept.md`, tasarım kararları `docs/design/`.

## Çalıştırma

```sh
node build.mjs          # dist/ oluşur (Node 20+, bağımlılık yok)
```

Vercel aynı komutu çalıştırır (`vercel.json`), çıktı `dist/`. 72 ürün × 2 dil = 144 ürün sayfası; aile, karşılaştırma, marka ve 404 ile toplam 173 sayfa.

## Katalog

Teknik veriler bu depoda yazılmaz. Maven kurumsal sitesiyle ortak katalogdan kopyalanır:

```sh
node scripts/sync-catalogue.mjs --repo ../meric-baski --ref overnight/2026-12-07-meric-baski
# veya bir klasörden:
node scripts/sync-catalogue.mjs --from ../meric-baski/catalogue
```

`--repo` dosyaları `git show` ile okur, diğer deponun çalışma alanına dokunmaz. `catalogue/SYNC.json` kaynak commit’i yazar. Kopya commit’lenir; değer düzeltmesi kaynak katalogda yapılıp yeniden senkronlanır.

## Üretici adı anahtarı

`catalogue/config.json` → `showManufacturerBrand`. `false` olduğunda hiçbir sayfa, özet, alt metin ya da kaynak satırı üretici adı göstermez (özetlerdeki adlar build sırasında temizlenir, kaynak satırı “Üretici föyü, s. N” olur). Denemek için config’i değiştirmeden: `SHOW_BRAND=0 node build.mjs`.

## Build’in kendi kontrolleri

- İki dilin metin anahtarları aynı değilse build durur (`src/strings.mjs`).
- Çıktıda fiyat ya da para birimi izi (₺, $, €, USD, EUR, TRY, fiyat, price, FOB…) varsa build durur.
- Üretici adı kapalıyken çıktıda Ainkjet/LANQI/RUIYIN/Fayon/ORIC geçerse build durur.

## Neden Astro değil

Site tek bir JSON kataloğundan üretilen statik sayfalar; bileşen çatısı, istemci tarafı yönlendirme ya da görsel işleme gerekmiyor. Sıfır bağımlılıklı `build.mjs` (~450 satır) `npm install` olmadan Vercel’de çalışır ve kurumsal sitenin Astro sürümünden bağımsız kalır. Katalog ortak olduğu için iki sitenin aynı çatıyı kullanması gerekmiyor.

## Marka adı, paylaşım görseli, ikonlar

Ad ve alan adı henüz kesin değil (Nalba’nın kararı). İkisi de yalnız `site.json`’da: `name` her sayfaya, başlığa, `site.webmanifest`’e ve OG etiketlerine build sırasında yazılır; `url` doluysa OG ve hreflang adresleri ondan, boşsa Vercel’in deployment adresinden (`VERCEL_URL`) üretilir. Ad değişince görselleri yeniden çizin:

```sh
PLAYWRIGHT_DIR=<playwright kurulu klasör> node scripts/brand-assets.mjs
```

Bu, sitenin kendi yazı tipi ve şerit motifiyle `public/og.png`, `og-en.png` (1200×630), `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` dosyalarını yazar. Şeritteki çizgiler katalogdaki baskı enleri; üretilmiş görsel yok.

## Canlı test döngüsü

`scripts/live-test/`: yerel sunucu (Vercel’in `trailingSlash` ve 404 davranışı), 3 genişlikte tam tarama, akışlar, klavye odağı, axe, ekran görüntüleri, OG/manifest kontrolü ve Lighthouse. Kullanım `flows.mjs`’in başında; son rapor `docs/overnight-2026-12-07/live-test-report.md`.

## Görseller

Ürün fotoğrafları yalnızca katalogdaki broşür görselleridir (`catalogue/images/`). `public/plates/` içinde aralık sitesinden kalan dört gerçek broşür görseli var: AJ-2513 ve AJ-1800H ölçülü çizimleri, AJ-1602 UV uygulama fotoğrafları (hepsi ilgili broşürün 2. sayfası). Üretilmiş görsel kullanılmaz.

Yazı tipleri: Archivo (genişlik ekseni 62–125 dahil, `@fontsource-variable/archivo` 5.3.1’den, OFL) ve IBM Plex Mono 400 (OFL).
