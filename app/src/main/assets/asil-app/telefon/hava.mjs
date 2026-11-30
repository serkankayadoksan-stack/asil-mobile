// Hava durumu: Open-Meteo (anahtarsız, ücretsiz; kişisel/ticari olmayan kullanım koşulları geçerli).
// Gönderilen tek veri: şehir adı veya yaklaşık konum. Finans verisi veya kişi bilgisi gönderilmez.

const KOD = {
  0: 'açık', 1: 'çoğunlukla açık', 2: 'parçalı bulutlu', 3: 'kapalı', 45: 'sisli', 48: 'kırağılı sis',
  51: 'hafif çiseli', 53: 'çiseli', 55: 'yoğun çiseli', 56: 'dondurucu çiseli', 57: 'dondurucu çiseli',
  61: 'hafif yağmurlu', 63: 'yağmurlu', 65: 'şiddetli yağmurlu', 66: 'dondurucu yağmurlu', 67: 'dondurucu yağmurlu',
  71: 'hafif karlı', 73: 'karlı', 75: 'yoğun karlı', 77: 'kar taneli', 80: 'hafif sağanaklı', 81: 'sağanaklı',
  82: 'şiddetli sağanaklı', 85: 'kar sağanaklı', 86: 'yoğun kar sağanaklı', 95: 'gök gürültülü fırtınalı',
  96: 'dolu ve fırtınalı', 99: 'dolu ve şiddetli fırtınalı',
};
export const havaAciklamasi = (kod) => KOD[kod] || 'değişken';

/**
 * @param {{sehir?:string, enlem?:number, boylam?:number, gun?:0|1}} o
 * @param {{fetchImpl?:typeof fetch}} [ayar]
 */
export async function havaGetir(o, { fetchImpl } = {}) {
  const f = fetchImpl || fetch;
  let { enlem, boylam } = o; let yer = o.sehir || null;
  if (o.sehir) {
    const g = await f(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(o.sehir)}&count=1&language=tr&format=json`);
    if (!g.ok) throw Object.assign(new Error('Konum servisine ulaşılamadı'), { kod: 'ag' });
    const gj = await g.json();
    const r = gj?.results?.[0];
    if (!r) throw Object.assign(new Error('Şehir bulunamadı'), { kod: 'sehir_yok' });
    enlem = r.latitude; boylam = r.longitude; yer = r.name;
  }
  if (!Number.isFinite(enlem) || !Number.isFinite(boylam)) throw Object.assign(new Error('Konum yok'), { kod: 'konum_yok' });
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${enlem.toFixed(2)}&longitude=${boylam.toFixed(2)}`
    + '&current=temperature_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&timezone=auto&forecast_days=2';
  const r = await f(url);
  if (!r.ok) throw Object.assign(new Error('Hava servisine ulaşılamadı'), { kod: 'ag' });
  const j = await r.json();
  const g = o.gun === 1 ? 1 : 0;
  return {
    yer,
    simdi: g === 0 && j.current ? { derece: Math.round(j.current.temperature_2m), durum: havaAciklamasi(j.current.weather_code), ruzgar: Math.round(j.current.wind_speed_10m) } : null,
    gun: {
      enYuksek: Math.round(j.daily.temperature_2m_max[g]), enDusuk: Math.round(j.daily.temperature_2m_min[g]),
      durum: havaAciklamasi(j.daily.weather_code[g]), yagisOlasiligi: j.daily.precipitation_probability_max?.[g] ?? null,
    },
  };
}

/** Bulunma eki: Eskişehir'de, Ankara'da, Sinop'ta, Rize'de */
export function bulunmaEki(ad) {
  const k = String(ad).toLocaleLowerCase('tr-TR');
  const unluler = k.match(/[aeıioöuü]/g) || ['e'];
  const ince = /[eiöü]/.test(unluler[unluler.length - 1]);
  const sert = /[fstkçşhp]$/.test(k);
  return `${ad}'${sert ? 't' : 'd'}${ince ? 'e' : 'a'}`;
}

export function havaCumlesi(h, gun = 0) {
  const yer = h.yer ? `${bulunmaEki(h.yer)} ` : '';
  const ek = (h.gun.yagisOlasiligi ?? 0) >= 50 ? ` Yağış ihtimali yüzde ${h.gun.yagisOlasiligi}, şemsiye almanı öneririm.` : '';
  if (gun === 1) return `${yer}yarın hava ${h.gun.durum}, en yüksek ${h.gun.enYuksek}, en düşük ${h.gun.enDusuk} derece.${ek}`.replace(/^./, (c) => c.toLocaleUpperCase('tr-TR'));
  const s = h.simdi;
  return `${yer}şu an ${s.derece} derece, hava ${s.durum}. Bugün en yüksek ${h.gun.enYuksek}, en düşük ${h.gun.enDusuk} derece.${ek}`.replace(/^./, (c) => c.toLocaleUpperCase('tr-TR'));
}
