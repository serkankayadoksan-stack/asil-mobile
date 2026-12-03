// İkinci sınav turu: Aşama 1 düzeltmelerinden SONRA yazıldı, düzeltme sırasında bakılmadı.
// "tuzak" = telefon işi YAPMAMASI gereken cümleler (yanlışlıkla arama, mesaj, uygulama açma olmasın).
export const SINAV2 = {
  ara: ["Gizem'i ara", 'patronu arar mısın', 'Hey Aşil, Tolga\'yı telefonla ara', 'komşuyu ara'],
  whatsapp_mesaj: ["WhatsApp'tan Mert'e kapıdayım yaz", "vatsapdan Gizem'e tamamdır yaz", "WhatsApp'tan patrona rapor hazır diye mesaj at"],
  whatsapp_bul: ["WhatsApp'ta Tolga'nın attığı fotoğrafı bul", "WhatsApp'ta Mert ile ne konuştuk", "WhatsApp'ta kira geçen mesajları göster"],
  sms: ["Tolga'ya SMS ile geliyorum yaz", "Gizem'e kısa mesaj gönder", "patrona SMS at"],
  alarm: ["yarın sabah 6 buçukta uyandır", "beni yedi kırk beşte uyandır", "perşembe 8'de alarm kur"],
  zamanlayici: ['17 dakikalık zamanlayıcı kur', 'çeyrek saatlik zamanlayıcı kur', 'bir buçuk saatlik zamanlayıcı'],
  hatirlatma: ["yarın 10'da Gizem'i aramamı hatırlat", '35 dakika sonra hatırlat', "cuma 4'te kargoyu hatırlat"],
  takvim_ekle: ["salı 10'da Tolga ile görüşme ekle", "takvime pazartesi 15:00 sunum ekle", "yarın 13:30 öğle yemeği ekle"],
  rota: ["Tepebaşı'na rota ayarla", 'en yakın otoparka nasıl giderim', 'eve yol tarifi ver'],
  uygulama_ac: ["Netflix'i aç", 'Telegram\'ı açar mısın', 'kamerayı açsana'],
  muzik: ['Sezen Aksu Gidiyorum çal', 'Tarkan dinlet', 'Barış Manço oynat'],
  youtube: ["YouTube'da börek tarifi aç", "YouTube'da Beşiktaş özet ara", "youtubeda belgesel izle"],
  fener: ['feneri yakar mısın lütfen', 'flaşı yak', 'feneri söndür'],
  ses_seviyesi: ['sesi biraz yükselt', 'sesi yüzde 40 yap', 'telefonu sessize al lütfen'],
  ayar_paneli: ['bluetoothu açar mısın', 'konumu kapat', 'wifi ayarlarını aç'],
  hava: ['yarın yağmur var mı', 'Eskişehir\'de hava kaç derece', 'bugün mont lazım mı'],
  derin_arama: ['Tolga ile konuşmalarımı getir', ['dün kimleri aradım', 'cagri_gecmisi'], 'tapu fotoğraflarını bul'],
  hafiza: ['Tolga müşterim', 'annemin adı Hatice', 'benim hakkımda ne biliyorsun'],
  rehber: ["Tolga'nın numarası ne", "patronun telefonu", "Gizem numarasını ver"],
  hesap: ['300 çarpı 15', "5000'in yüzde 10'u", '3 dönüm kaç metrekare'],
  finans: ['bu ay markete ne gitti', 'dün 200 lira benzin aldım', 'son kaydı düzelt'],
  sohbet: ['Eskişehir nerede', 'bana bir tavsiye ver', 'en iyi telefon hangisi', 'aramalar neden kesilir', 'feneri kim icat etti', 'WhatsApp nasıl çalışır',
    'kamera nasıl çalışır', 'alarm sesi nasıl değiştirilir'],
};
// Aşama 3 kör sınavı
Object.assign(SINAV2, {
  cagri_gecmisi: ['beni en son kim aradı', 'kaç tane cevapsız aramam var', 'Kemal bugün aradı mı', 'dün kimler aramış', 'son aramaları listele'],
  geri_ara: ['son arayanı geri arar mısın', 'cevapsız aramayı ara', 'geri dönüş yapalım'],
  rehber_ekle: ['0533 222 11 00 numarasını Boyacı olarak rehbere ekle', "Mert'i 0532 765 43 21 olarak kaydet"],
  numara_paylas: ["Serhat'ın numarasını Gökmen'e WhatsApp'tan at", "boyacının numarasını eşime gönder"],
});
// Aşama 4.1 kör sınavı
Object.assign(SINAV2, {
  mesaj_oku: ['son mesaj kimden geldi', 'okunmamış mesajım var mı', 'abim ne yazmış', "Kemal'in son mesajını okur musun", 'apartman grubunda neler yazılmış',
    'güvenlik kodu geldi mi', 'diğerlerini de oku', "Instagram'da yeni mesaj var mı", 'kargodan mesaj var mı', 'bu hafta gelen mesajları özetle'],
});
// Aşama 4.2 kör sınavı
Object.assign(SINAV2, {
  mesaj_cevap: ['cevap yaz: birazdan arıyorum', "Selin'e cevap ver: evet", 'tamamdır diye yanıtla', 'cevapla: yarın konuşuruz'],
  okundu: ['okundu olarak işaretler misin'],
});
// Aşama 4.3 kör sınavı
Object.assign(SINAV2, {
  konum_paylas: ['konumumu oğluma gönder', "Mert'e nerede olduğumu at", 'bulunduğum yeri paylaş'],
  mesaj_gelismis: [["WhatsApp'tan Ali'ye ve Murat'a işe geç geleceğimi söyle", 'whatsapp_mesaj'], ["WhatsApp'tan futbol grubuna bu akşam yokum yaz", 'whatsapp_mesaj']],
});
// Aşama 5 kör sınavı
Object.assign(SINAV2, {
  gun_ozeti: ['bugün programımda neler var', 'günlük özetimi ver'],
  takvim_oku: ['salı günü takvimimde ne var', 'Serhat ile toplantım saat kaçta', 'yarın öğleden sonra boş muyum', 'bu haftaki randevularım'],
  takvim_tasi: ["Gökmen ile görüşmeyi 4'e al", 'tapu randevusunu bir gün ertele'],
  takvim_sil: ['yarınki sunumu iptal et', 'takvimden toplantıyı sil'],
  alarm_yonetim: [['alarmlarımı listele', 'alarm_liste'], ["6:45'teki alarmı kapat", 'alarm_iptal']],
  hatirlatma_degistir: [['su içme hatırlatmasını sil', 'hatirlatma_iptal'], ['20 dakika ertele', 'hatirlatma_ertele']],
});
// Aşama 6 kör sınavı
Object.assign(SINAV2, {
  cihaz_durum: ['şarjım kaç', 'depoda ne kadar yer var'],
  parlaklik: ['parlaklığı biraz artır', 'parlaklığı yüzde 60 yap'],
  rahatsiz_etme: ['iki saatliğine rahatsız etme modunu aç'],
  medya: ['şarkıyı değiştir', 'müziği sustur', 'çalan ne'],
  kamera: ['ön kamerayla fotoğraf çek'],
  kisayol: ['ekran görüntüsü çek', 'hızlı ayarları göster'],
});
// Aşama 7 kör sınavı
Object.assign(SINAV2, {
  liste_ekle: ['alışveriş listesine 3 tane limon ekle', 'yapılacaklara vergi ödemesini ekle'],
  liste_oku: ['market listesini göster', 'yapılacaklar neler'],
  liste_cikar: ['limonu listeden kaldır'],
  liste_tamam: ['limonları aldım'],
  liste_yonetim: [['market listesini WhatsApp\'tan Selin\'e gönder', 'liste_gonder']],
  notlar: [['bunu not et: otopark kartı torpidoda', 'not_ekle'], ['otopark ile ilgili notlarım', 'not_ara']],
  hafiza_duzelt: [['Yusuf müşterim değil', 'hafiza']],
  belge_icerik: [['hangi belgede kat irtifakı yazıyor', 'derin_arama'], ['belgelerimde aidat borcu ara', 'derin_arama'], ['emlak vergisi geçen pdf', 'derin_arama']],
  foto_yazi: [['satılık tabelasının fotoğrafını bul', 'derin_arama'], ['ekran görüntülerinde randevu ara', 'derin_arama'], ['plaka yazan fotoğraf', 'derin_arama']],
  rutin: [['her sabah günümü özetle', 'rutin'], ['akşam özetini kapat', 'rutin']],
  hatirlatma_tekrar: [["her gün 8'de vitaminimi hatırlat", 'hatirlatma_tekrar'], ["her perşembe akşam 7'de halı sahayı hatırlat", 'hatirlatma_tekrar']],
  konum_hatirlat: [['eve dönünce çamaşırları asmayı hatırlat', 'konum_hatirlat'], ['ofisten çıktığımda Gökmen\'i aramamı hatırlat', 'konum_hatirlat']],
  yerler: [['burası iş yerim', 'yer_kaydet'], ['ofis konumunu sil', 'yer_sil']],
  eposta: [['okunmamış e-postalarım', 'mesaj_oku'], ["kargodan mail geldi mi", 'mesaj_oku'], ['gmailde teklif ara', 'derin_arama']],
  dosya_eylem: [['ilkini aç', 'dosya_eylem'], ["ikinciyi Tolga'ya gönder", 'dosya_eylem']],
});
