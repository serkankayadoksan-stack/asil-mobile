// Aşil Mobile eğitim verisi — Aşama 1 (mevcut telefon yetenekleri).
// Her yetenek: egitim (geliştirirken bakılan cümleler) + sinav (geliştirirken BAKILMAYAN, ayrı söyleyişler).
// Öğe: "cümle" (beklenen = yeteneğin adı) | ["cümle", "başka_etiket"] | ["cümle", "etiket", {alan: değer}]
// Söyleyiş türleri karışık: düzgün, günlük, kısa, "Aşil," / "Hey Aşil" ile başlayan, ses tanımanın bozduğu yazımlar.

export const VERI = {
  ara: {
    egitim: [
      ["Ahmet'i ara", 'ara', { kisi: 'ahmet' }], 'annemi ara', 'babamı arar mısın', "Gökmen Bey'i ara", 'Serhat abiyi ara', "Mehmet'i telefonla ara",
      'Hey Aşil, Zeynep\'i ara', 'Aşil annemi ara', 'eşimi ara', 'ofisi ara', 'kardeşimi arar mısın', "Ali'yi arayabilir misin",
      'babamı telefonla ara', 'ablamı ara lütfen', 'Hasan amcayı ara', 'Ahmet Yılmaz\'ı ara', 'teyzemi ara', 'dayımı arar mısın',
      'Fatma hanımı ara', 'muhasebeciyi ara', 'Kemal\'i ara', 'Büşra\'yı ara', 'Emre\'yi telefon et', 'Ayşe\'yi ara',
      'Murat\'ı arar mısın lütfen', 'annemi hemen ara', 'Can\'ı ara', 'Elif\'i ara', 'Osman abiyi arar mısın', 'Cem\'i ara',
      '0532 123 45 67 ara', 'Gökmeni ara',
    ],
    sinav: [
      'Selin\'i ara', 'Hey Aşil, Burak\'ı arar mısın', 'annemi bir ara', 'babamı arayabilir misin', 'ustayı ara', 'Deniz\'i telefonla ara',
      'Hakan\'ı aramanı istiyorum', 'Sevgi teyzeyi ara', 'abimi ara', 'Ozan\'ı çevir', 'eşimi arar mısın', 'Yusuf\'u ara',
    ],
  },
  whatsapp_mesaj: {
    egitim: [
      ["WhatsApp'tan Ahmet'e akşam geliyorum yaz", 'whatsapp_mesaj', { kisi: 'ahmet', metin: 'akşam geliyorum' }],
      "whatsapptan Serhat'a yarın görüşelim yaz", "WhatsApp'tan anneme geldim yaz", "vatsaptan Ahmet'e geliyorum yaz", "Mehmet'e WhatsApp'tan tamam yaz",
      "WhatsApp'tan eşime yoldayım diye mesaj at", "whatsapp'tan Zeynep'e teşekkürler yaz", "WhatsApp'tan babama aradım yaz",
      "WhatsApp'tan Gökmen'e dosyayı gönderdim yaz", "whatsappdan Ali'ye geç kalacağım yaz", "WhatsApp'tan ofise 10 dakikaya oradayım yaz",
      "WhatsApp'tan Ayşe'ye mesaj at", "whatsapp'tan Kemal'e yaz", "WhatsApp'tan ablama akşam yemeğe geliyoruz yaz", "watsaptan Can'a nerdesin yaz",
      "WhatsApp'tan Murat'a toplantı iptal oldu diye yaz", "WhatsApp'tan Elif'e iyi ki doğdun yaz", "WhatsApp'tan Hasan'a fiyatı gönderiyorum yaz",
      "WhatsApp'tan kardeşime beni ara yaz", "Aşil, WhatsApp'tan anneme geliyorum yaz", "WhatsApp'tan Fatma'ya tapu hazır yaz",
      "WhatsApp'tan Osman'a yarın uğrarım yaz", "WhatsApp'tan Emre'ye görüşürüz gönder", "WhatsApp'tan Cem'e mesaj gönder",
      "WhatsApp'tan Büşra'ya müsait misin yaz", "WhatsApp'tan teyzeme selam yaz", "WhatsApp'tan dayıma geliyorum yaz",
      "WhatsApp'tan Serhat'a ilan linkini atacağım yaz", "WhatsApp'tan Mehmet'e evdeyim yaz", "whatsapptan anneme mesaj yaz",
    ],
    sinav: [
      "WhatsApp'tan Selin'e birazdan çıkıyorum yaz", "vatsaptan babama tamam yaz", "WhatsApp'tan Burak'a sunum hazır diye mesaj at",
      "whatsappdan eşime ekmek alıyorum yaz", "WhatsApp'tan Deniz'e yarın konuşuruz gönder", "WhatsApp'tan ustaya saat kaçta gelirsin yaz",
      "WhatsApp'tan Hakan'a mesaj at", "Hey Aşil, WhatsApp'tan abime geliyorum yaz", "WhatsApp'tan Yusuf'a anahtarı bıraktım yaz",
      "WhatsApp'tan Sevgi'ye teşekkür ederim yaz",
    ],
  },
  whatsapp_bul: {
    egitim: [
      'Gökmen ile yaptığım WhatsApp konuşmalarını getir', "WhatsApp'ta Ahmet'in kira hakkındaki mesajını bul", 'WhatsApp\'ta Serhat\'tan gelen mesajları göster',
      'whatsapptan içinde tapu geçen mesajları bul', 'Ahmet ile WhatsApp yazışmalarımı bul', "WhatsApp'ta annemin mesajlarını göster",
      "WhatsApp'ta Mehmet'in gönderdiği adresi bul", 'Gökmen\'le WhatsApp\'ta ne konuştuk', "WhatsApp'ta fiyat geçen mesajları bul",
      "WhatsApp'ta dün gelen mesajları göster", "WhatsApp'ta Zeynep'ten gelen son mesajı bul", "WhatsApp'ta Kemal ile konuşmamı getir",
      "WhatsApp'ta Ali'nin attığı konumu bul", "WhatsApp'ta Murat'ın sözleşme mesajını bul", "WhatsApp'ta geçen hafta gelen mesajları bul",
      "WhatsApp'ta Ayşe'nin mesajlarını bul", "WhatsApp'ta randevu geçen mesajı bul", "WhatsApp'ta Hasan ile yazışmayı göster",
      "WhatsApp'ta Elif'in mesajını getir", "WhatsApp'ta Fatma'dan gelen mesajları göster", "WhatsApp'ta Can'ın mesajlarını bul",
      "WhatsApp'ta Emre'nin gönderdiği fiyatı bul", "WhatsApp'ta Cem ile ilgili mesajları bul", "WhatsApp'ta Büşra'nın yazdıklarını göster",
      "WhatsApp'ta ofis grubundaki mesajları bul", "WhatsApp'ta Osman'ın dün attığı mesajı bul", "WhatsApp'ta babamın mesajını bul",
      "WhatsApp'ta eşimin yazdığı listeyi bul", "WhatsApp'ta daire geçen mesajları getir", "WhatsApp'ta Serhat'ın kira mesajını bul",
    ],
    sinav: [
      "WhatsApp'ta Selin'in mesajlarını göster", 'Burak ile WhatsApp konuşmalarımı getir', "WhatsApp'ta içinde komisyon geçen mesajları bul",
      "WhatsApp'ta Deniz'den gelen mesajı bul", "WhatsApp'ta Hakan'ın attığı adresi bul", "WhatsApp'ta abimin dün yazdığını göster",
      "WhatsApp'ta ustanın gönderdiği fiyatı bul", "WhatsApp'ta Yusuf ile yazışmalarımı göster", "WhatsApp'ta geçen ay gelen mesajları bul",
      "WhatsApp'ta Sevgi'nin mesajını bul",
    ],
  },
  sms: {
    egitim: [
      ["Ahmet'e SMS ile geliyorum yaz", 'sms', { kisi: 'ahmet' }], "anneme sms gönder", "kısa mesaj ile Serhat'a tamam yaz", "Ayşe'ye SMS ile geliyorum yaz",
      "babama SMS at", "Mehmet'e sms yaz", "eşime kısa mesaj gönder", "Gökmen'e SMS ile toplantı saat üçte yaz", "Zeynep'e mesaj ile teşekkürler yaz",
      "Ali'ye SMS gönder: yoldayım", "anneme SMS ile akşam geliyorum yaz", "Kemal'e sms ile beni ara yaz", "Murat'a SMS at",
      "kardeşime SMS ile tamam yaz", "Hasan'a SMS ile adres gönderiyorum yaz", "Elif'e kısa mesaj at", "Fatma'ya SMS yaz",
      "Can'a SMS ile geç kalacağım yaz", "Emre'ye SMS ile müsait misin yaz", "Cem'e sms gönder", "Büşra'ya kısa mesajla geldim yaz",
      "Osman'a SMS ile yarın uğrarım yaz", "teyzeme SMS ile selam yaz", "dayıma SMS gönder", "ofise SMS ile 5 dakikaya oradayım yaz",
      "ablama sms at", "Serhat'a SMS ile fiyatı yaz", "Aşil, anneme SMS ile geldim yaz", "eşime sms ile ekmek aldım yaz", "babama kısa mesaj yaz",
    ],
    sinav: [
      "Selin'e SMS ile birazdan çıkıyorum yaz", "Burak'a kısa mesaj at", "abime SMS ile tamam yaz", "Deniz'e sms gönder: yarın görüşürüz",
      "ustaya SMS ile saat kaçta gelirsin yaz", "Hakan'a SMS at", "Yusuf'a kısa mesajla anahtar kapıda yaz", "Sevgi'ye SMS ile teşekkürler yaz",
      "eşime SMS ile yoldayım yaz", "anneme kısa mesaj gönder",
    ],
  },
  alarm: {
    egitim: [
      'Yarın sabah yedi buçukta beni uyandır', "sabah 6'da alarm kur", 'akşam sekizde alarm kur', "7:15'e alarm kur", 'beni dokuzda uyandır',
      'pazartesi sabah yedide uyandır', "yarın 7'de uyandır", "sabah 8'e alarm kur", 'beni altıda uyandır', "06:30'a alarm kur",
      'yarın sabah altı buçukta alarm kur', 'saat beşte uyandır', 'beni yarın erkenden yedide kaldır', "alarm kur sabah 7", 'sabah yediye alarm',
      "yarın 6.45'te uyandır", 'beni sekiz buçukta uyandır', 'cuma sabah yedide uyandır', "sabah 5:30'a alarm kur", 'akşam dokuza alarm kur',
      "Aşil yarın sabah 7'de uyandır", 'öğlen birde alarm kur', 'beni saat yedide uyandırır mısın', "yarın sabah 9'a alarm kurar mısın",
      'sabah 7 buçukta uyandır', 'beni 7\'de uyandır', "alarmı 6'ya kur", 'yarın için 7 alarmı kur', 'saat 10\'da beni uyandır', 'sabah altıya alarm kur',
    ],
    sinav: [
      'yarın sabah sekizde beni uyandır', "sabah 7.20'ye alarm kur", 'beni beş buçukta uyandır', 'pazar sabah dokuzda uyandır',
      "akşam 6'ya alarm kur", "Hey Aşil, yarın 6'da uyandır", 'salı sabah yedide alarm kur', "beni 8'de kaldır", "07:00'ye alarm", 'beni on birde uyandır',
    ],
  },
  zamanlayici: {
    egitim: [
      '10 dakikalık zamanlayıcı kur', 'beş dakikalık zamanlayıcı kur', '30 saniyelik sayaç kur', 'bir saatlik zamanlayıcı kur', '15 dakika zamanlayıcı',
      '20 dakikalık sayaç başlat', '3 dakikalık zamanlayıcı', 'yarım saatlik zamanlayıcı kur', '45 dakikalık zamanlayıcı kur', '2 dakika zamanlayıcı başlat',
      'on dakika zamanlayıcı kur', 'zamanlayıcıyı 25 dakikaya kur', '1 dakikalık sayaç', '90 saniyelik zamanlayıcı', 'zamanlayıcı kur 12 dakika',
      '40 dakikalık sayaç kur', 'yedi dakikalık zamanlayıcı', '1 saat 30 dakikalık zamanlayıcı kur', 'sekiz dakika sayaç başlat', '60 dakikalık zamanlayıcı',
      'Aşil 5 dakikalık zamanlayıcı kur', 'çay için 10 dakikalık zamanlayıcı kur', 'yumurta için 6 dakika zamanlayıcı', '4 dakikalık zamanlayıcı başlat',
      'zamanlayıcı başlat 30 dakika', '35 dakikalık zamanlayıcı kur', 'iki dakikalık sayaç kur', 'dokuz dakikalık zamanlayıcı', '50 dakikalık zamanlayıcı kur',
      'üç dakika sayaç',
    ],
    sinav: [
      '11 dakikalık zamanlayıcı kur', 'pilav için 18 dakika zamanlayıcı kur', 'bir dakikalık sayaç başlat', 'Hey Aşil, 25 dakikalık zamanlayıcı',
      'on beş dakikalık sayaç kur', '2 saatlik zamanlayıcı kur', '45 saniyelik zamanlayıcı', 'zamanlayıcı kur yirmi dakika', 'altı dakikalık zamanlayıcı başlat',
      '13 dakikalık sayaç',
    ],
  },
  hatirlatma: {
    egitim: [
      "dokuzda Serhat'ı aramamı hatırlat", "yarın akşam 8'de ilacımı içmemi hatırlat", "saat 3'te toplantıyı hatırlat", "cuma günü 10'da raporu hatırlat",
      '20 dakika sonra hatırlat', "yarın saat 3'te Ahmet'i aramayı hatırlat", '10 dakika sonra ocağı hatırlat', "akşam 7'de spor için hatırlatıcı kur",
      "yarın sabah 9'da tapu randevusunu hatırlat", 'bir saat sonra çamaşırları hatırlat', "pazartesi 10'da Gökmen'i aramamı hatırlat",
      "bugün 5'te faturayı yatırmayı hatırlat", "yarın öğlen ekmek almayı hatırlat", "akşam 9'da annemi aramamı hatırlat", '30 dakika sonra beni uyar',
      "salı 14:00'te müşteri görüşmesini hatırlat", "yarın sabah 8'de arabayı yıkatmayı hatırlat", "saat 6'da çocukları almayı hatırlat",
      "3 aralık 14:00 için doktor randevusunu hatırlat", "yarın 11'de sunumu hatırlat", '15 dakika sonra kahveyi hatırlat',
      "Aşil yarın 10'da Mehmet'i aramayı hatırlat", "cumartesi 9'da pazara gitmeyi hatırlat", "akşam 8 buçukta maçı hatırlat",
      "yarın 4'te ilan fotoğraflarını çekmeyi hatırlat", "bugün akşam 7'de kargoyu almayı hatırlat", '2 saat sonra hatırlat',
      "perşembe 15:30'da Zeynep ile görüşmeyi hatırlat", "yarın sabah 10'da bankayı aramayı hatırlat", "saat 4'te çay demlemeyi hatırlat",
    ],
    sinav: [
      "yarın 9'da Selin'i aramamı hatırlat", '25 dakika sonra fırını hatırlat', "pazar 11'de kahvaltıyı hatırlat", "akşam 10'da ilacımı hatırlat",
      "yarın 2'de daire gösterimini hatırlat", "Hey Aşil, saat 5'te sporu hatırlat", '40 dakika sonra hatırlat', "çarşamba 9'da noteri hatırlat",
      "bugün 3 buçukta Burak'ı aramayı hatırlat", "yarın akşam 6'da faturayı hatırlat",
    ],
  },
  hatirlatma_yonetim: {
    egitim: [
      ['hatırlatmalarım neler', 'hatirlatma_liste'], ['hatırlatıcılarımı göster', 'hatirlatma_liste'], ['kurduğum hatırlatmalar', 'hatirlatma_liste'],
      ['hatırlatmaları listele', 'hatirlatma_liste'], ['hangi hatırlatmalar var', 'hatirlatma_liste'],
      ['hatırlatmayı iptal et', 'hatirlatma_iptal'], ['tüm hatırlatmaları sil', 'hatirlatma_iptal'], ['hatırlatmaları iptal et', 'hatirlatma_iptal'],
      ['son hatırlatmayı sil', 'hatirlatma_iptal'], ['bütün hatırlatıcıları kaldır', 'hatirlatma_iptal'],
    ],
    sinav: [['hatırlatmalarımı göster', 'hatirlatma_liste'], ['hatırlatmaları temizle', 'hatirlatma_iptal'], ['ne hatırlatacaksın', 'hatirlatma_liste']],
  },
  takvim_ekle: {
    egitim: [
      "Pazartesi saat 14.00'e toplantı ekle", "yarın 3'te Gökmen ile görüşme ekle", '3 aralık 10:00 diş randevusu ekle', "cumartesi öğlen 1'de buluşma planla",
      'takvime müşteri sunumu ekle', 'salı 16:30 perlantis toplantısı oluştur', "yarın 10'da tapu randevusu ekle", "takvime cuma 15:00 noter ekle",
      "perşembe 11'de daire gösterimi ekle", "çarşamba 9:30'a ekip toplantısı ekle", "takvime yarın akşam 7 yemek ekle", "5 aralık 14:00'e banka randevusu ekle",
      "pazartesi 10'a Ahmet ile görüşme ekle", "takvimime salı 13:00 öğle yemeği ekle", "yarın 16:00 müşteri ziyareti ekle", "cuma 9'da sunum ekle",
      "takvime 10 aralık doğum günü ekle", "gelecek pazartesi 14:30 toplantı ekle", "yarın 12'de Serhat ile buluşma ekle", "takvime cumartesi 10 kahvaltı ekle",
      "salı 15'te Zeynep ile toplantı oluştur", "perşembe 17:00'ye spor ekle", "takvime yarın 9:00 araç muayenesi ekle", "8 aralık 11:00 doktor ekle",
      "çarşamba 14'te ilan çekimi ekle", "takvime pazar 13:00 aile yemeği ekle", "yarın 18:30 maç ekle", "takvime cuma 16:00 kapanış ekle",
      "pazartesi 9'da haftalık toplantı ekle", "takvime 12 aralık 10:00 tapu ekle",
    ],
    sinav: [
      "yarın 11'de noter randevusu ekle", "takvime salı 14:00 Burak ile görüşme ekle", "cuma 10:30'a sunum toplantısı oluştur",
      "perşembe öğlen 12'de yemek ekle", "takvime 15 aralık 9:00 bakım ekle", "pazartesi 16'da Selin ile buluşma planla", "yarın 8:30 kahvaltı toplantısı ekle",
      "takvimime çarşamba 15:00 ziyaret ekle", "cumartesi 11'de gösterim ekle", "takvime gelecek cuma 13:00 öğle yemeği ekle",
    ],
  },
  rota: {
    egitim: [
      'Eskişehir Garına rota ayarla', 'Anadolu Üniversitesine yol tarifi', "Kadıköy'e rota ayarla", 'eve nasıl giderim', 'işe rota ayarla', 'Eve navigasyon başlat',
      "Espark'a rota", 'havalimanına yol tarifi ver', 'Odunpazarı\'na nasıl giderim', "Taksim'e rota oluştur", 'en yakın hastaneye rota',
      'Bağlar caddesine yol tarifi', "Ankara'ya rota ayarla", 'otogara nasıl giderim', 'ofise navigasyon başlat', "Kanatlı AVM'ye rota",
      'Sazova parkına yol tarifi', "Aşil, eve rota ayarla", 'tapu müdürlüğüne nasıl giderim', "Vadişehir'e rota çiz", 'Tepebaşı belediyesine yol tarifi',
      "İstanbul'a rota", 'şehir hastanesine nasıl giderim', "Çamlıca'ya rota ayarla", 'stadyuma yol tarifi', 'eve beni götür', "Bursa'ya navigasyon",
      'en yakın benzinliğe rota', "Batıkent'e rota ayarla", 'noterliğe nasıl giderim',
    ],
    sinav: [
      "Söğütönü'ne rota ayarla", 'adliyeye yol tarifi ver', 'işe nasıl giderim', "Hey Aşil, Kızılay'a rota", 'en yakın eczaneye nasıl giderim',
      "Atatürk Bulvarı'na navigasyon başlat", 'Porsuk çayına yol tarifi', "Konya'ya rota oluştur", 'organize sanayiye nasıl giderim', 'havaalanına rota ayarla',
    ],
  },
  uygulama_ac: {
    egitim: [
      "Instagram'ı aç", 'sahibinden uygulamasını aç', 'kamerayı aç', 'haritayı aç', "WhatsApp'ı aç", 'Spotify aç', 'galeriyi aç', 'Chrome\'u aç',
      "Gmail'i aç", 'Telegram\'ı aç', 'ayarları aç', 'hesap makinesini aç', 'Trendyol\'u aç', 'Netflix\'i aç', 'Facebook\'u aç', 'TikTok\'u aç',
      'Getir\'i aç', 'Yemeksepeti\'ni aç', 'BiTaksi\'yi aç', 'notları aç', 'dosyaları aç', 'Hepsiburada\'yı aç', 'Emlakjet\'i aç', 'Hepsiemlak uygulamasını aç',
      'Eon Finans\'ı aç', 'YouTube\'u aç', 'Aşil instagramı aç', 'saat uygulamasını aç', 'takvimi aç', 'sahibinden\'i başlat',
    ],
    sinav: [
      'Uber\'i aç', 'Twitter\'ı aç', 'mesajları aç', 'Hey Aşil, Spotify\'ı aç', 'rehberi aç', 'Google Haritalar\'ı aç', 'kamerayı başlat',
      'Telegram uygulamasını aç', 'sahibindeni aç', 'galeri uygulamasını aç',
    ],
  },
  muzik: {
    egitim: [
      'YouTube Müzikte Tarkan çal', 'Sezen Aksu çal', 'Barış Manço çal', 'Müslüm Gürses çal', 'YouTube Müzik\'te Duman çal', 'Teoman dinlet',
      'Ajda Pekkan çal', 'Zeki Müren oynat', 'Cem Karaca çal', 'Aşil, Tarkan çal', 'Manga çal', 'Mor ve Ötesi çal', 'Sertab Erener çal',
      'Kenan Doğulu çal', 'Hadise çal', 'Neşet Ertaş çal', 'Ferdi Tayfur çal', 'Mabel Matiz çal', 'Ezhel çal', 'Sıla çal', 'Gökhan Türkmen çal',
      'Yalın çal', 'Emre Aydın çal', 'Athena çal', 'Erkin Koray çal', 'Fikret Kızılok çal', 'Bülent Ersoy çal', 'Kayahan çal', 'Nilüfer çal', 'Mazhar Fuat Özkan çal',
    ],
    sinav: [
      'Hey Aşil, Sezen Aksu dinlet', 'YouTube Müzik\'ten Teoman çal', 'Pinhani çal', 'Selda Bağcan oynat', 'Ahmet Kaya çal', 'Edis çal',
      'Ceza çal', 'Funda Arar çal', 'Tarkan Kuzu Kuzu çal', 'Murat Boz çal',
    ],
  },
  youtube: {
    egitim: [
      "YouTube'da kedi videosu aç", "YouTube'da Eskişehir gezi videosu ara", "YouTube'da tavuk sote tarifi aç", "YouTube'da maç özeti aç",
      "YouTube'da Galatasaray özet ara", "YouTube'da kombi bakımı nasıl yapılır aç", "YouTube'da Barış Özcan aç", "YouTube'da haber izle",
      "YouTube'da yoga videosu aç", "YouTube'da çocuk şarkıları aç", "YouTube'da emlak fotoğrafçılığı ara", "YouTube'da Python dersi aç",
      "YouTube'da belgesel aç", "YouTube'da komik videolar aç", "YouTube'da araba incelemesi ara", "YouTube'da fıkra aç", "YouTube'da Ted konuşması aç",
      "YouTube'da sabah sporu ara", "YouTube'da mantı tarifi ara", "YouTube'da drone çekimi aç", "youtubeda kedi videosu aç", "YouTube'da Kuran aç",
      "YouTube'da Nasreddin Hoca aç", "YouTube'da iphone incelemesi ara", "YouTube'da futbol aç", "YouTube'da gece manzarası aç",
      "YouTube'da yemek tarifleri aç", "YouTube'da kamp videosu ara", "YouTube'da masal aç", "YouTube'da İngilizce dersi aç",
    ],
    sinav: [
      "YouTube'da köfte tarifi aç", "YouTube'da Fenerbahçe özet ara", "Hey Aşil, YouTube'da kedi videosu aç", "YouTube'da meditasyon aç",
      "YouTube'da dekorasyon fikirleri ara", "youtubede çocuk masalı aç", "YouTube'da tadilat videosu aç", "YouTube'da Eskişehir tanıtım ara",
      "YouTube'da hava durumu haberi aç", "YouTube'da gitar dersi aç",
    ],
  },
  fener: {
    egitim: [
      'feneri aç', 'feneri kapat', 'el fenerini aç', 'fener aç', 'fener kapat', 'ışığı aç', 'feneri yak', 'feneri söndür', 'telefonun fenerini aç',
      'Aşil feneri aç', 'fenerini açar mısın', 'el fenerini kapat', 'flaşı aç', 'feneri açar mısın', 'feneri kapatır mısın', 'fener', 'feneri aç lütfen',
      'karanlık feneri aç', 'Hey Aşil fener', 'fenerini kapat', 'flaş ışığını aç', 'flaşı kapat', 'feneri yakar mısın', 'lambayı aç', 'el feneri',
      'fener ışığını aç', 'fener ışığını kapat', 'feneri bir aç', 'feneri hemen aç', 'feneri kapa',
    ],
    sinav: ['el fenerini yak', 'Hey Aşil feneri kapat', 'flaş ışığını kapat', 'feneri kapatır mısın lütfen', 'telefon fenerini kapat', 'feneri açsana',
      'fener ışığı aç', 'feneri yaksana', 'el fenerini aç lütfen', 'fenerini aç'],
  },
  ses_seviyesi: {
    egitim: [
      'sesi aç', 'sesi kıs', 'sesi artır', 'sesi azalt', 'sesi kapat', 'sessize al', 'telefonu sessize al', 'sesi sonuna kadar aç', 'sesi yüzde 50 yap',
      'sesi biraz aç', 'sesi biraz kıs', 'medya sesini aç', 'zil sesini kıs', 'sesi yükselt', 'sesi düşür', 'titreşime al', 'sesi en aza indir',
      'Aşil sesi aç', 'sesi yarıya indir', 'sessiz moda al', 'sesi artırır mısın', 'sesi kısar mısın', 'zil sesini aç', 'sesi tamamen kapat',
      'sesi yüzde 30 yap', 'medya sesini kıs', 'ses seviyesini artır', 'ses seviyesini azalt', 'sesi maksimum yap', 'sesi açar mısın',
    ],
    sinav: ['sesi bir tık aç', 'Hey Aşil sesi kıs', 'telefonu titreşime al', 'sesi yüzde 70 yap', 'medya sesini artır', 'zil sesini kapat',
      'ses seviyesini düşür', 'sesi kısalt', 'sesi en yükseğe al', 'telefonu sessize alır mısın'],
  },
  ayar_paneli: {
    egitim: [
      'wifi aç', 'Wi-Fi ayarlarını aç', 'bluetooth aç', 'bluetooth\'u kapat', 'wifi kapat', 'mobil veriyi aç', 'interneti aç', 'Bluetooth ayarları',
      'kablosuz ağı aç', 'wifiyi aç', 'wi-fi kapat', 'mobil veriyi kapat', 'uçak modunu aç', 'konumu aç', 'bluetooth\'u aç', 'wifi ayarları',
      'Aşil wifi aç', 'bluetoothu kapat', 'internet ayarlarını aç', 'kablosuz ayarlarını aç', 'GPS\'i aç', 'konum ayarlarını aç', 'hotspot aç',
      'mobil veri ayarları', 'wifiyi kapat', 'bluetooth\'u açar mısın', 'wifi\'yi açar mısın', 'ekran parlaklığı ayarları', 'NFC\'yi aç', 'uçak modunu kapat',
    ],
    sinav: ['Hey Aşil bluetooth aç', 'kablosuzu kapat', 'wi fi aç', 'mobil interneti aç', 'konum servisini aç', 'wifi ayarlarını göster',
      'bluetooth ayarlarını aç', 'internetimi kapat', 'uçak moduna al', 'hücresel veriyi aç'],
  },
  hava: {
    egitim: [
      'Bugün hava nasıl', 'hava nasıl', 'yarın hava nasıl olacak', 'yağmur yağacak mı', 'bugün yağmur var mı', 'hava kaç derece', 'dışarısı soğuk mu',
      'hava durumu', 'yarın hava durumu', 'şemsiye almalı mıyım', 'bu akşam hava nasıl', 'hafta sonu hava nasıl', 'kar yağacak mı', 'bugün sıcak mı',
      'Aşil hava nasıl', 'Eskişehir hava durumu', 'İstanbul\'da hava nasıl', 'yarın yağmur yağacak mı', 'mont giymeli miyim', 'bugün güneşli mi',
      'hava açık mı', 'akşam yağmur yağar mı', 'rüzgar var mı', 'kaç derece', 'yarın kaç derece', 'bu hafta hava nasıl', 'bugün hava soğuk mu',
      'Ankara hava durumu', 'hava bozacak mı', 'sabah hava nasıl olacak',
    ],
    sinav: ['Hey Aşil bugün hava nasıl', 'dışarısı kaç derece', 'yarın kar var mı', 'bugün şemsiye lazım mı', 'Bursa\'da hava nasıl', 'akşama yağmur var mı',
      'hava ısınacak mı', 'yarın sabah hava nasıl', 'bugün dışarı soğuk mu', 'pazar günü hava nasıl'],
  },
  derin_arama: {
    egitim: [
      'Geçen ay kimlerle fiyat konuştum?', 'Tapu belgelerini bul', 'Ahmet ile konuşmalarımı getir', ['geçen hafta kim aradı', 'cagri_gecmisi'], 'kira sözleşmesini bul',
      'dün gelen SMS\'leri göster', 'Serhat\'tan gelen SMS\'leri bul', ['son aramalarımı göster', 'cagri_gecmisi'], 'bu hafta kimlerle konuştum', 'iskan belgesini bul',
      'ruhsat fotoğrafını bul', 'Gökmen ile en son ne konuştuk', 'geçen ay gelen mesajlarda komisyon geçenleri bul', 'kimlerle toplantı konuştum',
      'tapu geçen mesajları bul', 'Mehmet\'in gönderdiği belgeyi bul', 'sözleşme PDF\'ini bul', 'fatura belgelerini bul', ['dün kimleri aradım', 'cagri_gecmisi'],
      'bugün gelen mesajları göster', 'geçen hafta gelen SMS\'leri bul', ['Ahmet beni en son ne zaman aradı', 'cagri_gecmisi'], 'ekim ayındaki mesajlarda daire geçenleri bul',
      'kiracıyla konuşmalarımı getir', 'son 7 günde kimlerle konuştum', 'bana gönderilen tapu fotoğraflarını bul', 'teklif geçen mesajları bul',
      'banka SMS\'lerini bul', 'Zeynep\'le geçen ay ne konuştuk', 'telefondaki sözleşmeleri bul',
    ],
    sinav: ['geçen ay kimlerle kira konuştum', 'iskan fotoğrafını bul', 'Selin ile konuşmalarımı getir', ['dün kim aradı', 'cagri_gecmisi'], 'kat irtifakı belgesini bul',
      'Burak\'tan gelen SMS\'leri göster', 'bu ay kimlerle görüştüm', 'teklif PDF\'ini bul', ['son aramalarımı listele', 'cagri_gecmisi'], 'noter belgesini bul'],
  },
  hafiza: {
    egitim: [
      'Eşimin adı Ayşe', 'Gökmen müşterim', 'Benim hakkımda ne biliyorsun', 'Bunu hatırla: ofis şifresi kapının arkasında', 'annemin adı Fatma',
      'Serhat ortağım', 'babamın adı Hasan', 'kardeşimin adı Emre', 'Ahmet muhasebecim', 'bunu hatırla: araba Cuma muayeneye girecek',
      'ofisin adresi Bağlar caddesi 12', 'Zeynep kızım', 'Mehmet avukatım', 'doğum günüm 5 Mart', 'benim hakkımda neler kayıtlı', 'Kemal ev sahibim',
      'eşimin doğum günü 12 Haziran', 'bunu unutma: anahtar saksının altında', 'Can oğlum', 'Murat ustam', 'Elif kardeşimin eşi', 'ne biliyorsun benim hakkımda',
      'Büşra sekreterim', 'Osman komşum', 'Hasan Bey müşterim', ['not al: kombi servisi 0222 333 44 55', 'not_ekle'], 'Ali iş arkadaşım', 'teyzemin adı Sevgi',
      'en sevdiğim yemek mantı', 'Fatma Hanım kiracım',
    ],
    sinav: ['Selin kızım', 'abimin adı Murat', 'Burak çalışanım', 'bunu hatırla: otopark kartı torpidoda', 'benim hakkımda ne kayıtlı',
      'Deniz yeğenim', 'Hakan Bey bankacım', 'eşimin adı Selin', 'unutma: sigorta ocakta bitiyor', 'Yusuf müşterim'],
  },
  coklu: {
    egitim: [
      "Yarın sekizde uyandır, dokuzda Serhat'ı aramamı hatırlat", "feneri aç ve sesi kıs", "sabah 7'de uyandır ve hava nasıl söyle",
      "Ahmet'i ara sonra WhatsApp'tan anneme geliyorum yaz", "10 dakikalık zamanlayıcı kur ve sesi aç", "yarın 9'da uyandır ve 10'da toplantıyı hatırlat",
      "wifi aç ve YouTube'da haber aç", "sesi kapat ve feneri aç", "anneme SMS ile geliyorum yaz ve babamı ara", "takvime cuma 10 sunum ekle ve perşembe akşam hatırlat",
      "feneri kapat ve 5 dakikalık zamanlayıcı kur", "bluetooth aç ve Tarkan çal", "sabah 6'da uyandır, 7'de spor hatırlat",
      "Gökmen'i ara ve sonra Serhat'ı ara", "sesi aç ve YouTube'da maç özeti aç",
    ],
    sinav: ["sabah 8'de uyandır ve 9'da Selin'i aramamı hatırlat", "feneri aç sonra sesi aç", "Burak'ı ara ve WhatsApp'tan eşime yoldayım yaz",
      "wifi kapat ve 20 dakikalık zamanlayıcı kur", "yarın 7'de uyandır, hava nasıl olacak söyle"],
  },
  geri_al: {
    egitim: ['geri al', 'son işlemi geri al', 'yaptığını geri al', 'onu geri al', 'son yaptığını geri al', 'geri alır mısın', 'Aşil geri al', 'işlemi geri al',
      'son hatırlatıcıyı geri al', 'az önceki işlemi geri al'],
    sinav: ['son yaptığın işlemi geri al', 'Hey Aşil geri al', 'bunu geri al'],
  },
  rehber: {
    egitim: [
      "Ahmet'in numarası ne", 'annemin telefonu', "Mehmet'in telefon numarası", 'Ali numarasını ver', "Gökmen'in numarası ne", "Serhat'ın telefonu ne",
      "babamın numarası ne", "eşimin telefon numarası", "Zeynep'in numarası", "Kemal'in telefonu", "Ayşe'nin numarası ne", "Murat'ın telefon numarası ne",
      "Hasan'ın numarasını ver", "Elif numarasını söyle", "Fatma'nın telefonu ne", "Can'ın numarası", "Emre'nin numarası ne", "Cem'in telefon numarası",
      "Büşra'nın numarası ne", "Osman abinin numarası", "teyzemin numarası ne", "dayımın telefonu", "ofisin numarası ne", "kardeşimin numarası ne",
      "Ahmet Yılmaz'ın numarası", "muhasebecinin numarası", "ustanın telefonu ne", "Selin numarasını bul", "Burak'ın telefon numarası", "ablamın numarası",
    ],
    sinav: ["Deniz'in numarası ne", "Hakan'ın telefonu", "abimin numarası", "Yusuf numarasını ver", "Sevgi teyzenin telefon numarası",
      "noterin numarası ne", "kiracının telefonu", "Mert'in numarası", "Gizem'in telefon numarası ne", "Tolga numarasını söyle"],
  },
  takma_ad: {
    egitim: ["Annem dediğimde Ayşe Yılmaz'ı anla", "patron dediğimde Gökmen Bey'i anla", "hayatım dediğimde Selin'i anla", "ortak dediğimde Serhat'ı anla",
      "usta dediğimde Murat'ı anla", "babam dediğimde Hasan Kaya'yı anla", "abi dediğimde Emre'yi anla", "doktor dediğimde Ahmet Bey'i anla",
      "kızım dediğimde Zeynep'i anla", "muhasebe dediğimde Kemal'i anla"],
    sinav: ["ofis dediğimde Büşra'yı anla", "eşim dediğimde Ayşe'yi anla", "avukat dediğimde Mehmet Bey'i anla"],
  },
  hesap: {
    egitim: ['500 çarpı 12', 'beş yüz kere on iki', '1250 artı 300 kaç eder', "3000'in yüzde 18'i", '4500 lira yüzde 20 indirimle', '5 dönüm kaç metrekare',
      '10 km kaç mil', '2 hektar kaç dönüm', 'Bugün ayın kaçı', 'bugün günlerden ne', 'Haftaya cuma ayın kaçı', 'saat kaç', '100 bölü 4', '15 kere 15',
      "250 bin liranın yüzde 2'si", '1 dönüm kaç metrekare', '3 mil kaç km', 'yarın günlerden ne', '1000 eksi 350', '12 çarpı 8 kaç eder'],
    sinav: ['600 çarpı 7', "2 milyonun yüzde 3'ü", '10 dönüm kaç metrekare', 'bugün tarih ne', '840 bölü 12', '5 km kaç mil'],
  },
  finans: {
    egitim: ['Bu ay ne kadar harcadım?', 'markete ne harcadım', 'Eve 500 lira market harcadım', 'son kaydı sil', 'yaklaşan ödemelerim neler',
      'kiraya ne kadar verdim', 'Eon Finansı yönetebilir misin', 'bütçem nasıl gidiyor', '15 bin komisyon tahsil ettim', 'elektrik faturası ne zaman'],
    sinav: ['geçen ay ne harcadım', 'benzine 1000 lira verdim', 'faturalarım ne durumda', 'bu ay ne kazandım', 'aboneliklerim ne kadar tutuyor'],
  },
  sohbet: {
    egitim: ["Türkiye'nin başkenti neresi", 'bana kısa bir motivasyon cümlesi söyle', 'bir fıkra anlat', 'yapay zeka nedir', 'Atatürk ne zaman doğdu',
      'kira artış oranı yasal sınır ne', 'tapu harcı nasıl hesaplanır', '100 kelimelik bir yazı yaz', 'İngilizce merhaba nasıl denir', 'dolar kaç lira',
      'ev alırken nelere dikkat etmeliyim', 'bugün ne pişirsem', 'kat irtifakı nedir', 'bir ilan metni yaz', 'Eskişehir\'in nüfusu kaç',
      'iyi bir sabah rutini öner', 'kombi neden su akıtır', 'bana bir şiir yaz',
      // Bilinen sınır: gizlilik kuralı (sunucuyla ortak privacy.js) para/oran sorusunu özel sayıyor; değişiklik sunucu güncellemesi ister
      ['emlak komisyonu yüzde kaç', 'ozel'], 'uykum gelmiyor ne yapayım'],
    sinav: ['Ay dünyadan ne kadar uzak', 'bir hikaye anlat', 'iskan nedir', 'euro kaç lira', 'kira sözleşmesinde nelere dikkat edilir', 'akşam ne izlesem'],
  },
  nezaket: {
    egitim: [['merhaba', 'nezaket'], ['teşekkürler', 'nezaket'], ['sağ ol', 'nezaket'], ['görüşürüz', 'nezaket'], ['vazgeç', 'nezaket'], ['günaydın', 'nezaket'],
      ['neler yapabilirsin', 'yardim'], ['nelere ulaşabiliyorsun', 'yardim'], ['hey aşil', 'nezaket'], ['konuşmayı bitir', 'nezaket']],
    sinav: [['selam', 'nezaket'], ['çok sağ ol', 'nezaket'], ['ne işe yarıyorsun', 'yardim'], ['iyi geceler', 'nezaket']],
  },

  // ---------------- Aşama 3: arama ve rehber ----------------
  cagri_gecmisi: {
    egitim: [
      'cevapsız aramalarım', 'cevapsız aramalarım neler', 'kaç cevapsız aramam var', 'cevapsız arama var mı', 'bugün cevapsız aramam var mı',
      'en son kim aradı', 'beni kim aradı', 'bugün kimler aradı', 'dün kim aradı', 'bu hafta kimler aradı', 'son aramalarım', 'arama geçmişimi göster',
      'son aramaları göster', 'kimi aradım', 'en son kimi aradım', 'bugün kimleri aradım', 'giden aramalarım', 'gelen aramalar', 'arayanlar kimler',
      'Ahmet beni aradı mı', 'Gökmen ne zaman aradı', 'Serhat en son ne zaman aradı', 'annem aradı mı', 'Mehmet bugün aradı mı', 'çağrı geçmişi',
      'son 3 günde kim aradı', 'geçen hafta kimler aradı', 'Aşil cevapsız aramalarım neler', 'dün cevapsız aramam var mı', 'aramalarımı göster',
    ],
    sinav: ['bugün beni kimler aradı', 'cevapsız çağrılarım', 'Zeynep aradı mı', 'en son kimi aramıştım', 'son gelen aramalar', 'kaç cevapsız var',
      'dün kimleri aradım', 'Burak beni ne zaman aradı', 'arama geçmişi', 'bu hafta cevapsız aramalarım'],
  },
  geri_ara: {
    egitim: ['en son arayanı geri ara', 'beni arayanı geri ara', 'geri ara', 'arayanı ara', 'son arayanı ara', 'cevapsız aramayı geri ara', 'son cevapsız aramayı geri ara',
      'cevapsız arayanı ara', 'cevapsız aramaya dön', 'cevapsız aramalara dön', 'geri dön', 'geri dönüş yap', 'geri arama yap', 'son arananı tekrar ara',
      'aradığım kişiyi tekrar ara', 'son numarayı tekrar ara', 'en son arayan kişiyi geri ara', 'arayan numarayı geri ara', 'son aradığımı tekrar ara', 'geri arar mısın'],
    sinav: ['en son beni arayanı ara', 'cevapsız çağrıya dön', 'arananı yeniden ara', 'son arayanı geri arar mısın', 'son numarayı ara'],
  },
  rehber_ekle: {
    egitim: ['0532 111 22 33 numarasını Ahmet olarak kaydet', "Ahmet'i 0532 111 22 33 olarak rehbere ekle", 'rehbere Mehmet 0533 444 55 66 ekle',
      '0544 123 45 67 numarasını Kemal Usta adıyla kaydet', "Serhat'ı 05321234567 olarak kaydet", '0505 999 88 77 rehbere kaydet', 'yeni kişi ekle',
      'rehbere ekle', 'rehbere kişi ekle', "Zeynep'i 0530 111 00 00 olarak kişilere ekle", 'rehbere Ali Usta 0542 222 33 44 olarak kaydet',
      '0212 555 66 77 numarasını Ofis olarak kaydet', 'numara kaydet', "Büşra'yı 0555 444 33 22 numarasıyla rehbere ekle", '+90 532 111 22 33 numarasını Can olarak kaydet'],
    sinav: ['0536 777 88 99 numarasını Tesisatçı olarak kaydet', "Deniz'i 0538 123 12 12 olarak rehbere kaydet", 'yeni numara ekle', 'rehbere Gizem 0531 000 11 22 ekle', '0222 333 44 55 kişilere ekle'],
  },
  numara_paylas: {
    egitim: ["Ahmet'in numarasını Mehmet'e gönder", "Gökmen'in numarasını Serhat'a at", "annemin numarasını eşime gönder", "ustanın numarasını Ali'ye yolla",
      "Kemal'in numarasını WhatsApp'tan Zeynep'e gönder", "Zeynep'in numarasını SMS ile Ayşe'ye gönder", "Murat'ın telefon numarasını Burak'a ilet",
      "noterin numarasını kiracıya gönder", "Ahmet'in numarasını paylaş", "Selin'in numarasını Elif'e gönder", "muhasebecinin numarasını ortağıma at",
      "Hasan'ın numarasını babama gönder", "Cem'in numarasını Emre'ye whatsapptan gönder", "Fatma'nın numarasını mesajla Büşra'ya gönder", "Can'ın numarasını paylaş"],
    sinav: ["Tolga'nın numarasını Gizem'e gönder", "elektrikçinin numarasını komşuya at", "Deniz'in numarasını paylaş", "Burak'ın numarasını SMS ile Selin'e yolla", "ofisin numarasını Mert'e ilet"],
  },

  // ---------------- Aşama 4.1: gelen mesajları okuma ----------------
  mesaj_oku: {
    egitim: [
      'son gelen mesajı oku', 'son mesajı oku', 'son mesajım ne', 'en son kim yazdı', 'son gelen mesaj kimden', "son WhatsApp mesajını oku", "son SMS'i oku",
      'okunmamış mesajlarım', 'okunmamış mesajlar neler', 'yeni mesaj var mı', 'yeni mesajım var mı', 'mesajım var mı', 'kim yazdı', 'bana kim yazdı', 'kimler yazdı',
      "WhatsApp'ta yeni mesaj var mı", 'Telegram\'da yeni mesaj var mı', 'Ahmet ne yazmış', 'Ahmet ne yazdı', 'Gökmen ne demiş', "Ahmet'in mesajını oku",
      "Serhat'ın son mesajını oku", "Ahmet'ten mesaj var mı", "annemden mesaj var mı", "eşim bir şey yazdı mı", "Zeynep yazdı mı", "WhatsApp'ta Ahmet ne yazmış",
      'ofis grubunda ne yazılmış', 'aile grubunda neler konuşulmuş', 'mesajlarımı oku', 'gelen mesajları oku', 'mesajları özetle', 'bugün gelen mesajları özetle',
      'bugün kimler yazdı', 'dün kim yazdı', 'kod geldi mi', 'doğrulama kodu geldi mi', 'gelen kodu oku', 'bankadan SMS geldi mi', "Akbank'tan mesaj geldi mi",
      'hepsini oku', 'devamını oku', 'Aşil son mesajı oku', 'Mehmet bana ne göndermiş', 'Kemal mesaj attı mı',
    ],
    sinav: ['en son gelen mesajı okur musun', 'okunmamışlar neler', 'babam ne yazmış', "Burak'tan gelen mesajı oku", 'WhatsApp mesajlarımı oku',
      'site grubunda ne yazılmış', 'onay kodu geldi mi', 'kalanları oku', 'Selin bir şey yazdı mı', 'dün gelen mesajları oku'],
  },

  // ---------------- Aşama 4.2: cevaplama ----------------
  mesaj_cevap: {
    egitim: ['cevap ver: tamam', 'cevap ver', 'cevapla', 'yanıtla', 'cevap yaz: geliyorum', 'cevap yaz akşam görüşürüz', 'tamam diye cevap ver', 'geliyorum diye cevapla',
      'olur diye yanıtla', "Ahmet'e cevap ver: tamam", "Ahmet'e cevap yaz: geliyorum", "Ahmet'e tamam diye cevap ver", 
      'yanıtla 5 dakikaya oradayım', 'cevap gönder: teşekkürler', "Serhat'a cevap ver", "Ahmet Yılmaz'a cevap yaz: olur", 'cevap ver yoldayım', 'yanıt yaz: tamamdır',
      'hemen geliyorum diye cevap ver'],
    sinav: ['cevap yaz: on dakikaya oradayım', "Zeynep'e cevap ver: tamam canım", 'teşekkür ederim diye yanıtla', 'yanıt ver', "Kemal'e olur diye cevap ver"],
  },
  okundu: {
    egitim: ['okundu olarak işaretle', 'okundu yap', 'mesajı okundu yap', 'hepsini okundu olarak işaretle', 'bunu okundu işaretle'],
    sinav: ['mesajları okundu yap', 'okundu işaretle'],
  },

  // ---------------- Aşama 4.3: konum ve gelişmiş mesaj ----------------
  konum_paylas: {
    egitim: ['konumumu eşime gönder', "Ahmet'e konum at", 'konumumu paylaş', 'konum paylaş', 'nerede olduğumu annemle paylaş', "konumumu WhatsApp'tan Mehmet'e gönder",
      'konumumu SMS ile babama gönder', 'ofis grubuna konum at', 'bulunduğum yeri eşime gönder', "Serhat'a konumumu gönder", 'konumumu Gökmen ile paylaş',
      'anneme konumumu at', 'konumu kardeşime yolla', 'yerimi paylaş', "Aşil konumumu Zeynep'e gönder", "Kemal'e nerede olduğumu gönder", 'konumumu at',
      "canlı konumumu eşime gönder", "Elif'e konum gönder", 'konumumu patronuma ilet'],
    sinav: ["Burak'a konumumu yolla", 'konumumu gönder', 'nerede olduğumu babamla paylaş', 'aile grubuna konum at', "Selin'e konum at"],
  },
  mesaj_gelismis: {
    egitim: [["WhatsApp'tan Ahmet'e ve Mehmet'e toplantı iptal yaz", 'whatsapp_mesaj'], ["WhatsApp'tan ofis grubuna toplantı iptal yaz", 'whatsapp_mesaj'],
      ["WhatsApp'tan Ahmet'e geç kalacağımı söyle", 'whatsapp_mesaj'], ["WhatsApp'tan eşime yolda olduğumu söyle", 'whatsapp_mesaj'],
      ["WhatsApp'tan Serhat'a, Gökmen'e ve Kemal'e yarın toplantı var yaz", 'whatsapp_mesaj'], ["WhatsApp'tan aile grubuna akşam geliyoruz yaz", 'whatsapp_mesaj'],
      ["WhatsApp'tan anneme eve vardığımı bildir", 'whatsapp_mesaj'], ["WhatsApp'tan Ahmet'e müsait olmadığımı söyle", 'whatsapp_mesaj']],
    sinav: [["WhatsApp'tan Zeynep'e ve Elif'e kahve içelim mi yaz", 'whatsapp_mesaj'], ["WhatsApp'tan site grubuna aidat yatırıldı yaz", 'whatsapp_mesaj'],
      ["WhatsApp'tan patronuma toplantıda olduğumu söyle", 'whatsapp_mesaj']],
  },

  // ---------------- Aşama 5: zaman ----------------
  gun_ozeti: {
    egitim: ['bugün neler var', 'yarın neler var', 'bugün ne var', 'bugün programım ne', 'yarın programım nasıl', 'günüm nasıl geçecek', 'bugün beni neler bekliyor',
      'bugünkü programım', 'yarınki programım', 'günlük özet', 'günü özetle', 'neler var', 'bugün ne işlerim var', 'işlerim neler', 'Aşil bugün neler var'],
    sinav: ['yarın beni neler bekliyor', 'programım ne', 'bugün işlerim neler', 'yarın ne var'],
  },
  takvim_oku: {
    egitim: ['bugün takvimimde ne var', 'yarın takvimimde neler var', 'takvimimi oku', 'takvimime bak', 'bu hafta toplantılarım', 'toplantılarım', 'randevularım neler',
      'yarın toplantılarım var mı', 'sonraki toplantım ne zaman', 'bir sonraki randevum ne zaman', 'sıradaki etkinliğim ne', 'ilk toplantım saat kaçta',
      'Gökmen ile görüşmem ne zaman', 'yarınki toplantı saat kaçta', 'tapu randevusu ne zaman', 'diş randevum ne zaman', 'yarın boş muyum', 'cuma müsait miyim',
      'pazartesi takvimimde ne var', 'gelecek hafta toplantılarım', 'bu ay randevularım', 'haftaya takvimimde neler var', 'sunum ne zaman', 'ekip toplantısı saat kaçta',
      'perşembe boş muyum'],
    sinav: ['yarınki randevularım', 'en yakın toplantım ne zaman', 'noter randevusu saat kaçta', 'cumartesi takvimimde ne var', 'bugün müsait miyim'],
  },
  takvim_tasi: {
    egitim: ["yarınki toplantıyı 3'e al", 'Gökmen ile toplantıyı cumaya taşı', 'toplantıyı bir saat ertele', "tapu randevusunu yarın 11'e al", 'sunumu pazartesiye taşı',
      "ekip toplantısını 16:00'ya al", 'görüşmeyi yarına ertele', 'randevuyu 30 dakika ertele', "Serhat ile buluşmayı akşam 7'ye al", 'yemeği cumartesiye taşı',
      'diş randevusunu haftaya cumaya taşı', 'toplantıyı yarım saat ileri al'],
    sinav: ["noter randevusunu 2'ye al", 'ziyareti perşembeye taşı', 'toplantıyı 2 saat ertele', 'gösterimi yarına al'],
  },
  takvim_sil: {
    egitim: ['yarınki toplantıyı iptal et', 'Gökmen ile görüşmeyi sil', 'tapu randevusunu iptal et', 'takvimden sunumu sil', 'yarınki etkinliği sil',
      'ekip toplantısını kaldır', 'cuma toplantısını iptal et', 'diş randevusunu sil', 'yemeği iptal et', 'buluşmayı iptal et'],
    sinav: ['noter randevusunu kaldır', 'takvimden ziyareti sil', 'pazartesi toplantısını iptal et'],
  },
  alarm_yonetim: {
    egitim: [['alarmlarımı göster', 'alarm_liste'], ['alarmlar', 'alarm_liste'], ['kurulu alarmları göster', 'alarm_liste'], ['alarmlarım neler', 'alarm_liste'],
      ["7'deki alarmı iptal et", 'alarm_iptal'], ['alarmı kapat', 'alarm_iptal'], ["sabah 6'daki alarmı sil", 'alarm_iptal'], ['alarmı iptal et', 'alarm_iptal'],
      ["7:30'daki alarmı kapat", 'alarm_iptal']],
    sinav: [['alarmlarımı aç', 'alarm_liste'], ["8'deki alarmı kaldır", 'alarm_iptal']],
  },
  hatirlatma_degistir: {
    egitim: [['fatura hatırlatmasını sil', 'hatirlatma_iptal'], ['Ahmet hatırlatmasını iptal et', 'hatirlatma_iptal'], ['ilaç hatırlatıcısını kaldır', 'hatirlatma_iptal'],
      ['hatırlatmayı yarına ertele', 'hatirlatma_ertele'], ["fatura hatırlatmasını 5'e al", 'hatirlatma_ertele'], ['10 dakika ertele', 'hatirlatma_ertele'],
      ['ertele', 'hatirlatma_ertele'], ['yarım saat ertele', 'hatirlatma_ertele'], ['spor hatırlatmasını akşama ertele', 'hatirlatma_ertele'],
      ['ilaç hatırlatmasını 1 saat ertele', 'hatirlatma_ertele'], ['5 dakika daha ertele', 'hatirlatma_ertele']],
    sinav: [['toplantı hatırlatmasını sil', 'hatirlatma_iptal'], ['15 dakika ertele', 'hatirlatma_ertele'], ['kargo hatırlatmasını yarına ertele', 'hatirlatma_ertele']],
  },

  // ---------------- Aşama 6: telefon kontrolü ----------------
  cihaz_durum: {
    egitim: ['pilim kaç', 'şarj ne durumda', 'şarjda mıyım', 'pil ne zaman dolar', 'pil yüzde kaç', 'batarya durumu', 'şarjım ne kadar kaldı', 'pil bitiyor mu',
      'ne kadar yer kaldı', 'depolama ne durumda', 'hafıza doldu mu', 'telefonda ne kadar boş yer var', 'telefonun durumu', 'şarj oluyor mu', 'Aşil pilim kaç',
      'depolama alanı ne kadar', 'pil seviyesi'],
    sinav: ['batarya yüzde kaç', 'şarj doldu mu', 'hafızada yer var mı', 'telefon ne durumda', 'pilim ne durumda'],
  },
  parlaklik: {
    egitim: ['parlaklığı artır', 'parlaklığı azalt', 'parlaklığı yüzde 40 yap', 'parlaklığı sonuna kadar aç', 'parlaklığı en düşüğe al', 'ekranı karart', 'ekranı aydınlat',
      'otomatik parlaklığı aç', 'otomatik parlaklığı kapat', 'parlaklığı yarıya indir', 'parlaklığı biraz düşür', 'parlaklığı %70 yap'],
    sinav: ['parlaklığı yükselt', 'parlaklığı yüzde 20 yap', 'ekran parlaklığını azalt', 'parlaklığı maksimum yap'],
  },
  rahatsiz_etme: {
    egitim: ['rahatsız etme modunu aç', 'rahatsız etme modunu kapat', 'rahatsız etmeyi aç', 'rahatsız etmeyi kapat', '1 saatliğine rahatsız etme modunu aç',
      'rahatsız etme modunu 2 saat aç', 'yarım saat rahatsız etme', 'rahatsız etmeyin modunu aç', 'bildirimleri sustur', 'rahatsız etme modunu kaldır'],
    sinav: ['30 dakikalığına rahatsız etme modunu aç', 'rahatsız etmeyi bitir', 'rahatsız etme aç'],
  },
  medya: {
    egitim: ['müziği durdur', 'durdur', 'duraklat', 'şarkıyı durdur', 'müziğe devam et', 'müziği devam ettir', 'müziği başlat', 'sonraki şarkı', 'şarkıyı geç', 'sıradaki şarkı',
      'atla', 'önceki şarkı', 'bu şarkı ne', 'ne çalıyor', 'çalan şarkı ne', 'bu şarkı kimin', 'videoyu durdur', 'müziği kapat'],
    sinav: ['şarkıyı atla', 'müziği duraklat', 'bu ne şarkı', 'sonraki parça', 'kaldığı yerden devam et'],
  },
  kamera: {
    egitim: ['fotoğraf çek', 'bir fotoğraf çek', 'resim çek', 'selfie çek', 'özçekim yap', 'ön kamerayı aç', 'video çek', 'video kaydet', 'bir video çek', 'foto çek'],
    sinav: ['fotoğraf çekelim', 'selfie çekelim', 'video kaydı başlat'],
  },
  kisayol: {
    egitim: ['ekran görüntüsü al', 'ss al', 'ekranın fotoğrafını çek', 'ekran görüntüsü', 'ekranı kilitle', 'telefonu kilitle', 'ana ekrana dön', 'ana ekran',
      'son uygulamaları aç', 'bildirimleri aç', 'bildirim panelini aç', 'hızlı ayarları aç'],
    sinav: ['ekranın resmini al', 'ana ekrana git', 'son uygulamalar'],
  },

  // ---------------- Aşama 7: not, liste, hafıza ----------------
  liste_ekle: {
    egitim: ['market listesine süt ekle', 'market listesine süt ve ekmek ekle', 'alışveriş listesine yumurta ekle', 'listeye 2 kilo domates ekle', 'yumurtayı market listesine ekle',
      'deterjanı alışveriş listesine yaz', 'yapılacaklara faturayı öde ekle', 'yapılacaklar listesine kargoyu al ekle', 'tatil listesine pasaport ekle', 'tatil listesi oluştur',
      'deterjan almam lazım', 'listeye peynir, zeytin ve çay ekle', 'market listesine bir de su ekle', 'arabayı yıkatmayı yapılacaklara ekle', 'bakkal listesine ekmek yaz',
      'Aşil market listesine süt ekle'],
    sinav: ['alışveriş listesine makarna ekle', 'listeye domates yaz', 'yapılacaklara kombiyi bakıma ver ekle', 'kampa götürülecekler listesine çadır ekle', 'şampuan almam lazım'],
  },
  liste_oku: {
    egitim: ['market listemi oku', 'market listesinde ne var', 'listede ne var', 'alışveriş listemi göster', 'listemi oku', 'yapılacaklarım neler', 'yapılacaklarım',
      'ne almam lazım', 'marketten ne alacaktım', 'tatil listemi oku', 'listelerim', 'listelerim neler', 'alınacaklar neler'],
    sinav: ['alışveriş listemde ne var', 'yapılacaklar listesi', 'listeyi oku', 'tatil listesinde neler var'],
  },
  liste_cikar: {
    egitim: ['listeden domatesi çıkar', 'market listesinden sütü sil', 'ekmeği listeden çıkar', 'yumurtayı market listesinden kaldır', 'listeden peyniri sil', 'tatil listesinden pasaportu çıkar'],
    sinav: ['listeden zeytini çıkar', 'çayı listeden sil'],
  },
  liste_tamam: {
    egitim: ['sütü aldım', 'ekmek alındı', 'yumurtaları aldım', 'faturayı ödedim', 'kargoyu al tamam', 'deterjanı aldık', 'arabayı yıkatmayı hallettim'],
    sinav: ['peyniri aldım', 'çay alındı'],
  },
  liste_yonetim: {
    egitim: [['alınanları temizle', 'liste_temizle'], ['market listesini temizle', 'liste_temizle'], ['listeyi boşalt', 'liste_temizle'], ['tatil listesini sil', 'liste_temizle'],
      ['market listesini eşime gönder', 'liste_gonder'], ["listeyi WhatsApp'tan Ahmet'e at", 'liste_gonder'], ['alışveriş listesini SMS ile babama gönder', 'liste_gonder']],
    sinav: [['tamamlananları sil', 'liste_temizle'], ["market listesini annemle değil, Ahmet'e gönder", 'liste_gonder']],
  },
  notlar: {
    egitim: [['not al: kombi servisi perşembe gelecek', 'not_ekle'], ['not et: Gökmen pazartesi arayacak', 'not_ekle'], ['arabanın lastiği değişecek diye not al', 'not_ekle'],
      ['bir not al: toplantı salonu 3. katta', 'not_ekle'], ['not: anahtar komşuda', 'not_ekle'], ['notlarıma ekle: tapu harcı cuma', 'not_ekle'],
      ['notlarımı oku', 'not_oku'], ['notlarım', 'not_oku'], ['son notum ne', 'not_oku'], ['kombi ile ilgili notlarım', 'not_ara'], ['notlarımda tapu ara', 'not_ara'],
      ['Gökmen hakkındaki notlar', 'not_ara'], ['son notu sil', 'not_sil'], ['kombi notunu sil', 'not_sil'], ['tüm notlarımı sil', 'not_sil']],
    sinav: [['not al: su faturası 450 lira', 'not_ekle'], ['notlarımı göster', 'not_oku'], ['tapu ile ilgili notlarım', 'not_ara'], ['son notu kaldır', 'not_sil']],
  },
  belge_icerik: {
    egitim: [['kira sözleşmesinde depozito geçen belge', 'derin_arama', { tur: 'belge' }], ['hangi belgede tapu harcı yazıyor', 'derin_arama'], ['depozito yazan pdf', 'derin_arama'],
      ['belgelerimde aidat ara', 'derin_arama'], ['dosyalarımda kira artışı ara', 'derin_arama'], ['pdflerde ada parsel ara', 'derin_arama'], ['Aşil, IBAN geçen belgeyi bul', 'derin_arama'],
      ['ruhsat geçen dosyaları getir', 'derin_arama'], ['hangi pdfte iskan yazıyor', 'derin_arama']],
    sinav: [['sözleşmelerde kefil geçen belge', 'derin_arama'], ['evraklarımda vergi numarası ara', 'derin_arama'], ['hangi dosyada metrekare yazıyor', 'derin_arama']],
  },
  dosya_eylem: {
    egitim: [['ilkini aç', 'dosya_eylem', { eylem: 'ac', sira: 0 }], ['ikinci belgeyi aç', 'dosya_eylem'], ['ilkini paylaş', 'dosya_eylem'], ["ilkini Ahmet'e gönder", 'dosya_eylem', { eylem: 'gonder', kisi: 'Ahmet' }],
      ['ikinci dosyayı eşime gönder', 'dosya_eylem', { kisi: 'eşim' }], ["üçüncü belgeyi Gökmen'e gönder", 'dosya_eylem'], ['birinci pdfi aç', 'dosya_eylem'], ['ilk sonucu aç', 'dosya_eylem']],
    sinav: [['ikincisini paylaş', 'dosya_eylem'], ["ilk belgeyi Serhat'a gönder", 'dosya_eylem'], ['üçüncüsünü aç', 'dosya_eylem']],
  },
  foto_yazi: {
    egitim: [['tapu fotoğrafını bul', 'derin_arama', { tur: 'fotograf' }], ['fotoğraflarda tapu ara', 'derin_arama'], ['IBAN yazan fotoğrafı bul', 'derin_arama'], ['kartvizit fotoğrafını bul', 'derin_arama'],
      ['ekran görüntülerinde kargo takip numarası ara', 'derin_arama'], ['fişin fotoğrafını bul', 'derin_arama'], ['ruhsat fotoğrafı', 'derin_arama'], ['geçen ay çektiğim fotoğraflar', 'derin_arama'],
      ['Aşil, ehliyetimin fotoğrafını bul', 'derin_arama'], ['resimlerde fatura ara', 'derin_arama'], ['fotoğraf çek', 'kamera'], ['ekran görüntüsü al', 'kisayol']],
    sinav: [['kimlik fotoğrafımı bul', 'derin_arama'], ['fotoğraflarımda adres ara', 'derin_arama'], ['ilan panosunun fotoğrafını bul', 'derin_arama'], ['selfie çek', 'kamera']],
  },
  rutin: {
    egitim: [["her sabah 8'de günümü özetle", 'rutin'], ['sabah özetini aç', 'rutin'], ["her akşam 9'da yarını özetle", 'rutin'], ['hafta içi her sabah 7 buçukta sabah özeti kur', 'rutin'],
      ['sabah özetini kapat', 'rutin'], ['akşam özetini iptal et', 'rutin'], ['Aşil, her sabah günlük özet gönder', 'rutin'], ['günümü özetle', 'gun_ozeti'], ['bugün ne var', 'gun_ozeti'], ['rutinlerim', 'hatirlatma_liste']],
    sinav: [["her gün sabah 7'de günlük özet kur", 'rutin'], ['sabah özetini istemiyorum', 'rutin'], ['yarın neler var', 'gun_ozeti']],
  },
  hatirlatma_tekrar: {
    egitim: [["her gün saat 9'da ilacımı içmemi hatırlat", 'hatirlatma_tekrar', { metin: 'ilacımı' }], ["her pazartesi 10'da haftalık toplantıyı hatırlat", 'hatirlatma_tekrar'], ["her ayın 5'inde kirayı hatırlat", 'hatirlatma_tekrar'],
      ["hafta içi her gün 18:00'de spor yapmamı hatırlat", 'hatirlatma_tekrar'], ['her akşam çöpü çıkarmayı hatırlat', 'hatirlatma_tekrar'], ['her gün ilaç içmeyi hatırlat', 'hatirlatma_tekrar'],
      ["hafta sonları 10'da pazara gitmeyi hatırlat", 'hatirlatma_tekrar'], ["her cuma 5'te haftalık raporu hatırlat", 'hatirlatma_tekrar'], ["yarın 9'da Ahmet'i aramayı hatırlat", 'hatirlatma']],
    sinav: [["her sabah 7'de su içmeyi hatırlat", 'hatirlatma_tekrar'], ["her ayın 15'inde aidatı hatırlat", 'hatirlatma_tekrar'], ["her salı 14:00'te sunum hazırlığını hatırlat", 'hatirlatma_tekrar']],
  },
  konum_hatirlat: {
    egitim: [['eve gelince çöpü çıkarmayı hatırlat', 'konum_hatirlat', { metin: 'çöpü' }], ["ofise varınca Ahmet'i aramamı hatırlat", 'konum_hatirlat'], ['evden çıkınca anahtarları almamı hatırlat', 'konum_hatirlat'],
      ['markete gidince ekmek almayı hatırlat', 'konum_hatirlat'], ['işten çıkınca annemi aramamı hatırlat', 'konum_hatirlat'], ['her eve geldiğimde kombiyi açmamı hatırlat', 'konum_hatirlat'],
      ['spor salonuna gidince su almayı hatırlat', 'konum_hatirlat'], ['çöpü çıkarmayı eve gelince hatırlat', 'konum_hatirlat'], ['eve gelince hatırlat', 'konum_hatirlat'], ['Aşil, ofisten ayrılınca lambaları kapatmayı hatırlat', 'konum_hatirlat']],
    sinav: [['eve vardığımda kargoyu açmayı hatırlat', 'konum_hatirlat'], ['annemlere gidince ilaçları götürmeyi hatırlat', 'konum_hatirlat'], ['işe gidince faturayı yatırmayı hatırlat', 'konum_hatirlat']],
  },
  yerler: {
    egitim: [['burası evim', 'yer_kaydet'], ['burayı ofis olarak kaydet', 'yer_kaydet'], ['ev konumum burası', 'yer_kaydet'], ['burası annemlerin evi', 'yer_kaydet'], ['kayıtlı yerlerim', 'yer_liste'], ['ev konumunu sil', 'yer_sil'],
      ['konumumu paylaş', 'konum_paylas']],
    sinav: [['burası ofisim', 'yer_kaydet'], ['burayı spor salonu diye kaydet', 'yer_kaydet'], ['kayıtlı konumlarım', 'yer_liste']],
  },
  eposta: {
    egitim: [['maillerimi oku', 'mesaj_oku', { kanal: 'eposta' }], ['okunmamış maillerim', 'mesaj_oku'], ['yeni mail var mı', 'mesaj_oku'], ['yeni e-postam var mı', 'mesaj_oku'], ['son maili oku', 'mesaj_oku'],
      ["Ahmet'ten mail geldi mi", 'mesaj_oku', { kisi: 'ahmet' }], ['bankadan e-posta var mı', 'mesaj_oku'], ['bugün gelen mailleri oku', 'mesaj_oku'], ["Gökmen'in mailini oku", 'mesaj_oku'],
      ['gmailde fatura ara', 'derin_arama'], ['maillerimde kargo ara', 'derin_arama'], ['e-postalarımda sözleşme ara', 'derin_arama'], ["Ahmet'e mail at", 'eposta_yaz'], ['mail at: toplantı yarın 10\'da', 'eposta_yaz'],
      ['mesajlarımı oku', 'mesaj_oku', { kanal: '' }], ['mail nasıl yazılır', 'sohbet']],
    sinav: [['e-postalarımı oku', 'mesaj_oku'], ['son gelen e-postayı oku', 'mesaj_oku'], ['mailde tapu geçen', 'derin_arama'], ["Serhat'a e-posta yaz", 'eposta_yaz']],
  },
  hafiza_duzelt: {
    egitim: [['Gökmen müşterim değil', 'hafiza'], ['eşimin adı Ayşe değil Selin', 'hafiza'], ['hafızadan Gökmeni sil', 'hafiza'], ['Gökmen hakkında ne biliyorsun', 'hafiza'],
      ['Kemal artık ev sahibim değil', 'hafiza'], ['eşimin adını unut', 'hafiza'], ['hafızanı tamamen sil', 'hafiza']],
    sinav: [['Serhat ortağım değil', 'hafiza'], ['annemin adı Fatma değil Hatice', 'hafiza'], ['Mehmet hakkında neler biliyorsun', 'hafiza']],
  },
};
