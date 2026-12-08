# V3.2.0-beta (versionCode 33) — kilit ekranı saati (ana ekran)

- **Yeni:** telefon kilitliyken ana ekranda loş, sürekli açık SRKN saati (`AodActivity`). Ayarlardan açılır (varsayılan
  kapalı). Ekran kapanınca koruma servisi Shizuku ile saati açar; saat ekranı kendisi açar, kilit ekranının üstünde durur.
- Tasarım: yalnızca yuvarlak kadran (aynı ibreler, tarih, pim), **ekranın tam ortasında**; "Serkan Kaya" imzası yatay
  olarak **kadranın altında** (kadranın %72'si genişliğinde, kadran boyunun %18'i kadar aşağıda). Önizleme:
  `design/kilit_ekrani_saati_onizleme.png`.
- Ayarlar: boyut (%55–85, varsayılan %62), parlaklık (%20–100, varsayılan %55 → ekran parlaklığı 0,275), pil sınırı
  (%10–30, şarjda sınır yok), saniye ibresi (varsayılan kapalı; kapalıyken dakikada bir çizer), önizleme düğmesi.
- Davranış: çift dokunuş / Geri → kilit ekranı; kilit açılınca kapanır; saat açıkken güç tuşu → ekran kapanır ve kilit
  açılana ya da ekran elle açılana kadar saat gelmez; yakınlık sensörü 2 sn kapalı (cep) → ekran kapatılır, aynı kural;
  pil sınırın altına inince kapanır; yanma önlemi için 5 dk'da bir ±9 px kayma.
- Arka ekran saati kapalıyken de servis yalnızca kilit ekranı saati için çalışabilir; "Durdur" arka ekran saatini
  durdurur, kilit ekranı saati ayarından ayrıca kapatılır. Açılışta (Shizuku gelince) devam eder.
- Birim testleri 63'e çıktı (yerleşim, ekranda kalma, güç tuşu/cep kuralı, pil, parlaklık).

# V3.1.1-beta (versionCode 32) — yerleşim

- Saat imza ile birlikte **%10 büyütüldü** (V2 boyutuna göre %110) ve **kamera kesitinin sağındaki alanda yatay,
  panelde dikey ortalandı**. Varsayılan kesit kenarıyla içerik x 374–918, y 71–525 aralığında (V3.1.0'da x 316–810,
  y 74–487). Önce/sonra: `design/once_sonra_v311.png`.
- Kamera kesiti telefonun ekran bilgisinden (`Display.getCutout()`) okunur; bildirilmezse 316 px kullanılır (onaylı V2'de
  imzanın başladığı kenar; Xiaomi 17 Pro'nun bildirdiği 296/904 px oranıyla da uyumlu). Tanı kaydında ve raporda yazar.
- Uygulamaya **Saat boyutu** (%100–%120), **Yatay** ve **Dikey ince ayar** (±40 px) eklendi; değişiklik arka ekrana
  anında uygulanır, uygulamadaki önizleme aynı yerleşimi gösterir. İçerik hiçbir ayarda panelden taşmaz.
- Tasarımın kendisi (kadran, renkler, ibreler, imza) değişmedi; yalnızca boyut ve konum.

# Değişiklik listesi — V3 → V3.1.0-beta (versionCode 31)

## Kök neden düzeltmeleri
- **Karartılmış panelde donma:** panel `DOZE / DOZE_SUSPEND / ON_SUSPEND` iken 8 Hz çizim durur, saniye ibresi gizlenir,
  her dakika başında kesin alarm (`setExactAndAllowWhileIdle`) + 300 ms `DRAW_WAKE_LOCK` ile yeni kare panele itilir.
  Kararma anında, saat/saat dilimi değişince ve saat tekrar öne gelince de kare itilir. (`ClockActivity`, `MinuteAlarm`)
- **Xiaomi başlatıcısının saati kapatması:** saat arka ekranda göründüğünde `am stack list` okunur; Xiaomi başlatıcısı
  saatin altındaysa `com.xiaomi.subscreencenter` bir kez yeniden başlatılır (kullanıcı seçeneği, açık gelir).
- **Kilitli telefonda açılamama:** doğrudan açılış olmazsa ana ekranda görünmez/dokunulmaz açıp `am display move-stack`
  ile arka ekrana taşıma. 1,5 sn'de görünmeyen doğrudan açılış 30 dk boyunca taşıma yoluna düşer.
- **Shizuku `waitFor(timeout)` hatası:** Shizuku uzak süreci bunu desteklemiyordu (V3 her denetimde
  IllegalArgumentException alırdı). Yeni `Shell`: bekleme ve stdout/stderr okuma ayrı iş parçacıklarında, 5 sn sınır,
  `am` çıktısında `Error/Exception/SecurityException` satırları başarısızlık sayılır (çıkış kodu 0 olsa bile).
- **Denetim yalnızca panel ON iken çalışıyordu:** artık olay güdümlü; panel durumundan bağımsız karar tablosu (`Policy.decide`).

## Mimari
- Çizim ve koruma ayrıldı: `ClockView/ClockRenderer` (çizim), `ClockActivity` (arka ekran penceresi),
  `KeeperService` (yerleştirme + izleme, hiç çizmez).
- Olaylar: `DisplayListener` (ekleme/çıkarma/durum), `miui.intent.action.SUB_SCREEN_ON`, `USER_PRESENT`,
  `SCREEN_ON/OFF`, Shizuku binder alındı/koptu/izin, saatin onStart/onStop/onDestroy/onNewIntent ve kare-commit
  heartbeat'i. 15 sn polling kaldırıldı; 30 sn yalnız güvenlik ağı.
- Sınırlı yeniden deneme: 2-5-10-20-40-80-160-300-300 sn, 10. hatada bekleme; ekran parlayınca, kilit açılınca,
  Shizuku dönünce veya "Yeniden dene" ile sıfırlanır. Aynı saate en fazla 5 sn'de bir yeniden açma.
- Tek kullanımlık token: her açılış yeni UUID; eski/izinsiz açılan saat kendini kapatır (dışa açık etkinlik güvenliği).
- `singleInstance` + ayrı `taskAffinity` + `excludeFromRecents`; yapılandırma değişikliğinde temiz yeniden oluşturma.
- Donma algılama: görünür ve parlak panelde 4 sn kare yoksa yeniden çiz, sürerse yeniden aç.
- Yabancı uygulamaya yol verme: arka ekranda başka uygulama (MRSS ile taşınan, Xiaomi Kamera) öndeyse üstüne açılmaz.
- Dinamik arka ekran keşfi (`RearDisplayPick`): ana olmayan, özel olmayan, 976×596 ekran; hatırlanan; elle seçim.
- Açılışta / güncelleme sonrası devam (`BootReceiver`), sistem yeniden başlatırsa `START_STICKY` ile devam.
- Durdurunca: Xiaomi parlak kalma süresi geri yüklenir, Xiaomi arka ekran başlatıcısı geri getirilir.

## Görsel (tasarım korunarak)
- Yerleşim V2 ile aynı (contain-fit); pencere tüm paneli kaplar (`LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS`) — böylece
  kamera kesiti pencereyi daraltıp yerleşimi kaydıramaz. Onaylı gerçek ekran görüntüsüyle 0,0 px kaymayla doğrulandı.
- İbreler V2 SVG'ye birebir: altın degrade durakları (#e1a17d / .45 #fff5e6 / .5 #f4c3a3 / #a95129), 1 px #e8a47b kontur,
  #fff2df parlama, yelkovan genişliği 7 (V3'te 8'di), çift katmanlı pim (r24 + r18, V3'te r18 yoktu), saniye ibresi
  degrade + #ffd9bc kontur, merkez noktası konturu. (V3'te degrade ters ve farklıydı.)
- Kadran PNG'sindeki eski ibre izleri temizlendi: 2 yönündeki leke (4 yönü indeksinin dikey aynasıyla onarıldı),
  AUTOMATIC solundaki çizik (A harfi kendi simetrisinden onarıldı), GENÈVE solundaki silik gölge bandı, merkezdeki eski
  pim ve iki ibre kökü. Kadranın geri kalanı bit düzeyinde aynı. Orijinal: `design/dial_v2_original.png`.
- Kadran mipmap ile ölçeklenir (ince noktalar daha düzgün); kare başına nesne ayırma yok.

## Kullanım
- Uzun basınca hemen durma yerine: ilk uzun basış uyarı gösterir, 3 sn içinde ikincisi durdurur.
- Arka ekranda Geri hareketi yok sayılır.
- Otomatik loş mod (10/30/60 sn), deneysel pencere parlaklığı, kilit açıkken parlak tutma, Xiaomi parlak kalma süresi.
- Tanı kaydı (800 satır, uygulamaya özel dosya) ve paylaşılabilir tanı raporu.

## Derleme
- Gradle wrapper 8.11.1 eklendi (CI'da resmi wrapper doğrulaması + yayımlanan dağıtım SHA-256 kontrolü).
- Sabit beta imza anahtarı (sürüm yükseltme için). `versionCode 31`, `versionName 3.1.0-beta`.
- İzinler: `WAKE_LOCK`, `USE_EXACT_ALARM` (saat uygulaması), `RECEIVE_BOOT_COMPLETED`,
  `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` eklendi. İnternet izni yine yok.
- Birim testleri 4'ten 48'e çıktı.
