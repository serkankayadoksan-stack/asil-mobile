# Eon Aşil (Android) — v0.3

Eon Finans + Aşil tek APK'da. **Eon Finans'ın kodu APK'nın içinde** (`eon-finans/`), Aşil'in sunucusu
(Groq, kota, giriş) Vercel'de kalıyor.

## Nasıl çalışıyor
- Uygulama, `eon-finans/public` dosyalarını telefondan sunar ama `eon-url.txt`'teki **gerçek adresle** açar.
  Bu yüzden Aşil sunucusunun güvenlik kontrolleri (adres, giriş, kota) değişmeden çalışır.
- `/api/...` istekleri internete (Vercel'e) gider; geri kalan her şey telefondan açılır → internetsiz de çalışır.
- Eon Finans'ı **bu depoda düzenle → GitHub'a yükle → yeni APK**. Vercel'e yüklemen sadece sunucu
  (lib/, api/) değiştiğinde gerekir.

## Bu sürümdeki düzeltmeler (Eon Finans v23.8)
- **Cümle bölünmesi:** sessizlik eşiği 1000 ms → 1600 ms. Cümlenin ortasında kısa duraksamada kesilmez.
- **Kota koruması:** ses tanımanın kopardığı parçalar ("için bir gider", "market için", "ve yarın")
  Groq'a gönderilmez; Aşil "cümlen yarım kaldı, tekrar söyler misin?" der.
- Testler: 142/142 geçiyor (GitHub her derlemede tekrar çalıştırır; test bozulursa APK üretilmez).

## Telefonda eklenenler
| Özellik | Nasıl |
|---|---|
| Aşil Talk mikrofonu | Telefonun ses motoru (sürekli dinleme dahil) |
| "Hey Aşil" | Cihaz üstünde Vosk; duyunca Aşil Talk açılır ve dinler |
| Arama, WhatsApp, uygulama, rota, YouTube Müzik | "Ahmet'i ara", "WhatsApp'tan anneme akşam geliyorum yaz", "Instagram'ı aç", "Gara rota ayarla", "Tarkan çal" — Groq'a gitmez |
| Aşil girişi | Parola bir kez sorulur, telefon hatırlar; 12 saatlik oturum bitince sessizce yenilenir |
| Yedek / hatırlatma / kamera | İndirilenler/Eon klasörü, Android bildirimi, fiş okuma |

## Kurulum (GitHub, ücretsiz)
1. GitHub'da **özel (private)** depo aç, bu klasördeki her şeyi yükle (`.github` dahil).
2. **Actions** → "APK derle" kendiliğinden başlar (~6-10 dk).
3. **Artifacts → EonAsil-N** indir, zip'i aç, APK'yı kur.

## İlk açılış
1. İzinleri ver (mikrofon, telefon, rehber, bildirim).
2. Aşil ilk sohbette parola sorar → Vercel'deki `ASIL_APP_PASSWORD`.
3. **Verileri taşı:** Chrome'daki Eon Finans'tan yedek al → uygulamada "Yedek dosyası seç".
4. Aşil Talk'ta M1 ses motorunu bir kez kur.
5. Ayarlar → Uygulamalar → Eon Aşil → "Diğer uygulamaların üzerinde göster" → Aç. Pil: "Kısıtlama yok".

## Dosyalar
```
eon-url.txt          → Aşil sunucusunun adresi (Vercel'deki ASIL_PUBLIC_ORIGIN ile AYNI olmalı)
eon-finans/          → Eon Finans + Aşil kaynak kodu (v23.8); public/ telefona gömülür
app/src/main/assets/www/asil-bridge.js → telefon köprüsü
app/src/main/java/com/eon/asil/
  EmbeddedSite.kt    gömülü siteyi gerçek adresle sunar
  AuthStore.kt       Aşil girişi
  MainActivity.kt    WebView kabuğu, izinler, dosya seçme
  AsilBridge.kt / NativeSpeech.kt / WakeWordService.kt / PhoneActions.kt / FileSaver.kt / Notifier.kt
```

## Notlar
- `app/eon-asil.jks` imza anahtarı; depoyu bu yüzden özel tut.
- `eon-finans/` klasörünü Vercel'e de yükleyebilirsin; build komutu buna göre güncellendi.
- Kabloyla bağlıyken Chrome'da `chrome://inspect` ile uygulamanın içi incelenebilir.
