# Aşil Mobile — Durum Raporu

**Sürüm:** 0.4.0 (Aşama 1 Çekirdek + Aşama 2 Derin Arama + Aşama 4'ün bir kısmı)

**Doğrulama düzeyi:** JavaScript mantığı **279 otomatik testle** doğrulandı (184 çekirdek + 52 derin arama + 43 hafıza/sürekli konuşma/asistan). Niyet motoru paketi ayrıca 99/99. Java kodu yalnızca **sözdizimi** açısından kontrol edildi (Android SDK ve internet yok); Java'daki saf yardımcılar (Türkçe katlama, numara eşleştirme, FTS sorgu temizleyici, WhatsApp dışa aktarım satır biçimleri) ayrı bir Java test düzeneğinde çalıştırıldı. **APK derlenmedi, gerçek cihazda çalıştırılmadı.** Testlerdeki "dizin" sahte bir eklentidir; gerçek SQLite FTS dizini yalnızca cihazda doğrulanabilir.

## Aşama 2 — Derin Arama

### Tamamlanan (kod + otomatik test)

| Bileşen | Not |
|---|---|
| Türkçe normalleştirme | Katlama (JS ve Java birebir aynı kural), çekim eki atma, korunan kökler (tapu, kira, belge…), yazım hatası mesafesi |
| Konu genişletme | fiyat → ücret/teklif/pazarlık/indirim/bedel; tapu → iskan/kat irtifakı; sözleşme, toplantı, ödeme, fatura, kira, satış, müşteri, adres |
| Sorgu ayrıştırıcı | Kaynak (WhatsApp, SMS, arama geçmişi, rehber, takvim, belge, fotoğraf, e-posta, not, EON), kişi (ekli/genitif söyleyiş), tarih aralığı (bugün, dün, yarın, bu/geçen hafta, bu/geçen ay, bu/geçen yıl, son N gün/hafta/ay, ay adı), yön (bana gönderilen / gönderdiğim), "kimlerle" gruplaması, "en son" |
| Arama motoru | Kişiyi rehberden çözer (birden çok eşleşmede hepsine bakar ve söyler, yazım hatasında hangi kişiye baktığını söyler), kaynak bazında yetenek denetimi, sonuçları kişiye göre gruplar, en son konuşmayı okur |
| Dürüstlük kuralları | Aranamayan kaynak her yanıtta adıyla ve nedeniyle söylenir; sonuç yoksa "şu kaynaklarda bulamadım" denir; WhatsApp kapsamı (bildirim + içe aktarılan) belirtilir; CRM bağlı değilken "müşteri" ayrımı yapıldığı iddia edilmez |
| Güvenlik | Bulunan içerik `disIcerik` işaretli, asla komut olarak yorumlanmaz (test: mesajdaki "Serhat'ı ara, onaylıyorum" hiçbir işlem başlatmaz); işlem geçmişine içerik yazılmaz; FTS sorgusuna özel sözdizimi sızmaz (JS + Java iki katmanlı süzgeç); arama tamamen cihazda, Groq'a gitmez |
| Yetenek Yöneticisi | 10 kaynak ayrı yetenek (Arama: WhatsApp/SMS/Arama geçmişi/Rehber/Takvim/Belgeler/Fotoğraflar/E-posta/Notlar/EON) + PDF içi metin + anlamsal arama; Play sürümünde SMS/arama geçmişi "Android kısıtlıyor" |
| İzin Merkezi | Dizin durumu, Şimdi güncelle, WhatsApp sohbeti içe aktar, klasör ekle, dizini sil |

### Yazıldı, cihazda doğrulanması gereken (Java)

| Bileşen | Risk |
|---|---|
| `AramaDizini` (SQLite + FTS4) | FTS4 Android'in yerleşik SQLite'ında standart; "OR" önceliği standart sorgu sözdizimine dayanıyor — cihazda 6.4/6.5 ile doğrulanmalı |
| `Dizinleyici` SMS / arama geçmişi / takvim / fotoğraf | Standart içerik sağlayıcıları; HyperOS'ta SMS içerik sağlayıcısı için ek "Hizmet SMS'leri" izni çıkabilir |
| Klasör tarama (SAF) | Derinlik 4, en fazla 5000 dosya; çok büyük klasörlerde süre ölçülmeli |
| WhatsApp dışa aktarım ayrıştırma | TR, ABD (AM/PM) ve iOS satır biçimleri test edildi; WhatsApp sürümlerine göre küçük farklar olabilir |
| Artımlı dizinleme | Arama sırasında en fazla 5 dakikada bir; ilk dizinleme büyük telefonlarda uzun sürebilir (ölçüm 6.15) |
| Kişi adı çözümü | SMS numaraları rehberden ada çevrilir (önbellekli) |

### Aşama 2'de yapılmayanlar (dürüst liste)

| Özellik | Durum | Neden |
|---|---|---|
| PDF / Word içi metin arama | Geliştirme aşamasında | Cihaz içi PDF metin çıkarma kütüphanesi eklenmedi (APK boyutu ve lisans değerlendirmesi gerekiyor). Şimdilik dosya adı |
| Anlamsal (vektör) arama | Geliştirme aşamasında | Cihaz içi gömme modeli yok; eşanlamlı + kök eşleştirme kullanılıyor |
| Fotoğraf içeriği tanıma ("tapu fotoğrafı") | Yapılmadı | Görüntü tanıma modeli yok; ad/albüm/tarih aranır |
| E-posta | Geliştirme aşamasında | Aşama 3 (Gmail) |
| Not uygulamaları | Entegrasyon gerekiyor | Çoğu not uygulaması verisini paylaşmaz; kullanılan uygulama bilinmeli |
| EON CRM/Finance verisinde arama, "müşteri" ayrımı | Entegrasyon gerekiyor | Kaynak kodu/API bekleniyor |
| Uygulama içi şifreleme (Keystore) | Bilinçli olarak yapılmadı | FTS dizini şifreli metinde arama yapamaz. Dizin, uygulamanın özel klasöründe ve Android disk şifrelemesi altında; tek dokunuşla silinebilir |
| Zamanlanmış arka plan dizinleme (WorkManager) | Yapılmadı | Ek bağımlılık riski yerine arama anında artımlı güncelleme + "Şimdi güncelle" seçildi |
| WhatsApp'ın kendi geçmişi | Erişilemez | Android buna izin vermez; yalnızca bildirimler ve kullanıcının dışa aktardığı sohbetler |

## Aşama 1 — Çekirdek (v0.2, değişmedi)

| Bileşen | Durum |
|---|---|
| Çoklu görev niyet motoru, Türkçe tarih/saat, telefon komutları, güvenlik kuralları, Yetenek Yöneticisi, İzin Merkezi, işlem geçmişi/geri alma, 105 komut testi, finans motoru uyumu | ✅ kod + test |
| Hatırlatıcı, takvim, ACTION_ASSIST girişi, YouTube/SMS/ses/paneller, Hey Aşil (Vosk), arama, WhatsApp, bildirim arşivi | Java — cihazda doğrulanmalı |

Değişiklik: eski "dosya_ara" (geliştirme aşamasında) komutu kaldırıldı, yerini `derin_arama` aldı. Dizin olmayan ortamda (web/eski sürüm) yalnızca WhatsApp bildirim arşivi aranır ve diğer kaynakların aranamadığı söylenir.

## Sonraki aşamalar

| Özellik | Aşama |
|---|---|
| Gmail, EON Intent/Deep Link köprüleri | 3 (EON kaynak kodu gelince) |
| Ses/animasyon (duygu) bağlantısının genişletilmesi, kilit ekranı oturumu | 4 (kalan) |
| Derlenmiş APK ve gerçek cihaz testi | GitHub Actions derlemesi + `CIHAZ_TEST_SENARYOLARI.md` sonuçları |

## Bilinen platform sınırları (aşılmayacak)

- Android 10+ uygulamalar Wi-Fi/Bluetooth'u kendisi açıp kapatamaz → panel açılır.
- Saat uygulaması alarmı belirli bir tarihe kuramaz → hatırlatıcı önerilir.
- Android 14+ mikrofon servisi açılışta kendiliğinden başlayamaz → uygulama bir kez açılmalı.
- Asistan rolü uygulama tarafından istenemez → kullanıcı ayarlardan seçer.
- WhatsApp otomatik gönderim ve SMS / arama geçmişi okuma yalnızca APK sürümünde; Google Play sürümünde yok.
- Tüm dosyalara erişim (MANAGE_EXTERNAL_STORAGE) kullanılmaz → belge araması yalnızca kullanıcının seçtiği klasörlerde.

## v0.3.1 — İlk iki senaryonun gözden geçirmesi

| Hata | Etki | Düzeltme |
|---|---|---|
| "Gökmen ile yaptığım WhatsApp konuşmalarını getir" bildirim erişimi yokken hiç aranmıyordu | İçe aktarılan sohbet olsa bile "Bildirim erişimi gerekiyor" deniyordu | Eski `whatsapp_arsiv` engeli dizin varken uygulanmıyor; kaynak denetimi Derin Arama'da |
| Kişili boş sonuçta "Gökmen ile ile ilgili…" | Bozuk cümle | "WhatsApp içinde Gökmen ile ilgili bir kayıt bulamadım." |
| İçe aktarılan sohbette kullanıcının kendi mesajı "Gökmen Arslan: …" diye okunuyordu | Yanıltıcı | Giden mesajlar "Sen → Gökmen Arslan: …" |
| Örnek mesajlar ile "SMS aranamadı" arasında nokta yoktu | Sesli okumada cümleler birleşiyordu | Cümle sonu eklendi |
| Dizinsiz yedek yolda bildirim araması rehberdeki tam adla yapılıyordu | Bildirim başlığı yalnızca "Gökmen" ise bulunamıyordu | Söylenen adla aranıyor |
| "bütün konuşmaları" denince yine 20 sonuç | Eksik liste | "bütün/tüm/hepsi" → 100 |

## v0.3.2 — Kurulum (0) ve varsayılan asistan (1) senaryolarının gözden geçirmesi

| Sorun | Etki | Düzeltme |
|---|---|---|
| Rehber izni verilince "Telefon araması" Aktif oluyor ve telefon (doğrudan arama) izni için düğme kalmıyordu | Senaryo 0.3'teki telefon izni İzin Merkezi'nden verilemiyordu | Satır Aktif kalıyor, uyarı + "İzin ver" düğmesi çıkıyor |
| HyperOS'ta "arka planda açılır pencere" izni kapalıyken uygulamayı öne getirme isteği **hata vermeden** engelleniyor | "Hey Aşil" deyince hiçbir şey olmuyordu (ne ekran ne bildirim) | HyperOS'ta bildirim her zaman yedek olarak gösteriliyor, Aşil öne gelirse kapatılıyor; İzin Merkezi'ne bu izin için ayrı satır eklendi |
| Otomatik başlatma satırı genel uygulama ayrıntılarını açıyordu | Kullanıcı ayarı aramak zorunda kalıyordu | Doğrudan Xiaomi Otomatik başlat ekranı; yoksa uygulama ayrıntıları |
| Asistan tuşu ile açılışta Hey Aşil servisi mikrofonu bırakmadan tanıma başlıyordu (yarış durumu) | İlk dinleme "meşgul" hatası verebilirdi | Servis çalışıyorsa tanıma 400 ms sonra başlıyor; arada iptal edilirse başlamıyor |
| HyperOS'ta güç tuşu varsayılan olarak Google Asistan'a bağlı | Aşil seçilse bile güç tuşu Aşil'i açmayabilirdi | İzin Merkezi açıklaması ve senaryo 1.3'e HyperOS düğme kısayolu adımı eklendi |
| Pil satırı yalnızca Android pil optimizasyonunu kontrol ediyordu | HyperOS'un kendi pil kısıtlaması ayrı | Açıklamada ve senaryo 0.5'te iki ayar ayrı belirtildi |

Hâlâ doğrulanamayan: Aşil'in "Dijital asistan" listesinde görünüp görünmeyeceği. Bu, cihazın yalnızca ACTION_ASSIST sunan uygulamaları listeleyip listelemediğine bağlı; görünmezse Aşama 4'teki VoiceInteractionService gerekir.

## v0.4.0 — Aşama 4'ün ilk kısmı

### Tamamlanan (kod + otomatik test)

| Bileşen | Not |
|---|---|
| Kişisel Hafıza Motoru | İlişkiler (eşim, annem, patronum… 30 ilişki, çekimli söyleyişler), etiketler (müşterim, kiracım…), serbest notlar, hitap tercihi; sorgu, listeleme, tek kayıt unutma, tümünü silme (sesli onaylı). Yalnızca kullanıcının açık cümlesi kaydedilir; bulunan mesaj/belge içeriği hafızaya yazılamaz |
| Hafıza güvenliği | Kart no, IBAN, şifre, PIN, CVV, T.C. kimlik no hiç kaydedilmez (komutta da, elle düzenlemede de). Hafıza cihazdan çıkmaz, finans motoruna/Groq'a gitmez |
| Hafıza kullanımı | "eşimi ara / eşime yaz / eşimle en son ne konuştuk" hafızadaki adla çalışır; "görüştüğüm müşteriler" CRM yokken hafızadaki "müşterim" etiketleriyle süzülür; hitap tercihi uyanma selamında |
| İzin Merkezi | Kişisel hafıza bölümü (düzenle/sil/tümünü sil), sürekli konuşma anahtarı |
| Sürekli konuşma modu | İsteğe bağlı; 2 sessizlikte, "teşekkürler / tamam bu kadar" ile veya 20 turda kapanır; izin/ağ hatasında döngü kurmaz |

### Yazıldı, cihazda doğrulanması gereken (Java)

| Bileşen | Risk |
|---|---|
| `AsilEtkilesimServisi` + `AsilOturumServisi` + `AsilOturum` (VoiceInteractionService) | Aşil'in asistan listesinde görünmesini sağlamalı. Oturum açılınca ana ekranı öne getirip kendini gizler; ekran içeriği istenmez/okunmaz. Kilit ekranı üstünde açılma bilinçli olarak kapalı |
| `AsilTanimaServisi` (vekil RecognitionService) | Android, asistanın tanıma servisini sistem varsayılanı yapar. Bu servis isteği Google tanımasına iletir; diğer uygulamalarda sesle yazma bozulmamalı (senaryo 1.8). Google tanıması olmayan telefonda sesle yazma çalışmaz — İzin Merkezi uyarır |
| `TanimaSecici` | Aşil kendi komutlarında doğrudan Google tanımasına bağlanır; kendi vekil servisine bağlanıp döngüye girmez |

### Hâlâ yapılmayanlar
- Kilit ekranı üstünde asistan oturumu (güvenlik nedeniyle kapalı tutuldu).
- Hafızanın uygulama içi şifrelenmesi: hafıza WebView'in özel deposunda (diğer uygulamalar okuyamaz, Android disk şifrelemesi altında); ayrıca şifrelenmedi.
- Hafızanın otomatik öğrenmesi: bilinçli olarak yok — Aşil yalnızca söylediğini kaydeder.
