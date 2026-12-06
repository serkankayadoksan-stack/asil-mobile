# Eon Finans 23.10.4 — düzeltme paketi

23.10.3 incelemesinde bulunan eksiklerin düzeltmeleri bu sürümde. Ayrıntı: DEGISIKLIKLER_23.10.4.md. Uygulama kimliği: com.eon.finans; versionCode: 231005. Aşil burada Eon Finans içindeki modüldür, ayrı Aşil Pro uygulaması değildir.

## İçerik
- app/src/main/java: Android açılış, izinler, yerel WebView ve Vosk mikrofon işçisi.
- app/src/main/assets/finance: finans arayüzü, abonelik akışı, yerel M1 işçisi, JS bağlantısı ve service worker.
- Android manifesti, Gradle ayarları ve sarmalayıcı, sentetik testler.
- CLAUDE_INCELEME.md: inceleme isteği ile doğrulanmış ve açık noktalar.
- İmza anahtarı, şifre, kullanıcının finans kayıtları, müşteri verisi ve görüntüler yok.

## İnceleme / derleme
Kod incelemesi ve `npm test` için model ağırlıkları gerekmez. Arşivi küçük tutmak için model ağırlıkları, büyük ikili çalışma zamanı dosyaları ve görseller ayrı tutuldu. Bunların tam listesi ve SHA-256 değerleri omitted-assets.json dosyasında.

APK derlemek için orijinal 23.10.3 test APK’sını [Drive’dan](https://drive.google.com/file/d/1tmcy2niH0tu1M9rbPEIrIQy0ih1UnoTU/view?usp=drivesdk) indirip şu komutu çalıştır:
```sh
python3 tools/restore-assets.py /path/to/Eon_Finans_23.10.3_Turkce_Dinleme_TEST.apk
./gradlew :app:assembleDebug
```
Gerekli ortam: Python 3.11+, JDK 17 ve Android SDK 34. Geliştirme imzalı APK, mevcut dağıtım imzası farklı olduğu için telefondaki mevcut kurulumun üstüne yüklenmez; ayrı test cihazı/profili kullan, mevcut uygulamayı silme. Dağıtım imzası arşive dahil değil. Tarayıcı testleri: `sh tests/run-browser.sh` (Python playwright + Chrome; görseller gerekmez) veya varlıkları geri koyup `npm run test:browser`. Bunlar gerçek Android mikrofon testi değildir.
