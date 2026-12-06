# Eon Finans 23.10.5 — ekranlar arası bağlantılar

Bir yerde girilen kaydın her ekranda doğru görünmesi ve bağlı kayıtların birlikte güncellenmesi için:

| Konu | Önce | Şimdi |
|------|------|-------|
| Takvimden ödenmiş bir hareketi Hareketler'den düzenlemek | "Kayıt kaydedilemedi" hatası | Hareket ve takvimdeki plan birlikte güncelleniyor |
| Takvime bağlı hareketi silmek | Silinmiyordu, hata veriyordu | Hareket siliniyor, plan tekrar "ödenecek" oluyor; Geri al çalışıyor |
| Ödenmiş planı Takvim'den düzenlemek | Hata | Bağlı ödeme hareketi de güncelleniyor |
| Ödenmiş planı silmek | Hata | Plan siliniyor, yapılmış ödeme hareketlerde kalıyor |
| Ödenmiş sabit giderin alanını (Ev/Ofis) değiştirmek | Hata | Geçmiş ödemeler de yeni alana taşınıyor |
| Ödenmiş sabit gideri silmek | Hata | Geçmiş ödemeler hareket olarak kalıyor |
| Sabit gider hareketinin tarihini başka aya almak | Bağlantı bozuluyordu | Ödeme o aya taşınıyor; o ay zaten ödendiyse uyarı |
| Genel ekranda gelecek ödemeler | Sadece 7 günlük liste | "Bu ay kalan: ₺… ödeme · ₺… tahsilat" satırı (Takvim'e gider) |
| Kasa akışı ay sonu tahmini | Bugün vadesi gelen / geciken ödenmemişler dahil değildi | Dahil |
| Takvim başka aydayken vadeli gelir eklemek | Takvim eski ayda kalıyor, kayıt görünmüyordu | Kaydın ayına geçiyor (plan düzenlemede de) |
| Takvim → Telefon bildirimi kartı | "Bu tarayıcı bildirim desteklemiyor" | 09:00 bildirim bilgisi ve izin yolu |

Doğrulama: `tests/links_full.py` (43 kontrol) ve `tests/links_part2.py` (16 kontrol) — gider, gelir, vadeli gelir, tek/taksitli ödeme, sabit gider, öde/geri al, düzenle/sil, abonelik numarası, danışman komisyonu, limit, alan süzgeci, Aşil ve telefon hatırlatma özeti. Hepsi geçiyor.

---

# Eon Finans 23.10.4 — değişiklikler

23.10.3 incelemesindeki 22 madde sırayla ele alındı. Kanıt türü: **[T]** otomatik test, **[S]** simülasyon, **[O]** okuma. Gerçek telefonda deneme yapılmadı; cihaz testi bekleyen maddeler ayrıca işaretli.

## Yapılanlar

| # | Konu | Dosya | Kanıt |
|---|------|-------|-------|
| 1 | "Elektriğe 200 lira ödedim", "Su faturası 300 lira" gibi ödeme girişleri artık abonelik modülüne takılmıyor, kayıt taslağı açılıyor. Tutar veya "ödedim/geldi" içeren, soru olmayan cümleleri abonelik modülü devralmıyor. "Elektriğe" (ğ) kökü de tanınıyor. | subscriptions.js, app.js | [T] |
| 2 | "abone umarız" ve "abone numaramız" artık "Hangi abonelik?" sorusuna ve seçim düğmelerine gidiyor, "genel sohbet kapalı" cevabı gelmiyor. | subscriptions.js, app.js | [T] |
| 3 | Her ses sonucunun ortalama kelime güveni JavaScript'e gidiyor. Güveni 0,6'nın altındaki cümle komut olarak çalışmıyor; Aşil "“…” mi dedin?" diye soruyor. Rakam veya özel bilgi içeren cümleyi tekrar etmiyor. Abonelik türü ya da Ev/Ofis sorusu açıkken tanıyıcıya küçük bir kelime listesi veriliyor. | LocalTurkishSpeech.java, FinanceActivity.java, native-input.js, app.js | [T][S] — eşik cihazda ayarlanmalı |
| 4 | Sesli abonelik akışına internet ve telefon eklendi. Ofisteki "İnternet ve telefon" kaydı ikisinde de bulunuyor. | subscriptions.js, app.js | [T] |
| 5 | Takip cevapları geniş tanınıyor: "ev olsun", "evin", "iş yeri", "doğalgaz olsun", "vazgeç". Anlaşılmayan cevapta bekleyen soru silinmiyor, en fazla iki kez yineleniyor. Önceki konuşma yokken "Peki geçen ay?" sorusuna "Hangi kalemi soruyorsun?" cevabı geliyor. | subscriptions.js, app.js | [T] |
| 6 | Konuşma kesilince M1 motoru kapatılmıyor, sadece çalma duruyor. 400 MB'lık model yeniden yüklenmiyor. | app.js | [T] |
| 7 | Ödeme hatırlatma bildirimleri eklendi. Uygulama önümüzdeki 35 günün özetini Android'e gönderiyor; Android her sabah 09:00'da bildirim gösteriyor (telefon açılınca ve güncellemeden sonra yeniden kuruluyor). Kilit ekranında sadece sayı görünüyor. Android 13 ve üstünde bildirim izni bir kez isteniyor. | ReminderReceiver.java (yeni), FinanceActivity.java, AndroidManifest.xml, app.js | [T] köprü; bildirimin kendisi cihazda denenmeli |
| 8 | Yankı koruması 350 ms sabit değil: telefonun ses çıkış gecikmesi ve 150 ms pay ekleniyor (üst sınır 700 ms). | app.js | [O] — cihazda, özellikle Bluetooth ile denenmeli |
| 9 | Cümle içindeki duraklama dinleme oturumunu kapatmıyor; parçalar tek cümlede birleşiyor. "ve", "için", sayı ya da "numarasını" ile biten parçadan sonra daha uzun bekleniyor. | LocalTurkishSpeech.java | [S] |
| 10 | 3 dakika ses gelmezse mikrofon kendiliğinden kapanıyor. | app.js | [O] |
| 11 | Düşük güvenli "evet" sesli oturumu kapatmıyor; "Emin olamadım. Kaydedeyim mi?" sorusu ve Evet/Hayır düğmeleri geliyor. Onay düğmesine Aşil konuşurken basmak onayı silmiyor. | app.js | [T] |
| 12 | Yanlış cevaplar düzeltildi: "Su aboneliğim ne kadar?" fatura sorgusu oluyor. "…aboneliğini sil" isteği Abonelikler paneline yönlendiriyor. "…kaydetme" deyince "Tamam, kaydetmiyorum" cevabı geliyor. "…numarasını söyle" isteğinde numara sesli okunmuyor. | subscriptions.js, app.js | [T] |
| 13 | Ev/Ofis söylenmezse tek kayıt olsa bile soruluyor. Sorulara "Vazgeç" düğmesi eklendi. Yeni kayıtta ödeme günü türe göre veriliyor (doğalgaz 20, elektrik ve su 15, internet ve telefon 10). | app.js | [T] |
| 15 | Gizlilik cevabı APK'ya göre düzeltildi ("Vercel/Groq" ifadeleri kaldırıldı). "Verilerim nerede saklanıyor?" sorusu doğru yere gidiyor. | app.js | [T] |
| 16 | Sayfa yeniden yüklenince mikrofonun "zaten açık" durumunda takılması giderildi: oturum kimlikleri süreklilik taşıyor, Android eski oturumu kapatıyor. | native-input.js, FinanceActivity.java | [O] |
| 17 | Ses tanıma modeli (yaklaşık 60 MB) uygulama açılışında arka planda kopyalanıyor; ilk mikrofon dokunuşu beklemiyor. | LocalTurkishSpeech.java, FinanceActivity.java | [O] |
| 18 | Kullanılmayan kütüphaneler (Kotlin, coroutines, appcompat) kaldırıldı. Sürüm 23.10.4, versionCode 231005. | app/build.gradle.kts | [O] — derleme cihaz/CI'da doğrulanmalı |
| 19 | Kayıt varsa ve 7 günden uzun süredir JSON yedeği alınmadıysa günde en fazla bir kez hatırlatma çıkıyor. | app.js | [O] |
| 20 | "Formu sesle doldur" ekranında belirsiz sonuç kaybolmuyor; metin kutusuna ekleniyor ve otomatik gönderilmiyor. | app.js | [O] |
| 21 | Değişen dosyaların sürüm etiketleri ve service worker önbellek adı güncellendi; eski kod önbellekten gelmez. Kullanılmayan install.js önbellek listesinden çıkarıldı. | index.html, sw.js | [O] |

## Yapılmayanlar ve nedenleri

- **14 — M1 modeli için yedek indirme adresi ve dosya doğrulaması:** Gerçek bir yedek adres (örneğin kendi GitHub Release'in) ve model dosyalarının SHA-256 değerleri gerekiyor. Bunlar elimde olmadığı için uydurma değer koymadım.
- **18 — Yayın imzası:** Dağıtım anahtarı pakette yok. Yayın imzası senin anahtarınla CI'da ya da Android Studio'da yapılmalı.
- **22 — Aşil Mobile ile mikrofon çakışması:** Bu bir kod hatası değil, Aşil Mobile tasarımı için not. O APK arka planda "Hey Aşil" dinlerken Eon Finans öndeyse mikrofonu Eon Finans alır. M1'in sesi o uygulamanın uyandırma kelimesini tetiklememeli.

## Doğrulama

- `npm test`: 43/43 (abonelik çözücüsü; 21 yeni senaryo eklendi).
- `sh tests/run-browser.sh`: 38/38. Gerçek Chrome'da çalışıyor; Android ses köprüsü ve M1 işçisi taklit ediliyor. Aynı test 23.10.3 kodunda ilk 11 kontrolden 8'inde başarısız oluyor.
- Java: üç dosya Android API imzalarıyla derlendi. Yeni dinleme döngüsü taklit ses akışıyla altı senaryoda çalıştırıldı (duraklamalı komut, düşük ve yüksek güvenli "evet", düşük güvenli komut, kelime listesi, sessizlik).
- **Telefonda denenmeli:** mikrofon, Vosk güven eşiği (0,6), yankı süresi, 09:00 bildirimi, bildirim izni ve Gradle derlemesi.
