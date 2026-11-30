// Aşil Mobile telefon asistanının beklediği eklenti arayüzü (AsilTelefon), bu uygulamanın yerel köprüsü üzerinden.
// Yerel işlemler AsilNative.tel(id, yöntem, json) ile başlar, sonuç "asil:tel" olayıyla döner.
// Hatırlatıcı ve alarm bu uygulamanın kendi hatırlatma sistemini (Reminders) kullanır: tek liste, tek bildirim kanalı.
import { webEklentisi } from './eklenti.mjs';

const N = globalThis.AsilNative;
const hata = (mesaj, code) => Object.assign(new Error(mesaj), { code });

let sira = 0;
const bekleyen = new Map();
globalThis.addEventListener?.('asil:tel', (e) => {
  const d = e.detail || {};
  const p = bekleyen.get(d.id);
  if (!p) return;
  bekleyen.delete(d.id); clearTimeout(p.zaman);
  if (d.ok) p.coz(d.veri || {}); else p.red(hata(d.mesaj || 'İşlem yapılamadı', d.kod || 'hata'));
});

function cagir(yontem, arg = {}, ms = 60_000) {
  if (!N?.tel) return Promise.reject(hata('Yalnızca Android uygulamasında çalışır', 'uygulama_yok'));
  return new Promise((coz, red) => {
    const id = `t${++sira}_${Date.now().toString(36)}`;
    const zaman = setTimeout(() => { bekleyen.delete(id); red(hata('Telefon yanıt vermedi', 'zaman_asimi')); }, ms);
    bekleyen.set(id, { coz, red, zaman });
    try { N.tel(id, yontem, JSON.stringify(arg || {})); } catch (e) { bekleyen.delete(id); clearTimeout(zaman); red(hata('Köprü hatası', 'hata')); }
  });
}

const ESLE = 'asil_hatirlatici_esle';
const esleOku = () => { try { return JSON.parse(localStorage.getItem(ESLE) || '{}') || {}; } catch { return {}; } };
const esleYaz = (o) => { try { localStorage.setItem(ESLE, JSON.stringify(o)); } catch { /* yok */ } };
const parse = (s) => { try { return JSON.parse(s); } catch { return {}; } };

export function koprusuEklentisi() {
  if (!N?.tel) return webEklentisi();
  const yerel = (ad, ms) => (arg) => cagir(ad, arg, ms);
  return {
    web: false,
    durum: async () => {
      const d = await cagir('durum', {}, 15_000).catch(() => ({}));
      return { ...d, dinliyor: !!(N.wakeRunning && N.wakeRunning()), tanimaHedefi: 'sistem' };
    },
    izinIste: yerel('izinIste', 600_000),
    ayarAc: yerel('ayarAc', 600_000),
    kisileriGetir: yerel('kisileriGetir', 30_000),
    ara: yerel('ara'),
    whatsappMesaj: yerel('whatsappMesaj'),
    whatsappSohbetAc: yerel('whatsappSohbetAc'),
    bildirimdeAra: yerel('bildirimdeAra', 30_000),
    uygulamalariGetir: yerel('uygulamalariGetir', 30_000),
    uygulamaAc: yerel('uygulamaAc'),
    muzikCal: yerel('muzikCal'),
    rota: yerel('rota'),
    alarmKur: yerel('alarmKur'),
    zamanlayici: yerel('zamanlayici'),
    fener: yerel('fener'),
    takvimEkle: yerel('takvimEkle', 30_000),
    takvimSil: yerel('takvimSil', 30_000),
    youtubeAra: yerel('youtubeAra'),
    smsHazirla: yerel('smsHazirla'),
    sesSeviyesi: yerel('sesSeviyesi'),
    ayarPaneli: yerel('ayarPaneli'),
    dizinDurumu: yerel('dizinDurumu', 30_000),
    dizinle: yerel('dizinle', 600_000),
    aramaYap: yerel('aramaYap', 120_000),
    whatsappSohbetIceAktar: yerel('whatsappSohbetIceAktar', 900_000),
    klasorEkle: yerel('klasorEkle', 900_000),
    dizinSil: yerel('dizinSil', 30_000),
    // Hatırlatıcı: uygulamanın kendi hatırlatma listesine yazılır ("Hatırlatmalarım neler" burada görünür)
    async hatirlaticiKur({ id, baslik, zamanMs }) {
      if (!N.addReminder) throw hata('Hatırlatma kurulamadı', 'uygulama_yok');
      const r = parse(N.addReminder(zamanMs, baslik || 'Hatırlatma'));
      if (!r.ok) throw hata('Hatırlatma kurulamadı', r.error === 'time' ? 'gecersiz' : 'hata');
      const e = esleOku(); e[id] = r.id; esleYaz(e);
      return { ok: true, tam: r.exact !== false };
    },
    async hatirlaticiIptal({ id }) {
      const e = esleOku(); const rid = e[id];
      const ok = !!(rid && N.cancelReminder && N.cancelReminder(rid));
      delete e[id]; esleYaz(e);
      return { ok };
    },
    // Ses: bu uygulamanın kendi dinleme/uyandırma sistemi kullanılır
    komutDinle: async () => { throw hata('Bu ekranda sesli mod kullanılır', 'uygulama_yok'); },
    dinlemeBaslat: async () => { N.setWakeEnabled?.(true); return {}; },
    dinlemeDurdur: async () => { N.setWakeEnabled?.(false); return {}; },
    dinlemeyeDevam: async () => ({}),
    addListener: async () => ({ remove() {} }),
  };
}
