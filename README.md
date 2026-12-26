# Rusya Rehberi

Moskova ve St. Petersburg için internetsiz çalışan, ana ekrana eklenen bir gezi rehberi.
Fotoğraf telefonda, tarayıcının içinde tanınır; hiçbir fotoğraf ya da adres dışarı gönderilmez.

- `docs/`: yayınlanan uygulama (GitHub Pages)
- `src/`: kaynak metinler, uygulama kodu ve hazırlama betikleri. `src/data` içindeki dosyalar `/tmp/w` ve `/tmp/gld` altına konunca `build.py` çalışır; model için önce `conv.py` ve `export.py` gerekir.

Uygulama kodunu, ek yerleri (`src/yerler.json`) veya harita paketlerini değiştirince `python3 src/yenile.py` yeterlidir; fotoğraf ve model kaynakları gerekmez.
Harita paketleri `pmtiles extract` ile, en fazla 15. yakınlaştırma düzeyinde kesilir: Moskova `37.50,55.66,37.70,55.85`, Petersburg `30.17,59.85,30.42,59.99`, Puşkin `30.36,59.69,30.45,59.74`.
Tarayıcı testi: `python3 src/e2e_harita.py` (gerekirse `CHROMIUM=/yol/chrome`).

"Bugün" ekranında sıradaki durağı seçen kuralın testi: `node src/bugun_test.mjs`.

Metro ekranı: yol bulma `src/app/metro.js`, ekran `src/app/yol.js`. Yerlerden istasyonlara yürüme mesafeleri `src/metro_yuru.py` ile bir kez hesaplanır (`src/metro_yuru.json`); yer ekleyince yeniden çalıştırılır. Testler: `node src/metro_test.mjs` ve `python3 src/e2e_metro.py`.

Ek yerlere fotoğraf ve tanıma verisi `src/yer_foto.py` ile bir kez eklenir (seçimler: `src/yer_foto_secim.json`), ardından `yenile.py` çalışır.

Müzelerin öne çıkan eserleri `src/eserler.json` dosyasındadır; salon ve anlatımı değiştirince `yenile.py` yeterlidir. Eser fotoğrafları `src/eser_foto.py` ile eklenir (seçimler, sahipler ve lisanslar: `src/eser_foto_secim.json`), ardından `yenile.py` çalışır. Fotoğrafla tanıma eserleri kapsamaz.

Tanımanın "eminim / emin değilim" kararı, rehberde olmayan yerlerin parmak izleri ve yeni referans fotoğraflar `src/tani.py` ile hesaplanır (veri: `src/data/tani.npz`, fotoğraf içermez). `python3 src/tani.py` yalnızca ölçer, `--write` sonucu `docs/` içine yazar; ardından `yenile.py` çalışır. Uygulanmış bir `docs/` üzerinde yeniden çalışmaz.

## Kişisel plan
Gezi planı bu depoda ve sitede bulunmaz. Uygulamadaki "Plan yükle" düğmesiyle seçilen dosya yalnızca telefonda saklanır. Plan dosyalarını ve yedekleri depoya eklemeyin.
Duraklar arası yürüyüş yolları `src/rota.py` ile bilgisayarda hesaplanır ve yalnızca plan dosyasının içine yazılır; duraklar bir rota servisine gönderilmez. Girdi, Overture Maps `transportation/segment` verisinin şehir kesitleridir.

## Kaynaklar ve lisanslar
- Sokak haritası ve ek yerlerin konumları: © OpenStreetMap katkıcıları (ODbL), Protomaps karolarıyla
- Yürüyüş yolları: Overture Maps, OpenStreetMap verisiyle (ODbL)
- Leaflet (BSD-2), protomaps-leaflet ve PMTiles (BSD-3)
- Fotoğraflar: Wikimedia Commons (Google Landmarks Dataset v2 üzerinden). Her fotoğrafın sahibi ve lisansı uygulamadaki "Fotoğraf kaynakları" sayfasındadır.
- Müze eserlerinin fotoğrafları: Wikimedia Commons ve Flickr (Open Images üzerinden, CC BY 2.0)
- Tanıma için ek örnekler: Google Landmarks Dataset v2 ve Open Images (Flickr, CC BY 2.0). Bu fotoğrafların kendisi uygulamada yoktur, yalnızca sayısal parmak izleri kullanılır.
- Tanıma modeli: OpenCLIP ViT-B/16, LAION-400M (MIT)
- ONNX Runtime Web (MIT)
- Metro istasyonlarının temel verisi: npm `metrostations` 6.0.0 (MIT), 24 Aralık 2026 itibarıyla elle güncellendi (`src/metro.py`)
