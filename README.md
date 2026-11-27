# Aşil Mobile (APK) — Android AI asistanı · Aşama 1, 2 ve 4 (kısmi): Çekirdek, Derin Arama, Hafıza

Telefonunun içinde çalışan Aşil: söylediklerini anlar, telefonda işlemi yapar, finans sorularını Eon Finans motoruyla cevaplar. Mağazasız, APK olarak kurulur. APK, GitHub'da bulutta otomatik derlenir.

> **Durum:** Mantık katmanı 279 otomatik testle doğrulandı (105 Türkçe komut, 52 derin arama, 43 hafıza / sürekli konuşma / asistan testi). **APK bu ortamda derlenmedi ve gerçek telefonda denenmedi**; Java kodu yalnızca sözdizimi açısından kontrol edildi. Ayrıntılar: `DURUM_RAPORU.md` · Cihaz testleri: `CIHAZ_TEST_SENARYOLARI.md`.

**v0.4'te eklenenler:** Kişisel hafıza ("Eşimin adı Ayşe" → "eşimi ara" Ayşe'yi arar; "Gökmen müşterim" → müşteri listesinde kullanılır; şifre/kart/IBAN/kimlik no asla kaydedilmez; İzin Merkezi'nden görüntüle/düzenle/sil), sürekli konuşma modu (isteğe bağlı), tam asistan servisi (VoiceInteractionService: Aşil "Dijital asistan" listesine girer; sesle yazma Google tanımasına aktarılır).

**Aşama 2'de eklenenler (v0.3):** Derin Arama — telefondaki SMS, arama geçmişi, rehber, takvim, WhatsApp bildirimleri ve içe aktarılan WhatsApp sohbetleri, seçtiğin klasörlerdeki dosyalar ve fotoğraf adlarında Türkçe arama (ek, eşanlamlı ve yazım hatası toleransı, tarih aralığı, kişiye göre gruplama). Tamamen cihaz içinde.

**Aşama 1'de eklenenler:** çoklu görev planı ("yarın sekizde uyandır, dokuzda Serhat'ı aramamı hatırlat ve 1.500 TL benzini finansa işle"), hatırlatıcı, takvim, YouTube, SMS, ses seviyesi, Wi-Fi/Bluetooth paneli, ev/iş navigasyonu, iptal/sonlandır/geri al, Yetenek Yöneticisi, İzin Merkezi, işlem geçmişi, varsayılan asistan girişi.

## Neler yapabiliyor

| Söylediğin | Ne olur | Not |
|---|---|---|
| "Hey Aşil" | Uygulama kapalıyken bile duyar, "Efendim?" der | Telefonda çalışan Vosk Türkçe modeli; bildirim çubuğunda "Aşil dinliyor" görünür |
| "Ahmet'i ara", "annemi ara", "0532… ara" | Rehberden bulur, **onay ister**, arar | Aynı adlı iki kişide hangisi diye sorar |
| "WhatsApp'tan Ahmet'e akşam geliyorum yaz" | **Onay ister**, sohbeti mesaj yazılı halde açar | Otomatik gönderim isteğe bağlı (aşağıda) |
| "WhatsApp'ta Ahmet'in kira hakkındaki mesajını bul" | Telefondaki bildirim arşivinde arar, en sonuncuyu okur | Yalnızca izin verildikten sonra bildirim olarak gelen mesajlar |
| "Ahmet ile olan WhatsApp sohbetini aç" | Sohbeti açar | |
| "YouTube müzikten Tarkan aç", "müzik aç" | YouTube Music'te arar ve çalar | Uygulama yoksa web sürümü |
| "Finans programlarını aç" | Eon Finans ekranına geçer | Diğer uygulamalar: "Instagram'ı aç" |
| "Bugün hava kaç derece", "yarın Eskişehir'de hava nasıl" | Konuma veya şehre göre söyler | Open-Meteo (ücretsiz, anahtarsız) |
| "Kadıköy'e rota ayarla", "beni Taksim'e yürüyerek götür" | Google Haritalar navigasyonu başlatır | |
| "Sabah 7 buçuğa alarm kur", "10 dakikalık zamanlayıcı kur" | Saat uygulamasında kurar | |
| "Feneri aç / kapat" | Fener | |
| "Gökmen ile yaptığım WhatsApp konuşmalarını getir" | Cihaz içi dizinde arar | WhatsApp: bildirimler + içe aktardığın sohbetler |
| "Perlantis kelimesinin geçtiği bütün konuşmaları bul" | WhatsApp ve SMS'te arar | SMS yalnızca APK sürümünde |
| "Geçen ay kimlerle fiyat konuştum?" | Kişiye göre gruplar: "Serhat (3), Gökmen (1)" | fiyat → ücret, teklif, pazarlık, indirim… |
| "Bana gönderilen tapu belgelerini bul" | Seçili klasörler + WhatsApp belge bildirimleri | PDF içi metin henüz aranmıyor |
| "Geçen hafta görüştüğüm müşterileri listele" | Arama geçmişi + takvim, kişiye göre | Müşteri ayrımı EON CRM bağlanınca |
| "Ahmet ile en son ne konuşmuştuk?" | En son mesajı ve kimin yazdığını okur | |
| "Gökmen'in numarası ne" | Rehberden söyler | |
| "Eşimin adı Ayşe" → "Eşimi ara" | Hafızaya yazar; sonra rehberdeki Ayşe için onay ister | Hafıza yalnızca telefonda |
| "Gökmen müşterim" | Müşteri olarak işaretler | "Görüştüğüm müşteriler" bununla süzülür |
| "Bunu hatırla: Perlantis toplantısı salı" / "Benim hakkımda ne biliyorsun" / "Patronumu unut" | Not alır / listeler / siler | Şifre, kart, IBAN, kimlik no reddedilir |
| "Bu ay markete ne kadar harcadım" | Finans niyet motoru cevaplar | Eon Finans kodu bağlanınca |

**Güvenlik:** Arama ve WhatsApp mesajı her zaman onay ister. "Tamam ama yapma" gibi çelişkili cevaplar onay sayılmaz. Araya başka komut girerse bekleyen işlem iptal olur. Rehber, mesajlar ve bildirim arşivi telefondan çıkmaz; telefon komutları Groq'a hiç gitmez.

## Yapı

```
www/                         Uygulama ekranı (Capacitor web katmanı)
  index.html, asil-uygulama.mjs   Aşil kartı, mikrofon, Hey Aşil anahtarı, izin paneli, sohbet
  asil-ayar.mjs                   Tek ayar dosyası (sunucu adresi, uyanma ifadeleri, ses)
  asil-telefon/                   Telefon komutları: ayrıştırıcı, asistan (onay kuralları), yönlendirici, hava, eklenti köprüsü
  asil/niyet/src                  Finans niyet motoru v17.0.3 (istemci dosyaları)
  asil/ses/src                    Supertonic ses motoru v17.2.2
plugins/asil-telefon/        Yerel Android eklentisi (Java)
  AsilTelefonPlugin.java          Arama, WhatsApp, rehber, uygulamalar, müzik, rota, alarm, fener, konuşma tanıma, izinler
  DinlemeServisi.java             Hey Aşil: mikrofonlu ön plan servisi + Vosk
  BildirimDinleyici/Deposu.java   WhatsApp bildirim arşivi (isteğe bağlı, telefonda)
  WhatsAppGonderici.java          Otomatik Gönder (isteğe bağlı erişilebilirlik servisi)
.github/workflows/apk.yml    Bulutta APK derleme
scripts/vosk-model-indir.sh  Türkçe Vosk modeli (derlemede otomatik)
test/telefon.test.mjs        51 test
test/niyet-100.test.mjs      130 test (105 Türkçe komut + çoklu görev + uçtan uca + yetenekler)
```

## APK'yı nasıl alırsın (bilgisayar kurulumu yok)

1. **GitHub hesabı** aç (ücretsiz) ve yeni bir **özel (private)** depo oluştur: ör. `asil-android`.
2. Bu klasörün içeriğini depoya yükle. Tarayıcıdan: depo sayfasında **Add file → Upload files**, klasördeki her şeyi sürükle bırak, **Commit changes**. (Gizli `.github` klasörünün de yüklendiğinden emin ol; görünmüyorsa GitHub Desktop uygulamasıyla yükle.)
3. Depoda **Actions** sekmesine gir. "Aşil APK" iş akışı otomatik başlar (yaklaşık 10–15 dk). Başlamazsa **Run workflow**.
4. Bitince iş akışının sayfasında en altta **Artifacts → asil-apk** dosyasını indir, zip'i aç, içindeki `.apk` dosyasını telefonuna at (WhatsApp/Drive).
5. Telefonda APK'ya dokun → "Bilinmeyen kaynaklardan yüklemeye izin ver" → **Yükle**.
6. Aşil'i aç → sağ üstteki ⚙︎ → izinleri sırayla ver → **Hey Aşil: Aç**.

Derleme kırmızı (başarısız) biterse: iş akışı sayfasındaki hata kaydını kopyalayıp bana gönder, düzeltirim.

## İzinler ve neden

| İzin | Ne için | Zorunlu mu |
|---|---|---|
| Mikrofon | Sesli komut, Hey Aşil | Evet |
| Bildirimler | "Aşil dinliyor" bildirimi (Android 13+) | Hey Aşil için evet |
| Rehber | "Ahmet'i ara", WhatsApp | Arama/mesaj için |
| Doğrudan arama | Onaydan sonra direkt arar; yoksa arama ekranı açılır | Hayır |
| Diğer uygulamaların üzerinde göster | Uygulama kapalıyken Hey Aşil deyince açılması; yoksa bildirim gelir | Önerilir |
| Bildirim erişimi | WhatsApp yazışma bulma | Hayır |
| Erişilebilirlik | WhatsApp otomatik Gönder | Hayır |
| Pil kısıtlaması | Xiaomi/Samsung'un servisi kapatmaması | Önerilir |
| Konum (yaklaşık) | Şehir söylemeden hava durumu | Hayır |
| SMS okuma (yalnızca APK) | SMS'lerde arama | Hayır |
| Arama geçmişi (yalnızca APK) | "Dün kimi aradım", görüşülen kişiler | Hayır |
| Fotoğraflar | Fotoğraf adı/albüm/tarihine göre arama | Hayır |
| Klasör seçimi | Belge arama (yalnızca seçtiğin klasörler) | Hayır |

## Bilinen sınırlar (dürüst liste)

- **WhatsApp geçmişi:** WhatsApp'ın kendi mesaj geçmişine hiçbir uygulama erişemez. "Yazışma bul" yalnızca izin verildikten sonra bildirim olarak gelen mesajları bulur; sessize alınmış sohbetler ve kendi gönderdiklerin arşive girmez.
- **Derin arama kapsamı:** Arama yalnızca dizine girmiş kayıtlarda yapılır. WhatsApp için bildirim arşivi ve "Sohbeti dışa aktar" ile verdiğin dosyalar; belgeler için yalnızca seçtiğin klasörlerin dosya adları (PDF içeriği değil); fotoğraflarda yalnızca ad/albüm/tarih (görüntü tanıma yok). Anlamsal arama, eşanlamlı listesi + kök eşleştirmedir; vektör modeli yok. Erişilemeyen kaynak varsa Aşil bunu yanıtında söyler.
- **Dizin güvenliği:** Arama dizini uygulamanın özel klasöründe (başka uygulamalar okuyamaz; Android'in disk şifrelemesiyle korunur). Ayrıca uygulama içi şifreleme yok — FTS dizini şifreli metinde arama yapamaz. İzin Merkezi > Dizini sil ile tamamen silinir.
- **WhatsApp otomatik gönderim:** Erişilebilirlik servisiyle Gönder düğmesine basar. WhatsApp arayüzü değişirse çalışmayabilir; o zaman mesaj yazılı kalır, sen gönderirsin. Varsayılan kapalı (`asil-ayar.mjs`).
- **"Aşil" kelimesi:** Vosk Türkçe modelinin sözlüğünde "aşil" kelimesi yoksa uyanma çalışmayabilir. Gerçek telefonda denemede sorun çıkarsa uyanma ifadesini değiştiririz (ör. "hey asistan").
- **Telefon yeniden başlayınca:** Android 14+ kuralı nedeniyle Hey Aşil'in tekrar başlaması için uygulamayı bir kez açman gerekir.
- **Kilit ekranı:** Telefon kilitliyken Aşil açılabilir ama arama/WhatsApp için kilidi açman gerekebilir.
- **Konuşma tanıma (komut):** Telefonun Google konuşma tanımasını kullanır; çoğu telefonda internet ister ve ücretsizdir.
- **Pil:** Sürekli dinleme pil tüketir.
- **Google 2027 kuralı:** Mağaza dışı kurulumlar için geliştirici doğrulaması Türkiye'ye geldiğinde Android Developer Console hesabı (bir kerelik 25 $) gerekebilir. Kendi cihazına USB ile (ADB) kurulum etkilenmez.
- **Eon Finans:** Kaynak kodu gelince `www/` içine yerleştirilecek ve `window.EonFinans` köprüsü (sorguCalistir, hedefBul, islemUygula, hassasTerimler) bağlanacak. O zamana kadar finans soruları "henüz bağlı değil" yanıtı alır.

## Ücretler

Hepsi ücretsiz: GitHub (özel depo ve Actions dakikaları ücretsiz kotada), Capacitor, Vosk (Apache 2.0), Open-Meteo (ticari olmayan kullanım), Android konuşma tanıma, Supertonic ses (OpenRAIL-M). Groq yalnızca finans sorularında, mevcut kullanımın kadar.

## Testler

```bash
npm test     # 279 test
```
Testler sahte Android eklentisiyle çalışır; gerçek telefon testi değildir.
