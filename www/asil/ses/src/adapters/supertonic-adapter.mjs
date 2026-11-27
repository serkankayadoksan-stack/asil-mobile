// Supertonic 3 adaptörü — varsayılan Aşil ses motoru (OpenRAIL-M model, MIT kod).
// İki kullanım:
//   1) Hazır entegrasyon (önerilen): supertonicAdaptoru({ ses: 'M2' })  -> kendi worker'ında model indirir/çalıştırır
//   2) Özel: supertonicAdaptoru({ yukle, sentez, ses })                  -> kendi sentez fonksiyonunuz
import { SUPERTONIC_ERKEK_SESLER } from '../supertonic/supertonic-cekirdek.mjs';

export { SUPERTONIC_ERKEK_SESLER };

/**
 * @param {object} o
 * @param {'M1'|'M2'|'M3'|'M4'|'M5'} [o.ses='M1']
 * @param {number} [o.adim=5]        akış eşleme adımı: düşük = hızlı (telefon), yüksek = daha temiz
 * @param {number} [o.hiz=1.05]      konuşma hızı
 * @param {string} [o.modelUrl]      kendi CDN'iniz; varsayılan Hugging Face
 * @param {'auto'|'webgpu'|'wasm'} [o.saglayici='auto']
 * @param {object} [o.dosyalar]      dosya yolları (int8 varyantı için)
 * @param {string|URL} [o.workerUrl]
 * @param {number} [o.zamanAsimiMs=60000]  tek sentez için üst süre
 */
export function supertonicAdaptoru(o = {}) {
  let ses = o.ses || 'M1';
  if (!SUPERTONIC_ERKEK_SESLER.includes(ses)) throw new Error(`Erkek ses seçin: ${SUPERTONIC_ERKEK_SESLER.join(', ')}`);

  // --- 2) Özel sentez fonksiyonu ---
  if (o.yukle || o.sentez) {
    if (typeof o.yukle !== 'function' || typeof o.sentez !== 'function') throw new Error('yukle ve sentez fonksiyonları zorunlu');
    return {
      ad: `supertonic:${ses}`,
      async hazirla(ilerleme) { await o.yukle(ilerleme); },
      async sentezle(metin) {
        const s = await o.sentez(metin, { ses, dil: o.dil || 'tr' });
        if (!(s?.ornekler instanceof Float32Array)) throw new Error('Supertonic sentezi Float32Array döndürmeli');
        return s;
      },
    };
  }

  // --- 1) Hazır worker entegrasyonu ---
  let worker = null; let ilkWorker = o.worker || null; let sayac = 0; const bekleyen = new Map();
  let bilgi = null;
  const zamanAsimi = o.zamanAsimiMs ?? 60000;
  const yuklemeAsimi = o.yuklemeZamanAsimiMs ?? 600000;
  function kapat(neden = 'Ses motoru kapatıldı', kod = 'iptal') {
    for (const b of bekleyen.values()) { clearTimeout(b.zamanlayici); b.red(Object.assign(new Error(neden), { kod })); }
    bekleyen.clear(); worker?.terminate(); worker = null; bilgi = null;
  }

  function isci() {
    if (worker) return worker;
    worker = ilkWorker || new Worker(o.workerUrl || new URL('../supertonic/supertonic-worker.mjs', import.meta.url), { type: 'module' });
    ilkWorker = null;
    worker.onmessage = (e) => {
      const m = e.data; const b = bekleyen.get(m.id); if (!b) return;
      if (m.tip === 'ilerleme') { b.ilerleme?.(m); return; }
      clearTimeout(b.zamanlayici); bekleyen.delete(m.id);
      if (m.tip === 'hata') b.red(Object.assign(new Error(m.mesaj), { kod: m.kod })); else b.coz(m);
    };
    worker.onerror = (e) => {
      kapat(e.message || 'Ses motoru çöktü', 'worker');
    };
    return worker;
  }

  function istek(veri, { ilerleme, sure } = {}) {
    const id = ++sayac;
    return new Promise((coz, red) => {
      const zamanlayici = sure ? setTimeout(() => {
        kapat('Ses motoru zaman aşımına uğradı', 'zaman_asimi');
      }, sure) : null;
      bekleyen.set(id, { coz, red, ilerleme, zamanlayici });
      try { isci().postMessage({ ...veri, id }); } catch (e) { clearTimeout(zamanlayici); bekleyen.delete(id); red(e); }
    });
  }

  return {
    get ad() { return `supertonic:${ses}`; },
    get ses() { return ses; },
    /** Modeli yeniden yüklemeden sesi değiştirir (5 erkek ses stili birlikte yüklenir). */
    sesSec(yeni) { if (!SUPERTONIC_ERKEK_SESLER.includes(yeni)) throw new Error(`Erkek ses seçin: ${SUPERTONIC_ERKEK_SESLER.join(', ')}`); ses = yeni; },
    get bilgi() { return bilgi; }, // {saglayici:'webgpu'|'wasm', rtf, ornekHizi}
    async hazirla(ilerleme) {
      bilgi = await istek({
        tip: 'hazirla',
        ayar: { ses, sesler: [...SUPERTONIC_ERKEK_SESLER], adim: o.adim ?? 5, hiz: o.hiz ?? 1.05, modelUrl: o.modelUrl, saglayici: o.saglayici, dosyalar: o.dosyalar, ortUrl: o.ortUrl },
      }, {
        sure: yuklemeAsimi,
        ilerleme: (p) => ilerleme?.({ asama: p.asama, yuklenen: p.yuklenen, toplam: p.toplam, oran: p.oran, onbellekten: p.onbellekten }),
      });
      if (bilgi.rtf > 1.5) bilgi.uyari = 'yavas_cihaz'; // gerçek zamandan yavaş: daha az adım önerilir
      return bilgi;
    },
    async sentezle(metin) {
      const m = await istek({ tip: 'sentez', metin, ses, adim: o.adim ?? 5, hiz: o.hiz ?? 1.05 }, { sure: zamanAsimi });
      return { ornekler: m.ornekler, ornekHizi: m.ornekHizi };
    },
    kapat,
  };
}
