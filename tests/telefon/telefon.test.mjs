// Telefon komutları — sahte Android eklentisiyle. Gerçek telefon testi DEĞİLDİR.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { telefonKomutuAyristir as P, onaySinyali } from '../../app/src/main/assets/asil-app/telefon/telefon-ayristirici.mjs';
import { telefonAsistaniOlustur, kisiBul, numaraNormal } from '../../app/src/main/assets/asil-app/telefon/telefon-asistani.mjs';
import { asilYonlendirici } from '../../app/src/main/assets/asil-app/telefon/asil-yonlendirici.mjs';
import { havaGetir, havaCumlesi, bulunmaEki } from '../../app/src/main/assets/asil-app/telefon/hava.mjs';
import { webEklentisi } from '../../app/src/main/assets/asil-app/telefon/eklenti.mjs';

const KISILER = [
  { ad: 'Ahmet Yılmaz', numaralar: ['0532 111 22 33'] },
  { ad: 'Ahmet Kaya', numaralar: ['+90 533 444 55 66'] },
  { ad: 'Annem', numaralar: ['05051234567'] },
  { ad: 'Mehmet Demir', numaralar: ['0544 999 88 77'] },
  { ad: 'Ofis', numaralar: ['02223334455'] },
];
const UYGULAMALAR = [{ ad: 'Instagram', paket: 'com.instagram.android' }, { ad: 'Spotify', paket: 'com.spotify.music' }, { ad: 'WhatsApp', paket: 'com.whatsapp' }];

function sahteEklenti(ek = {}) {
  const c = [];
  const kaydet = (ad, sonuc = {}) => async (a) => { c.push({ ad, a }); return typeof sonuc === 'function' ? sonuc(a) : sonuc; };
  return {
    c,
    kisileriGetir: kaydet('kisileriGetir', { kisiler: KISILER }),
    ara: kaydet('ara', { dogrudan: true }),
    whatsappMesaj: kaydet('whatsappMesaj', (a) => ({ otomatik: !!a.otomatikGonder })),
    whatsappSohbetAc: kaydet('whatsappSohbetAc'),
    bildirimdeAra: kaydet('bildirimdeAra', { erisim: true, sonuclar: [{ zaman: Date.UTC(2026, 10, 25, 15, 40), kisi: 'Ahmet Yılmaz', metin: 'Kira yarın yatar' }] }),
    uygulamalariGetir: kaydet('uygulamalariGetir', { uygulamalar: UYGULAMALAR }),
    uygulamaAc: kaydet('uygulamaAc'), muzikCal: kaydet('muzikCal'), rota: kaydet('rota'),
    alarmKur: kaydet('alarmKur'), zamanlayici: kaydet('zamanlayici'), fener: kaydet('fener'),
    ...ek,
  };
}
const HAVA = async ({ sehir }) => ({ yer: sehir ? 'Eskişehir' : 'Bulunduğun yer', simdi: { derece: 8, durum: 'parçalı bulutlu', ruzgar: 12 }, gun: { enYuksek: 11, enDusuk: 2, durum: 'yağmurlu', yagisOlasiligi: 70 } });
function kur(ek = {}) {
  const e = sahteEklenti(ek.eklenti);
  let t = 1_700_000_000_000;
  const a = telefonAsistaniOlustur({ eklenti: e, havaKaynagi: HAVA, konumAl: async () => ({ enlem: 39.77, boylam: 30.52 }), saat: () => t, ayarlar: ek.ayarlar });
  return { a, e, ileri: (ms) => { t += ms; }, son: (ad) => e.c.filter((x) => x.ad === ad).at(-1) };
}

describe('T1. Ayrıştırıcı', () => {
  const durumlar = [
    ["Ahmet'i ara", { tip: 'ara', kisi: 'ahmet' }],
    ['annemi çevir', { tip: 'ara', kisi: 'annemi' }],
    ['0532 123 45 67 ara', { tip: 'ara', numara: '05321234567' }],
    ["WhatsApp'tan Ahmet'e akşam geliyorum yaz", { tip: 'whatsapp_mesaj', kisi: 'ahmet', metin: 'akşam geliyorum' }],
    ["whatsapptan ahmet yılmaz'a yarın toplantı var diye mesaj at", { tip: 'whatsapp_mesaj', kisi: 'ahmet yılmaz', metin: 'yarın toplantı var' }],
    ["Mehmet'e whatsapp mesajı at: dosyayı gönderdim", { tip: 'whatsapp_mesaj', kisi: 'mehmet', metin: 'dosyayı gönderdim' }],
    ["WhatsApp'tan Mehmet ile olan yazışmayı bul", { tip: 'whatsapp_bul', kisi: 'mehmet', sorgu: null }],
    ["whatsapp'ta ahmet'in kira hakkındaki mesajını bul", { tip: 'whatsapp_bul', kisi: 'ahmet', sorgu: 'kira' }],
    ['whatsapptan içinde fatura geçen mesajları bul', { tip: 'whatsapp_bul', kisi: null, sorgu: 'fatura' }],
    ['ahmet ile olan whatsapp sohbetini aç', { tip: 'whatsapp_ac', kisi: 'ahmet' }],
    ['YouTube müzikten Tarkan aç', { tip: 'muzik', sorgu: 'tarkan' }],
    ['müzik aç', { tip: 'muzik', sorgu: null }],
    ['sezen aksu şarkısı çal', { tip: 'muzik', sorgu: 'sezen aksu' }],
    ['finans programlarını aç', { tip: 'uygulama_ac', uygulama: 'eon finans' }],
    ["instagram'ı aç", { tip: 'uygulama_ac', uygulama: 'instagram' }],
    ['bugün hava kaç derece', { tip: 'hava', sehir: null, gun: 0 }],
    ["yarın Eskişehir'de hava nasıl", { tip: 'hava', sehir: 'eskişehir', gun: 1 }],
    ['ankarada hava kaç derece', { tip: 'hava', sehir: 'ankara', gun: 0 }],
    ["Kadıköy'e rota ayarla", { tip: 'rota', hedef: 'kadıköy', mod: 'd' }],
    ['rotayı ofis olarak ayarla', { tip: 'rota', hedef: '@is' }],
    ["beni taksim'e yürüyerek götür", { tip: 'rota', hedef: 'taksim', mod: 'w' }],
    ['sabah 7 buçuğa alarm kur', { tip: 'alarm', saat: 7, dakika: 30 }],
    ['akşam sekizde alarm kur', { tip: 'alarm', saat: 20, dakika: 0 }],
    ['10 dakikalık zamanlayıcı kur', { tip: 'zamanlayici', saniye: 600 }],
    ['feneri aç', { tip: 'fener', acik: true }],
    ['feneri kapat', { tip: 'fener', acik: false }],
  ];
  for (const [metin, bek] of durumlar) {
    test(metin, () => {
      const r = P(metin);
      assert.ok(r, 'telefon komutu algılanmadı');
      for (const [k, v] of Object.entries(bek)) assert.deepEqual(r[k], v, `${k}`);
    });
  }
  test('finans cümleleri telefon komutu sayılmaz', () => {
    for (const m of ['bu ay markete ne kadar harcadım', 'kira için hatırlatma kur', 'elektrik faturasını ödendi yap', 'geçen aya göre harcamam nasıl', 'ödenmemiş faturalarım hangileri', 'havale ücreti ne kadar']) {
      assert.equal(P(m), null, m);
    }
  });
  test('onay sinyali: olumsuz ve çelişkili ifadeler onay değildir', () => {
    assert.equal(onaySinyali('evet').onay, true);
    assert.equal(onaySinyali('evet ara').onay, true);
    for (const m of ['tamam ama yapma', 'evet ama dur', 'hayır', 'gönderme', 'arama']) assert.equal(onaySinyali(m).onay, false, m);
    assert.equal(onaySinyali('tamam ama yapma').red, true);
  });
});

describe('T2. Asistan güvenliği', () => {
  test('arama onay ister, onaydan sonra numarayla aranır', async () => {
    const { a, e, son } = kur();
    const y = await a.isle('Mehmet\'i ara');
    assert.equal(y.tur, 'onay_gerekli');
    assert.match(y.konusma, /Mehmet Demir aransın mı/);
    assert.equal(e.c.filter((x) => x.ad === 'ara').length, 0);
    const o = await a.isle('evet');
    assert.equal(o.tur, 'cevap');
    assert.equal(son('ara').a.numara, '905449998877');
  });
  test('"tamam ama yapma" aramayı yaptırmaz', async () => {
    const { a, e } = kur();
    await a.isle('annemi ara');
    const r = await a.isle('tamam ama yapma');
    assert.notEqual(r.tur, 'cevap');
    assert.equal(e.c.filter((x) => x.ad === 'ara').length, 0);
  });
  test('araya giren başka komut bekleyen aramayı iptal eder', async () => {
    const { a, e } = kur();
    await a.isle('annemi ara');
    await a.isle('feneri aç');
    await a.isle('evet');
    assert.equal(e.c.filter((x) => x.ad === 'ara').length, 0);
  });
  test('onayla() yalnızca boolean true kabul eder; süre dolunca uygulamaz', async () => {
    const { a, e, ileri } = kur();
    const y = await a.isle('annemi ara');
    assert.notEqual((await a.onayla(y.onayId, 'evet')).tur, 'cevap');
    const y2 = await a.isle('annemi ara');
    ileri(61_000);
    assert.equal((await a.onayla(y2.onayId, true)).tur, 'hata');
    assert.equal(e.c.filter((x) => x.ad === 'ara').length, 0);
  });
  test('aynı adlı iki kişi: seçim sorulur, "ikincisi" ile devam', async () => {
    const { a } = kur();
    const y = await a.isle("Ahmet'i ara");
    assert.equal(y.tur, 'netlestirme');
    assert.equal(y.adaylar.length, 2);
    const y2 = await a.isle('ikincisi');
    assert.equal(y2.tur, 'onay_gerekli');
    assert.match(y2.konusma, /Ahmet Kaya/);
  });
  test('rehberde olmayan kişi uydurulmaz', async () => {
    const { a, e } = kur();
    const y = await a.isle('zeynep\'i ara');
    assert.equal(y.tur, 'netlestirme');
    assert.equal(e.c.filter((x) => x.ad === 'ara').length, 0);
  });
  test('doğrudan numara aranabilir (onaylı)', async () => {
    const { a, son } = kur();
    const y = await a.isle('0532 123 45 67 ara');
    assert.equal(y.tur, 'onay_gerekli');
    await a.isle('evet');
    assert.equal(son('ara').a.numara, '905321234567');
  });
});

describe('T3. WhatsApp', () => {
  test('mesaj: onay -> yazılı halde açılır (varsayılan otomatik gönderim kapalı)', async () => {
    const { a, son } = kur();
    const y = await a.isle("WhatsApp'tan Mehmet'e akşam geliyorum yaz");
    assert.equal(y.tur, 'onay_gerekli');
    assert.match(y.konusma, /akşam geliyorum/);
    const r = await a.isle('evet gönder');
    assert.match(r.konusma, /Gönder'e dokunman yeterli/);
    assert.deepEqual(son('whatsappMesaj').a, { numara: '905449998877', metin: 'akşam geliyorum', otomatikGonder: false });
  });
  test('otomatik gönderim ayarı açıksa eklentiye iletilir', async () => {
    const { a, son } = kur({ ayarlar: { whatsappOtomatikGonder: true } });
    await a.isle("whatsapptan annem'e geliyorum yaz");
    await a.isle('evet');
    assert.equal(son('whatsappMesaj').a.otomatikGonder, true);
  });
  test('metin yoksa sorulur, sonraki cümle mesaj olur', async () => {
    const { a } = kur();
    const y = await a.isle("whatsapptan Mehmet'e mesaj at");
    assert.equal(y.tur, 'netlestirme');
    assert.match(y.konusma, /ne yazayım/);
    const y2 = await a.isle('toplantı ertelendi');
    assert.equal(y2.tur, 'onay_gerekli');
    assert.match(y2.konusma, /toplantı ertelendi/);
  });
  test('yazışma bulma: bildirim arşivinde arar', async () => {
    const { a, son } = kur();
    const y = await a.isle("whatsapp'ta ahmet'in kira hakkındaki mesajını bul");
    assert.equal(y.tur, 'cevap');
    assert.match(y.konusma, /Kira yarın yatar/);
    assert.deepEqual(son('bildirimdeAra').a, { kisi: 'ahmet', sorgu: 'kira', limit: 5 });
  });
  test('bildirim erişimi yoksa dürüstçe söyler', async () => {
    const { a } = kur({ eklenti: { bildirimdeAra: async () => ({ erisim: false }) } });
    const y = await a.isle('whatsapptan mehmet ile olan yazışmayı bul');
    assert.equal(y.hata, 'bildirim_erisimi');
  });
  test('WhatsApp yüklü değilse anlaşılır hata', async () => {
    const { a } = kur({ eklenti: { whatsappMesaj: async () => { throw Object.assign(new Error('x'), { code: 'whatsapp_yok' }); } } });
    await a.isle("whatsapptan annem'e geliyorum yaz");
    const r = await a.isle('evet');
    assert.match(r.konusma, /WhatsApp yüklü görünmüyor/);
  });
});

describe('T4. Diğer komutlar', () => {
  test('müzik, uygulama, finans ekranı, rota, alarm, zamanlayıcı, fener', async () => {
    const { a, son } = kur();
    assert.match((await a.isle('YouTube müzikten Tarkan aç')).konusma, /Tarkan açılıyor/);
    assert.equal(son('muzikCal').a.sorgu, 'tarkan');
    assert.match((await a.isle("instagram'ı aç")).konusma, /Instagram açılıyor/);
    assert.equal(son('uygulamaAc').a.paket, 'com.instagram.android');
    // Eon Finans ayrı uygulama: telefonda kurulu değilse bulunamadı denir, ekran içi açılış yok
    assert.equal((await a.isle('finans programlarını aç')).ekran, undefined);
    await a.isle("Kadıköy'e rota ayarla");
    assert.deepEqual(son('rota').a, { hedef: 'kadıköy', mod: 'd' });
    assert.match((await a.isle('sabah 7 buçuğa alarm kur')).konusma, /07:30/);
    assert.match((await a.isle('10 dakikalık zamanlayıcı kur')).konusma, /10 dakika/);
    assert.match((await a.isle('feneri aç')).konusma, /Fener açıldı/);
  });
  test('olmayan uygulama uydurulmaz', async () => {
    const { a, e } = kur();
    const y = await a.isle('tiktok\'u aç');
    assert.equal(y.tur, 'netlestirme');
    assert.equal(e.c.filter((x) => x.ad === 'uygulamaAc').length, 0);
  });
  test('hava: şehirli ve konumlu', async () => {
    const { a } = kur();
    const y = await a.isle("yarın Eskişehir'de hava nasıl");
    assert.match(y.konusma, /Eskişehir'de yarın hava yağmurlu/);
    assert.match(y.konusma, /şemsiye/);
    const y2 = await a.isle('bugün hava kaç derece');
    assert.match(y2.konusma, /8 derece/);
  });
  test('saatsiz alarm saati sorar', async () => {
    const { a } = kur();
    assert.equal((await a.isle('alarm kur')).tur, 'netlestirme');
  });
});

describe('T5. Yönlendirici ve yardımcılar', () => {
  test('telefon komutu telefona, finans sorusu finansa gider; telefon komutu finans onayını iptal eder', async () => {
    const { a } = kur();
    const finansCagri = []; let iptal = 0;
    const finans = { isle: async (m) => { finansCagri.push(m); return { tur: 'cevap', konusma: 'finans' }; }, iptalEt: () => { iptal++; }, onayla: async () => ({}) };
    const y = asilYonlendirici({ telefon: a, finans });
    assert.equal((await y.isle('feneri aç')).kaynak, 'telefon');
    assert.equal(iptal, 1);
    assert.equal((await y.isle('bu ay markete ne kadar harcadım')).kaynak, 'finans');
    assert.deepEqual(finansCagri, ['bu ay markete ne kadar harcadım']);
  });
  test('onay kimliği doğru tarafa gider', async () => {
    const { a, e } = kur();
    const finans = { isle: async () => ({}), iptalEt() {}, onayla: async () => ({ tur: 'finans_onay' }) };
    const y = asilYonlendirici({ telefon: a, finans });
    const t = await y.isle('annemi ara');
    await y.onayla(t.onayId, true);
    assert.equal(e.c.filter((x) => x.ad === 'ara').length, 1);
    assert.equal((await y.onayla('onay_123', true)).tur, 'finans_onay');
  });
  test('numara normalleştirme ve kişi eşleştirme', () => {
    assert.equal(numaraNormal('0532 111 22 33'), '905321112233');
    assert.equal(numaraNormal('+90 (533) 444-55-66'), '905334445566');
    assert.equal(numaraNormal('5051234567'), '905051234567');
    assert.equal(kisiBul('annemi', KISILER)[0].ad, 'Annem');
    assert.equal(kisiBul('ahmet yılmazı', KISILER)[0].ad, 'Ahmet Yılmaz');
    assert.equal(kisiBul('ahmet', KISILER).length, 2);
  });
  test('Türkçe bulunma eki', () => {
    assert.equal(bulunmaEki('Eskişehir'), "Eskişehir'de");
    assert.equal(bulunmaEki('Ankara'), "Ankara'da");
    assert.equal(bulunmaEki('Sinop'), "Sinop'ta");
    assert.equal(bulunmaEki('Kocaeli'), "Kocaeli'de");
  });
  test('hava servisi: sahte fetch ile istek biçimi ve cümle', async () => {
    const istekler = [];
    const fetchImpl = async (u) => {
      istekler.push(u);
      if (u.includes('geocoding')) return { ok: true, json: async () => ({ results: [{ name: 'Eskişehir', latitude: 39.78, longitude: 30.52 }] }) };
      return { ok: true, json: async () => ({ current: { temperature_2m: 7.6, weather_code: 3, wind_speed_10m: 10 }, daily: { temperature_2m_max: [10.4, 9], temperature_2m_min: [1.2, 0], weather_code: [3, 61], precipitation_probability_max: [10, 80] } }) };
    };
    const h = await havaGetir({ sehir: 'eskişehir', gun: 0 }, { fetchImpl });
    assert.match(istekler[0], /name=eski%C5%9Fehir/);
    assert.match(istekler[1], /latitude=39\.78&longitude=30\.52/);
    assert.equal(havaCumlesi(h, 0), "Eskişehir'de şu an 8 derece, hava kapalı. Bugün en yüksek 10, en düşük 1 derece.");
  });
  test('web yedeği: tarayıcıda yalnızca bağlantı açar, arka plan özelliklerini sahte çalıştırmaz', async () => {
    const acilan = [];
    const w = webEklentisi((u) => acilan.push(u));
    await w.whatsappMesaj({ numara: '905321112233', metin: 'selam' });
    assert.equal(acilan[0], 'https://wa.me/905321112233?text=selam');
    await assert.rejects(w.dinlemeBaslat(), /yalnızca Android/);
    assert.equal((await w.bildirimdeAra()).erisim, false);
  });
});
