# SRKN Automatic V3.2 (beta) — Xiaomi 17 Pro Max arka ekran saati

Yerel (native) Android uygulaması. **Chrome, WebView veya internet gerekmez** (internet izni yok).
Tasarım V2'de onaylanan görünümle aynıdır: aynı kadran, rose gold ibreler, Serkan Kaya imzası, aynı boyut ve yerleşim
(976×596 panelde ölçek 596/1086, sol boşluk 90,67 px, merkez 614,8 / 270,0).

Bu belge: kurulum, kullanım, teşhis, bilinen sınırlar ve cihaz test planı. Değişikliklerin listesi `DEGISIKLIKLER.md`,
yapılan testler ve sonuçları `TEST_RAPORU.md` dosyasındadır.

---

## 1. Saat neden duruyordu? (kök neden)

HyperOS 3'ün arka ekranı, Mi Back Screen projesinin aynı telefonda belgelediği şu kurallarla çalışır:

1. **Xiaomi karartması ve DOZE_SUSPEND.** Arka ekran, Xiaomi'nin "parlak kalma süresi" (`subscreen_display_time`)
   dolunca kararır: önce `DOZE`, sonra `DOZE_SUSPEND` durumuna geçer. `DOZE_SUSPEND`'de panel sürücüsü **yeni kareleri
   kabul etmez**; ekranda son kare donmuş olarak kalır. V2'de Chrome'un "durması" büyük olasılıkla budur: sayfa
   çizmeye devam etse bile panel eski kareyi gösterir. Ayrıca kilitlenince Chrome (showWhenLocked olmadığı için)
   durdurulur ve rAF çizimi tamamen kesilir.
2. **Xiaomi kendi başlatıcısını geri getirir.** Arka ekran her parlak→karanlık geçişinde Xiaomi'nin arka ekran
   uygulaması (`com.xiaomi.subscreencenter`) kendi başlatıcısını öne alıp üstteki uygulamayı kapatabilir.
3. **Kilitliyken** HyperOS arka ekranda yalnızca kendi uygulamalarının açılmasına izin verir.
4. V3 kaynağında ayrıca iki hata vardı: Shizuku süreci `waitFor(süre)` desteklemediği için yeniden açma denetimi
   büyük olasılıkla her seferinde hata verirdi; denetim yalnızca panel tam `ON` iken çalıştığı için karartılmış
   panelde hiçbir şey yapmazdı.

## 2. V3.1 bunu nasıl çözüyor?

- **Karartılmış panelde saat doğru kalır:** panel `DOZE/DOZE_SUSPEND`'e geçince saniye ibresi gizlenir (donmuş saniye
  "durmuş saat" gibi görünmesin diye) ve her dakika başında kesin alarm + kısa süreli *draw wake lock* ile yeni kare
  panele itilir (sistemin always-on ekranlarının yöntemi). Akrep, yelkovan ve tarih her dakika güncellenir.
  Panel parlayınca ilk karede doğru saat + 8 Hz saniye ibresi geri gelir.
- **Kapatılırsa geri gelir:** koruma servisi ekran durumunu, Xiaomi'nin `SUB_SCREEN_ON` yayınını, kilit/ana ekran
  olaylarını, Shizuku bağlantı/kopma bildirimlerini ve saatin kendi yaşam döngüsünü dinler. Saat kapanır ya da Xiaomi
  ekranı geri alırsa en fazla 5 sn'de bir, sınırlı geri çekilmeyle (2 sn → 5 dk, 10 başarısız denemede bekleme) geri
  açar. 30 sn'lik denetim yalnızca yedek güvenlik ağıdır.
- **Kilitliyken de açılır:** önce doğrudan arka ekrana (`miui.rear.policy` izni), olmazsa ana ekranda görünmez ve
  dokunulmaz olarak açılıp görevi arka ekrana taşır (`am display move-stack`).
- **Xiaomi koruması (önerilir, açık gelir):** Xiaomi'nin başlatıcısı saatin altındaysa Xiaomi arka ekran uygulaması bir
  kez yeniden başlatılır; başlatıcısız geri gelir ve saati kapatmaz.
- **Donma algılama:** saat görünür ve panel parlakken 4 sn'den uzun süre ekrana kare ulaşmazsa (frame-commit
  heartbeat'i), önce yeniden çizdirilir, olmazsa saat kapatılıp yeniden açılır.
- **Arka ekran kimliği sabit değil:** 976×596 olan, ana olmayan, özel olmayan ekran otomatik bulunur; uygulamadan elle
  de seçilebilir. Ana ekrana yanlışlıkla açılan saat 10 sn içinde kendini kapatır.
- **MRSS ile çakışmaz:** arka ekranda başka bir uygulama (MRSS ile taşınan uygulama, Xiaomi Kamera) varsa saat onun
  üstüne açılmaz; o uygulama çıkınca saat altta görünür.

## 3. Kurulum

1. **Shizuku** kurulu ve çalışır olmalı (kablosuz hata ayıklama ile başlatılır; telefon her yeniden başladığında
   Shizuku'yu tekrar başlatmak gerekir, root yoksa).
2. `SRKN-Automatic-V3.1-beta.apk` dosyasını kurun. (Bilinmeyen kaynaklara izin isteyebilir.)
   Aynı sabit anahtarla imzalıdır; sonraki sürümler kaldırmadan üzerine kurulur.
3. Uygulamayı açın:
   - **Bildirim izni** verin (koruma durumu bildirimde görünür).
   - **Shizuku izni iste** → Shizuku penceresinde *İzin ver*.
   - **Pil kısıtlamasını kaldır** → sistem penceresinde izin verin.
   - **Uygulama ayrıntıları** → *Otomatik başlatma: açık*, *Pil tasarrufu: Kısıtlama yok* (HyperOS).
4. **MRSS kullanıyorsanız:** MRSS'nin otomatik "Switch to Rear", "Always wake up / Keep screen on" özelliklerini
   kapatın. MRSS'yi yalnızca teşhis/yedek olarak kullanın, ikisini aynı anda yönetici yapmayın.
5. **Arka ekranda başlat / koru** düğmesine basın. Durum hem uygulamada hem bildirimde görünür.

## 4. Kullanım

| İşlem | Nasıl |
|---|---|
| Loş / normal | Saat üzerinde **çift dokunuş** (görsel karartma + saniye gizlenir; fiziksel parlaklık değildir) |
| Karartılmış paneli uyandırma | Xiaomi'nin kendi hareketi (karanlık panele çift dokunma) |
| Durdurma | Uygulamada **Durdur**, bildirimde **Durdur** ya da saat üzerinde **iki kez uzun bas** (ilkinde uyarı çıkar) |
| Yeniden deneme | Bildirimde / uygulamada **Yeniden dene** |
| Geri hareketi | Arka ekranda yok sayılır (yanlışlıkla kapanmasın diye) |

## 5. Seçenekler

- **Xiaomi koruması** (açık): yukarıda anlatıldı. Kapatırsanız Xiaomi saati kapattığında servis yeniden açar.
- **Kilit açıkken ve ana ekran açıkken parlak tut** (kapalı): saat penceresi arka ekranı parlak tutar. Kilitliyken ya da
  ana ekran kapalıyken Xiaomi karartması yine çalışır (saat dakikalık güncellemeyle doğru kalır).
- **Xiaomi parlak kalma süresi** (varsayılan: değiştirme): Shizuku ile `subscreen_display_time` değerini 30 sn – 5 dk
  yapar. Önceki değer kaydedilir; durdurunca ya da "Xiaomi varsayılanı" seçilince geri yüklenir. **Uygulamayı
  kaldırmadan önce** bu ayarı "Xiaomi varsayılanı"na alın ya da saati Durdurun; kaldırma işlemi değeri geri yükleyemez.
- **Otomatik loş mod** (kapalı / 10 / 30 / 60 sn): dokunulmazsa loş moda geçer; panel tekrar parlayınca normale döner.
- **Loşta panel parlaklığını da düşür (deneysel):** pencere parlaklığını yalnız arka ekran için istemeye çalışır.
  Cihazda doğrulanmadı; ön ekranı etkilerse kapatın.
- **Telefon yeniden başlayınca devam et** (açık): açılışta servis başlar ve Shizuku'yu bekler.
- **Arka ekran seçimi:** otomatik ya da elle.
- **Saat boyutu** (varsayılan %110, imza ile birlikte) ve **yatay / dikey ince ayar** (±40 px): saat, kamera kesitinin
  sağında kalan alanda ortalanır; ayar anında arka ekrana uygulanır.

## 5b. Kilit ekranı saati (ana ekran, V3.2)

Ayarlar → "Kilit ekranı saati" kutusunu açın (Shizuku gerekir). Telefonu kilitleyince ekran loş SRKN saatiyle açılır:
kadran ortada, imza altta. Çift dokunuş kilit ekranını gösterir; saat açıkken güç tuşuna basarsanız ekran kapanır ve kilidi
açana kadar saat gelmez; cepte (yakınlık sensörü) ekran kendiliğinden kapanır. **HyperOS'un kendi "Sürekli açık ekran"
özelliğini kapatın.** Bu mod ana ekranı açık tuttuğu için pil tüketir; pil sınırının altında (şarjda değilken) açılmaz.

## 6. Teşhis

Uygulama yerel bir tanı kaydı tutar (son 800 olay): tarih/saat, ekran kimliği ve durumu, saat yaşam döngüsü,
heartbeat/donma, Shizuku durumu ve izni, servis başlangıç/duruş, her yeniden açmanın nedeni/yolu/sonucu, `am` komutlarının
çıktısı ve hatalar. **Kişisel veri yok** (bildirim, hesap, konum, ağ yok).

- **Tanı raporunu paylaş / kopyala:** cihaz/HyperOS yapısı, ayarlar, tüm ekranların listesi, `dumpsys display` özeti,
  dakika alarmı gecikme istatistiği, pil muafiyeti ve son 300 kayıt satırı. Sorun olursa bu raporu gönderin.
- Logcat etiketi: `SRKN`.

Kayıtta aranacak satırlar:
- `Arka ekran ON -> DOZE`, `Loş panele kare (dakika)` → karartmada güncelleme çalışıyor.
- `Xiaomi arka ekranı geri aldı`, `LAUNCH #n ... -> ok`, `Saat arka ekranda (... ms)` → kapatıldı ve toparlandı.
- `Kare gelmiyor` / `Çizim donmuş görünüyor` → donma algılandı.
- `Dakika güncellemesi N sn gecikti` → HyperOS pil yönetimi alarmları geciktiriyor (pil kısıtlamasını kaldırın).

## 7. Bilinen sınırlar (dürüst durum)

- **Cihazda test edilmedi.** Bu sürüm gerçek Xiaomi 17 Pro Max üzerinde çalıştırılmadı. HyperOS davranışları (doze,
  başlatıcı, kilitli ekran kuralı, `miui.rear.policy`, DRAW wake lock) Mi Back Screen'in aynı cihazda belgelediği
  ölçümlere dayanıyor; bu cihaz/sürümde (OS3.0.306) aynı olduğu ancak sizin testinizle doğrulanır.
- Sınırsız çalışma **garanti edilemez**: HyperOS pil yönetimi, Shizuku'nun durması (yeniden başlatma sonrası elle
  başlatılmalı), kullanıcının uygulamayı zorla durdurması veya sistemin arka ekranı tamamen kapatması (telefon sırt üstü
  yatarken, uzun karanlıkta) saati gösteremez hale getirebilir. Panel kapalıyken saat zorla açılmaz.
- Shizuku kapalıyken saat zaten arka ekrandaysa çizmeye devam eder; ama kapatılırsa Shizuku dönene kadar geri açılamaz.
- Loş mod fiziksel parlaklığı değiştirmez (deneysel seçenek hariç). Piksel kaydırma (5 dk'da ±3 px) yanık riskini
  azaltır, önlemez.
- `Shizuku.newProcess` Shizuku API 13'te özeldir (yansıma ile çağrılır) ve API 14'te kaldırılması planlanıyor; proje
  13.1.5'e sabitlendi.
- Pil tüketimi ölçülmedi. (Referans: Mi Back Screen karartılmış panelde dakikalık güncelleme için saatte ~1,5 mAh
  ölçtüğünü bildiriyor; bu uygulama için ölçülmüş bir değer değildir.)

## 8. Derleme

- Gereksinim: JDK 17, Android SDK 35 (build-tools 35.0.0), AGP 8.9.2, Gradle 8.11.1 (wrapper dahil).
- Komut: `./gradlew testDebugUnitTest assembleDebug`
- GitHub Actions: `.github/workflows/android.yml` her push'ta testleri çalıştırır, APK + SHA-256 + test sonuçları +
  build log üretir, *Artifacts* altına ve `srkn-ci-output` dalına koyar.
- İmza: `signing/srkn-beta.jks` (kişisel beta anahtarı, ayrıntı `signing/README.md`).
- Kadran temizliği betiği: `tools/clean_dial.py` (orijinal kadran `design/dial_v2_original.png`).

## 9. Cihaz test planı (sizin yapmanız gereken)

Her adımda saat doğru mu, donma var mı, kendiliğinden toparlanıyor mu bakın; sorun olursa tanı raporunu gönderin.

| # | Test | Beklenen |
|---|---|---|
| 1 | Başlat, kilit açık | 1–2 sn içinde arka ekranda; saniye 8 Hz akıcı |
| 2 | Arka ekrana dokunmadan bekle (Xiaomi karartması) | Kararınca saniye kaybolur; dakika değişince yelkovan ilerler |
| 3 | Karanlık panele çift dokun | Parlar, ilk karede doğru saat, saniye geri gelir |
| 4 | Telefonu kilitle / aç | Saat yerinde kalır ya da birkaç sn içinde geri gelir |
| 5 | Ön ekranda başka uygulamalar, video, oyun | Arka ekran saati etkilenmez |
| 6 | Ana ekranı kapat/aç (uyku) | Uyanınca doğru saat |
| 7 | Shizuku'yu durdur → başlat | Saat çizmeye devam eder; kapatılırsa Shizuku dönünce geri gelir |
| 8 | Telefonu yeniden başlat → Shizuku'yu başlat | Saat kendiliğinden geri gelir |
| 9 | Pil tasarrufu modu açık | Saat çalışır; kayıtta alarm gecikmesi var mı bakın |
| 10 | Çift dokunuş loş/normal; otomatik loş 10 sn | Çalışır, ön ekran parlaklığı değişmez |
| 11 | MRSS ile bir uygulamayı arka ekrana taşı | Saat onun üstüne açılmaz; uygulama dönünce saat görünür |
| 12 | Durdur (uygulama / bildirim / çift uzun bas) | Saat kapanır, geri açılmaz; Xiaomi ekranı geri gelir |
| 13 | 30 dk, 2 saat, 8 saat (gece) | Donma yok; tanı raporunda toparlama sayıları |
| 14 | Ekran görüntüsü | Yerleşim onaylı V2 görüntüsüyle aynı |
| 15 | Pil (8 saat önce/sonra yüzde) | Ölçüp not edin |

---
Teknik referanslar: Mi Back Screen (MIT) — HyperOS arka ekran davranış ölçümleri ve ekran seçme kuralı;
MiRearScreenSwitcher — `miui.rear.policy`; Shizuku API 13.1.5. Kadran kişisel kullanım referansıdır; resmi marka ürünü değildir.
