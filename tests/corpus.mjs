// Aşil yönlendirme ve cümle sonu test seti (etiketli Türkçe örnekler).
// kind: phone | contacts | finance | thanks | hello | help | private | fragment | toolong | cloud
export const ROUTES = [
  // --- finans (telefonda cevaplanır, buluta gitmez)
  ['Bu ay ne kadar harcadım?', 'finance'], ['bu ay ne harcadım', 'finance'], ['Geçen ay elektriğe ne ödedim', 'finance'],
  ['Ekimde evin giderleri ne kadar', 'finance'], ['Bu ay durum ne', 'finance'], ['Bu ay ne kazandım', 'finance'],
  ['Yaklaşan ödemeler', 'finance'], ['yaklaşan ödemelerim neler', 'finance'], ['Son 5 işlem', 'finance'], ['son harcamalar', 'finance'],
  ['Geçen ay faturalarım', 'finance'], ['Ofis giderleri bu ay', 'finance'], ['kiraya ne kadar verdim', 'finance'],
  ['markete ne harcadım', 'finance'], ['Bu hafta benzine ne gitti', 'finance'], ['Komisyon gelirim ne kadar', 'finance'],
  ['Bu yıl toplam gider', 'finance'], ['Doğalgaz faturası ne zaman', 'finance'], ['Borcum var mı', 'finance'],
  ['Market 500 lira harcadım', 'fin-add'], ['Elektrik faturasını ekle', 'finance'], ['Kasım ayında net kâr ne', 'finance'],
  ['Son 10 kayıt', 'finance'], ['bu ay suya ne ödedim', 'finance'], ['aidatı ödedim mi', 'finance'],
  ['Geçen hafta ne kadar para harcadım', 'finance'], ['taksitlerim ne durumda', 'finance'], ['bütçem nasıl gidiyor', 'finance'],
  // --- telefon komutları
  ["Ahmet'i ara", 'phone'], ['annemi ara', 'phone'], ['Annemi arar mısın', 'phone'], ["WhatsApp'tan Ahmet'e yarın geliyorum yaz", 'phone'],
  ["Ahmet'e WhatsApp'tan akşam görüşelim diye mesaj at", 'phone'], ["Instagram'ı aç", 'phone'], ['kamerayı aç', 'phone'],
  ['Eskişehir Garına rota ayarla', 'phone'], ['Anadolu Üniversitesine yol tarifi', 'phone'], ['YouTube Müzikte Tarkan çal', 'phone'],
  ['Sezen Aksu çal', 'phone'], ['Hey Aşil, Mehmet abiyi ara', 'phone'], ['sahibinden uygulamasını aç', 'phone'], ['haritayı aç', 'phone'],
  ['eve nasıl giderim', 'phone'], ['babamı telefonla ara', 'phone'],
  // --- kotasız yerel cevaplar (saat, tarih, hesap, birim)
  ['Bugün ayın kaçı', 'quick'], ['bugün günlerden ne', 'quick'], ['Haftaya cuma ayın kaçı', 'quick'], ['500 çarpı 12', 'quick'],
  ['beş yüz kere on iki', 'quick'], ['1250 artı 300 kaç eder', 'quick'], ['3000in yüzde 18i', 'quick'], ['4500 lira yüzde 20 indirimle', 'quick'],
  ['5 dönüm kaç metrekare', 'quick'], ['10 km kaç mil', 'quick'], ['2 hektar kaç dönüm', 'quick'],
  // --- ses tanıma düzeltmesi
  ["vatsaptan Ahmet'e geliyorum yaz", 'phone'],
  // --- rehber
  ["Ahmet'in numarası ne", 'contacts'], ['annemin telefonu', 'contacts'], ["Mehmet'in telefon numarası", 'contacts'], ['Ali numarasını ver', 'contacts'],
  // --- Eon Finans yönetimi (kayıt sorgusu değil)
  ['finans örnek verilerini silebilir misin', 'demo-hide'], ['silebiliyor musun', 'can-delete'], ['kayıtlarımı silebilir misin', 'can-delete'],
  ['vazgeç', 'cancel'], ['hayır', 'cancel'], ['örnek verileri gizle', 'demo-hide'], ['Örnek kayıtları kaldır', 'demo-hide'],
  ['örnek verileri tekrar göster', 'demo-show'],
  ['finans programına müdahale edebiliyorsun değil mi', 'fin-control'], ['Eon Finansı yönetebilir misin', 'fin-control'],
  ['finansa kayıt ekleyebilir misin', 'fin-control'],
  // Eon Finans'a kayıt (onaylı)
  ['Eve 500 lira market harcadım', 'fin-add'], ['ofise 1200 lira elektrik ekle', 'fin-add'], ['15 bin komisyon tahsil ettim', 'fin-add'],
  ['dün 750 TL benzin aldım', 'fin-add'], ['gider ekle', 'fin-add'], ['market 300 lira ekler misin', 'fin-add'],
  ['son kaydı sil', 'fin-delete'], ['az önceki kaydı siler misin', 'fin-delete'], ['son kaydın tutarını 600 lira yap', 'fin-edit'],
  ['100 kelimelik bir yazı yaz', 'cloud'], ['bu ay ne kadar harcadım', 'finance'],
  // Hatırlatma / alarm / takma ad (telefonda)
  ["yarın saat 3'te Ahmet'i aramayı hatırlat", 'remind'], ['10 dakika sonra ocağı hatırlat', 'remind'], ["sabah 7'de uyandır", 'remind'],
  ['hatırlatmalarım neler', 'remind'], ['hatırlatmayı iptal et', 'remind'], ['hatırlatma kurabiliyor musun?', 'cloud'],
  ["annem dediğimde Ayşe Yılmaz'ı anla", 'alias'], ["Mehmet Kaya'yı ortak olarak kaydet", 'alias'], ['takma adlarım neler', 'alias'],
  ['yarın 5000 lira vergi ödemeyi hatırlat', 'remind'],
  // Güncel bilgi (internet araması) → bulut
  ['dolar bugün kaç lira', 'cloud'], ['bugün istanbul hava durumu', 'cloud'], ['son dakika haberler', 'cloud'],
  // --- nezaket / yardım (yerel, kotasız)
  ['konuşmayı bitir', 'bye'], ['Sohbeti kapat', 'bye'], ['bitir', 'bye'], ['kapat', 'bye'], ['görüşürüz', 'bye'], ['şimdilik bu kadar', 'bye'],
  ['tamam bitirelim', 'bye'], ['sesli modu kapat', 'bye'], ['hoşça kal Aşil', 'bye'],
  ['tamam', 'cloud'],
  ['teşekkürler', 'thanks'], ['Sağ ol', 'thanks'], ['çok sağol', 'thanks'], ['eyvallah', 'thanks'],
  ['merhaba', 'hello'], ['Selam', 'hello'], ['günaydın', 'hello'], ['Hey Aşil', 'hello'],
  ['neler yapabilirsin', 'help'], ['Sen ne işe yarıyorsun', 'help'], ['öncelikle telefonumda yüklüsün artık beraberiz nelere ulaşıyorsun nelere ulaşamıyorsun', 'help'], ['Nelere erişebiliyorsun', 'help'], ['yeteneklerin neler', 'help'],
  // --- yarım cümle (buluta gitmez)
  ['için bir gider', 'fragment'], ['ve yarın', 'fragment'], ['ile beraber', 'fragment'], ['gibi bir şey', 'fragment'],
  ['olarak düşün', 'fragment'], ['yarın sabah ve', 'fragment'], ['bunu yapmak için', 'fragment'], ['ki bence', 'fragment'],
  // --- özel bilgi (buluta gitmez)
  ['IBAN numaram TR12 0006 1005 1978 6457 8413 26', 'private'], ['şifrem 123456', 'private'], ['kredi kartı numaram 4111 1111 1111 1111', 'private'],
  ['TC kimlik numaram 12345678901', 'private'],
  // --- genel sohbet (bulut)
  ['Bugün hava durumu nasıl', 'cloud'], ['Yarın kar yağacak mı', 'cloud'], ['Bu iş ne kadar sürer?', 'cloud'], ['İstanbul nerede', 'cloud'],
  ['Bana kısa bir motivasyon cümlesi söyle', 'cloud'], ['Fransız İhtilali ne zaman oldu', 'cloud'], ['Kahve mi çay mı daha sağlıklı', 'cloud'],
  ['Trafik durumu ne', 'cloud'], ['Bir fıkra anlat', 'cloud'], ['Emlak piyasası 2027de nasıl olur', 'cloud'], ['Kira artış oranı yasal sınır ne', 'cloud'],
  ['Nasılsın', 'cloud'], ['Bugün kendimi yorgun hissediyorum', 'cloud'], ['Ne kadar uzakta', 'cloud'], ['Ay dünyaya ne kadar uzak', 'cloud'],
  ['Satış sözleşmesinde nelere dikkat etmeliyim', 'cloud'], ['Eskişehirde gezilecek yerler', 'cloud'], ['Bana bir isim öner', 'cloud'],
  ['Maç kaç kaç bitti', 'cloud'], ['Saat kaç', 'quick'], ['Sevgilime ne hediye alsam', 'cloud'], ['Yapay zeka nedir', 'cloud'],
  ['Tapu harcı nasıl hesaplanır', 'cloud'], ['Yarın toplantı için ne giysem', 'cloud'], ['Python öğrenmek zor mu', 'cloud'],
  ['Bu akşam ne yemek yapsam', 'cloud'], ['Bir şiir yaz', 'cloud'], ['Neden gökyüzü mavi', 'cloud'],
  ['Deprem olursa ne yapmalıyım', 'cloud'], ['Kedim neden çok uyuyor', 'cloud']
];

// Cümle sonu: kısa = soru/komut/bitmiş fiil (≤1,2 sn), uzun = devamı gelir (≥2,2 sn)
export const TURN_END = [
  ['bu ay elektriğe ne kadar ödedim', 'short'], ['annemi ara', 'short'], ['yarın hava nasıl', 'short'], ['evet', 'short'],
  ['geliyor musun', 'short'], ['bugün markete gittim', 'short'], ['instagramı aç', 'short'], ['tamam', 'short'],
  ['bunu kaydet', 'short'], ['ne yapabilirsin', 'short'], ['Tarkan çal', 'short'], ['saat kaç', 'short'],
  ['markete gittim ve', 'long'], ['bunu yapmak için', 'long'], ['toplam iki bin', 'long'], ['beş yüz', 'long'],
  ['şey', 'long'], ['yarın sabah önce', 'long'], ['ahmetle konuştum ama', 'long'], ['bin iki yüz', 'long'],
  ['kira ödemesi gibi', 'long'], ['eee', 'long']
];
