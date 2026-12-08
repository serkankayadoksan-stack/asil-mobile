# Test raporu — SRKN Automatic V3.1.0-beta

Yalnızca gerçekten yapılan işlemler "yapıldı" olarak yazılmıştır.

## A. Bu ortamda yapılanlar (yerel)

| İşlem | Sonuç |
|---|---|
| Yüklenen ZIP | Sonu kesik (merkezi dizin yok). `zip -FF` ile kurtarıldı: tüm kaynaklar sağlam; yalnızca `V2_Referans/Onayli_Tasarim_Referansi.png` yarım (196 KB / 781 KB). Yerleşim doğrulaması için `Gercek_Arka_Ekran_976x596.png` kullanıldı. |
| Java derleme denetimi | Tüm uygulama kaynakları `javac --release 17` ile Android API 35 `android.jar`'a karşı **hatasız** derlendi (Shizuku için kaynaktan alınmış imzalarla yalnızca derleme amaçlı taslak). Kendi kodumuzda 3 kullanımdan kalkma uyarısı, hata yok. Kullanılan tüm Android üyeleri genel SDK API'leri. |
| Birim testleri (saf mantık) | **48/48 geçti** — yerelde, JUnit'in aynı imzalarını taklit eden küçük bir koşucuyla (Maven erişimi yok). Kapsam: gece yarısı, 12/24 saat, saat dilimi değişimi (tam ve yarım saat), 8 Hz saniye adımı, tarih geçişi, yerleşim (onaylı ekranla), gerilmeme, piksel kaydırma, ekran durum geçişleri (ON→DOZE→DOZE_SUSPEND→OFF→ON), geri çekilmeli yeniden deneme ve vazgeçme, donma algılama, Shizuku kaybı, yabancı uygulamaya yol verme, ekran seçimi, `am stack list` ayrıştırma, `am` çıktısı yorumlama. |
| Yerleşim doğrulaması | V3 yerleşim formülü onaylı gerçek arka ekran görüntüsüne karşı tarandı: en iyi eşleşme **0,0 px** kayma, ortalama fark 0,97/255 (imza ve çerçeve bölgeleri). |
| Kadran temizliği | Chromium'da V2 sayfası 976×596'da orijinal ve temiz kadranla aynı saatte çizildi: fark yalnızca 4 temizlik bölgesinde (ekranın %0,20'si). İmza, çerçeve ve kamera alanı orijinalle **bit düzeyinde aynı**; gerçek fotoğrafla ortalama fark 0,25–0,30/255. |

## B. Gerçek Android derlemesi (GitHub Actions) — yapıldı

- Ortam: ubuntu-latest, Temurin JDK 17, Android SDK platform 35 + build-tools 35.0.0, AGP 8.9.2, Gradle 8.11.1 (wrapper,
  resmî wrapper doğrulaması geçti; dağıtım SHA-256'sı Gradle'ın yayımladığı değerle sabitlendi:
  `f397b287023acdba1e9f6fc5ea72d22dd63669d59ed4a289a29b1a76eee151c6`).
- Komut: `./gradlew testDebugUnitTest assembleDebug lintDebug` → **BUILD SUCCESSFUL**.
- **JUnit 4.13.2: 48 test, 0 hata, 0 atlama** (ClockMathTest 13, PolicyTest 20, RearDisplayPickTest 8, ShellAndTaskListTest 7).
- APK: `com.srkn.automatic`, versionCode 31, versionName 3.1.0-beta, minSdk 31, targetSdk 34, compileSdk 35.
- İmza: `apksigner verify` → Verifies (APK Signature Scheme v2), sertifika `CN=SRKN Automatic Beta`,
  SHA-256 `9451ff852558e919eb59ac55924f903de4265fecd9465bf0aa336946da6cd93b`.
- Lint: 0 hata, 13 uyarı (hiçbiri işlevsel değil: API 33 sabitleri — cihaz API 36; Play politikası uyarısı pil muafiyeti
  için — mağaza dışı kişisel uygulama; erişilebilirlik/çeviri önerileri).
- APK'nın SHA-256 değeri teslim edilen `.sha256` dosyasındadır. Kaynak dalı: `asil-mobile` deposu, `srkn-automatic-v3`.

## C. Yapılmayanlar / doğrulanmayanlar

- **Fiziksel cihaz testi yapılmadı** (cihaz erişimi yok). README §9'daki test planı sizin tarafınızdan uygulanmalı.
- HyperOS'a özgü davranışlar (doze/DOZE_SUSPEND, `DRAW_WAKE_LOCK` ile kare itme, Xiaomi başlatıcısının saati kapatması
  ve yeniden başlatma çözümü, `miui.rear.policy`, kilitliyken taşıma yolu, `SUB_SCREEN_ON`) bu cihazda ölçülmedi;
  Mi Back Screen'in aynı modelde (HyperOS 3.0.319) belgelediği davranışlara dayanıyor.
- `ClockRenderer`'ın Android Canvas çıktısı bu ortamda çalıştırılamadı; V2 SVG ile koordinat/renk/degrade/sıra
  birebir eşlendi ve kod incelemesiyle doğrulandı. Görsel denetim cihaz ekran görüntüsüyle yapılmalı.
- Pil tüketimi ölçülmedi.
- Deneysel "loşta panel parlaklığı" seçeneğinin yalnız arka ekranı etkilediği doğrulanmadı.
