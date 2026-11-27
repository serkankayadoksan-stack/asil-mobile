// Supertonic 3 modül worker'ı: çıkarım ana iş parçacığını (animasyon, arayüz) dondurmaz.
// new Worker(new URL('./supertonic-worker.mjs', import.meta.url), { type: 'module' })
import { supertonicYukle } from './yukleyici.mjs';

let model = null;
const iptaller = new Set();

self.onmessage = async (e) => {
  const m = e.data || {};
  try {
    if (m.tip === 'hazirla') {
      const t0 = performance.now();
      model = await supertonicYukle({
        ...m.ayar,
        ilerleme: (p) => self.postMessage({ tip: 'ilerleme', id: m.id, ...p }),
      });
      // Isınma + hız ölçümü (gerçek zaman oranı)
      const s0 = performance.now();
      const isinma = await model.cekirdek.parcaSentezle('Merhaba.', model.stiller[m.ayar?.ses || 'M1'], { adim: m.ayar?.adim ?? 5, hiz: m.ayar?.hiz ?? 1.05 });
      const rtf = (performance.now() - s0) / 1000 / Math.max(0.1, isinma.sure);
      self.postMessage({ tip: 'tamam', id: m.id, saglayici: model.saglayici, ornekHizi: model.ornekHizi, rtf, yuklemeMs: performance.now() - t0 });
    } else if (m.tip === 'sentez') {
      if (!model) throw Object.assign(new Error('Model hazır değil'), { kod: 'hazir_degil' });
      const stil = model.stiller[m.ses];
      if (!stil) throw Object.assign(new Error(`Ses yüklenmedi: ${m.ses}`), { kod: 'ses_yok' });
      const s = await model.cekirdek.sentezle(m.metin, stil, { adim: m.adim, hiz: m.hiz, dil: 'tr', iptal: () => iptaller.has(m.id) });
      iptaller.delete(m.id);
      self.postMessage({ tip: 'tamam', id: m.id, ornekler: s.ornekler, ornekHizi: s.ornekHizi }, [s.ornekler.buffer]);
    } else if (m.tip === 'iptal') {
      iptaller.add(m.hedef);
    }
  } catch (hata) {
    self.postMessage({ tip: 'hata', id: m.id, kod: hata?.kod || (hata?.iptal ? 'iptal' : 'sentez'), mesaj: String(hata?.message || hata) });
  }
};
