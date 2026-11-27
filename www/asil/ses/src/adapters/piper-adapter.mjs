// ESKİ / KULLANIM DIŞI — Piper TTS adaptörü.
// Türkçe Piper sesleri ticari ürün için uygun değil: Fahrettin ve Fettah güncel depoda yok,
// DFKI'nin ticari kullanım lisansı belirsiz. Aşil'in varsayılan motoru artık Supertonic 3.
// Bu dosya yalnızca geriye dönük uyumluluk ve kişisel testler için tutuluyor.
import { wavCoz } from '../wav.mjs';

export const PIPER_TURKCE_SESLER = Object.freeze([
  { id: 'tr_TR-fahrettin-medium', ad: 'Fahrettin', cinsiyet: 'erkek', hiz: 22050, ticariKullanim: false, not: 'güncel depoda yok' },
  { id: 'tr_TR-fettah-medium', ad: 'Fettah', cinsiyet: 'erkek', hiz: 22050, ticariKullanim: false, not: 'güncel depoda yok' },
  { id: 'tr_TR-dfki-medium', ad: 'DFKI', cinsiyet: 'erkek', hiz: 22050, ticariKullanim: false, not: 'ticari lisans belirsiz' },
]);

export const VARSAYILAN_KUTUPHANE = 'https://cdn.jsdelivr.net/npm/@mintplex-labs/piper-tts-web@1.0.4/+esm';

/**
 * @param {object} o
 * @param {string} [o.sesId='tr_TR-fahrettin-medium']
 * @param {string|URL} [o.workerUrl]   piper-worker.mjs adresi (varsayılan: bu dosyanın yanındaki)
 * @param {string} [o.kutuphaneUrl]    kendi sunucunuzdaki kopyayı vermek için
 * @param {Worker} [o.worker]          test/özel worker
 */
export function piperAdaptoru(o = {}) {
  const sesId = o.sesId || 'tr_TR-fahrettin-medium';
  const kutuphaneUrl = o.kutuphaneUrl || VARSAYILAN_KUTUPHANE;
  let worker = o.worker || null;
  let sayac = 0;
  const bekleyen = new Map();

  function isci() {
    if (worker) return worker;
    const url = o.workerUrl || new URL('./piper-worker.mjs', import.meta.url);
    worker = new Worker(url, { type: 'module' });
    worker.onmessage = (e) => {
      const m = e.data; const b = bekleyen.get(m.id); if (!b) return;
      if (m.tip === 'ilerleme') { b.ilerleme?.({ yuklenen: m.yuklenen, toplam: m.toplam, oran: m.toplam ? m.yuklenen / m.toplam : null }); return; }
      bekleyen.delete(m.id);
      if (m.tip === 'hata') b.red(new Error(m.mesaj)); else b.coz(m);
    };
    worker.onerror = (e) => { for (const b of bekleyen.values()) b.red(new Error(e.message || 'worker hatası')); bekleyen.clear(); };
    return worker;
  }

  function istek(veri, ilerleme) {
    const id = ++sayac;
    return new Promise((coz, red) => {
      bekleyen.set(id, { coz, red, ilerleme });
      isci().postMessage({ ...veri, id, sesId, kutuphaneUrl });
    });
  }

  return {
    ad: `piper:${sesId}`,
    sesId,
    async hazirla(ilerleme) { await istek({ tip: 'hazirla' }, ilerleme); },
    async sentezle(metin) {
      const m = await istek({ tip: 'sentez', metin });
      return wavCoz(m.wav);
    },
    async modeliSil() { await istek({ tip: 'sil' }); },
    kapat() { for (const b of bekleyen.values()) b.red(new Error('Ses motoru kapatıldı')); bekleyen.clear(); worker?.terminate(); worker = null; },
  };
}
