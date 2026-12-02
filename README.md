# Aşil Mobile (Android) — v0.5

Telefonda çalışan Aşil asistanı. **Sadece telefon işleri**: rehber, arama, WhatsApp, SMS, takvim, hatırlatma,
alarm, fener, ses, paneller, derin arama, "Hey Aşil", güç tuşu ve Aşil Talk.

**Eon Finans bu uygulamada yok.** Eon Finans ayrı bir uygulama ve kendi Aşil'i var. Aşil Mobile'a finans
sorulursa ("bu ay ne harcadım", "markete 500 lira harcadım") kayıt yapmaz, buluta da sormaz; Eon Finans'a yönlendirir.
Önceki birleşik sürüm (Eon Finans + Aşil tek APK) `eon-asil` dalında duruyor.

## Nasıl çalışıyor
- Sohbet ekranı `app/src/main/assets/asil-app/`, ortak küçük dosyalar (gizlilik, ses akışı, M1 önbelleği,
  service worker) `app/src/main/assets/site/` klasöründe. İkisi de `eon-url.txt`'teki sunucu adresiyle açılır,
  böylece sunucunun adres/giriş/kota kontrolleri değişmeden çalışır.
- `/api/...` istekleri (Groq, kota, giriş) internete, Vercel'deki Aşil sunucusuna gider. Sunucunun kodu bu depoda değil.
- Rehber, mesaj, dosya ve derin arama dizini telefondan çıkmaz. Buluta sadece genel sohbet sorusu gider.

## Derleme (GitHub, ücretsiz)
Her yüklemede **Actions → APK derle** çalışır: testler → M1 ses paketi → "Hey Aşil" Türkçe modeli → APK.
Test bozulursa APK üretilmez. Çıkan APK **Releases** sayfasına "Aşil Mobile 0.5.N" adıyla konur.

## Eski "Eon Aşil" APK'sından geçiş
Bu sürüm aynı paket adını (`com.eon.asil`) kullanır, eski uygulamanın üstüne kurulur.
Eski uygulamada Eon Finans kayıtların varsa **önce Eon Finans'tan yedek al** (Ayarlar → Yedek). Yeni sürümde
finans ekranı yok; kayıtlar Eon Finans uygulamasına yedekten taşınır.

## Dosyalar
```
eon-url.txt                          → Aşil sunucusunun adresi (Vercel'deki ASIL_PUBLIC_ORIGIN ile AYNI)
app/src/main/assets/asil-app/        → sohbet ekranı, Aşil Talk, telefon motoru (telefon/)
app/src/main/assets/site/            → ortak dosyalar + sw.js
app/src/main/assets/www/asil-bridge.js → telefon köprüsü
app/src/main/java/com/eon/asil/      → WebView kabuğu, köprü, ses, "Hey Aşil", hatırlatma, telefon/ (derin arama, bildirim arşivi…)
tools/m1/                            → M1 ses paketi (derlemede açılır)
tests/                               → yönlendirme, hatırlatma ve telefon motoru testleri
```
