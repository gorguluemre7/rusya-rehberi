# Rusya Rehberi

Moskova ve St. Petersburg için internetsiz çalışan, ana ekrana eklenen bir gezi rehberi.
Fotoğraf telefonda, tarayıcının içinde tanınır; hiçbir fotoğraf ya da adres dışarı gönderilmez.

- `docs/`: yayınlanan uygulama (GitHub Pages)
- `src/`: kaynak metinler, uygulama kodu ve hazırlama betikleri. `src/data` içindeki dosyalar `/tmp/w` ve `/tmp/gld` altına konunca `build.py` çalışır; model için önce `conv.py` ve `export.py` gerekir.

## Kaynaklar ve lisanslar
- Fotoğraflar: Wikimedia Commons (Google Landmarks Dataset v2 üzerinden). Her fotoğrafın sahibi ve lisansı uygulamadaki "Fotoğraf kaynakları" sayfasındadır.
- Tanıma modeli: OpenCLIP ViT-B/16, LAION-400M (MIT)
- ONNX Runtime Web (MIT)
- Metro istasyonlarının temel verisi: npm `metrostations` 6.0.0 (MIT), 24 Aralık 2026 itibarıyla elle güncellendi (`src/metro.py`)
