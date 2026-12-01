# Baskı Sistemleri

Bağımsız Türkçe ürün ön izlemesi. Proje başlığı, marka ismi belirlenene kadar kullanılan bir tanımdır.

Node.js 20 veya üzeriyle `node build.mjs` komutunu çalıştırın. Statik çıktı `dist/` dizininde oluşur. `dist/index.html` dosyası tarayıcıda doğrudan açılabilir.

Varsayılan katalog yolu `catalog/` dizinidir. Farklı bir kaynaktan derlemek için katalog dizinini ilk argüman olarak verin. Derleme, katalog sırasına göre teknik bilgisi ve görseli doğrulanmış modellerden aile başına bir, toplamda en fazla üç model seçer. Görseller katalogdaki dosya adlarıyla `catalog/images/` altında yer alır.

Vercel deposu için kaynak dosyaları ve seçili katalog görsellerini birlikte yükleyin. `MAVEN_URL` ortam değişkeni kurumsal site bağlantısını günceller.
