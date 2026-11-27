// Sürekli konuşma modu: Aşil cevap verdikten sonra "Hey Aşil" demeden dinlemeye devam eder.
// Kurallar:
//  - Mod kapalıyken yalnızca onay / seçim / eksik bilgi sorularından sonra dinlenir (önceki davranış).
//  - Üst üste 2 kez konuşma duyulmazsa oturum kapanır (mikrofon boşuna açık kalmaz).
//  - "Tamam bu kadar", "teşekkürler", "sağ ol", "görüşürüz" oturumu kapatır.
//  - Bir oturumda en fazla 20 tur; sonra kapanır (unutulmuş açık mikrofonu önler).

import { katla, normal } from '../metin.mjs';

const BEKLEYEN = new Set(['onay_gerekli', 'plan_onay', 'netlestirme']);
const SESSIZ_HATA = /^tanima_(6|7|bos)$|^tanima_bos$/; // 6: konuşma zaman aşımı, 7: eşleşme yok

export function kapanisMi(metin) {
  const f = katla(normal(metin)).replace(/[.!?]+$/, '');
  return /^(tesekkur(ler| ederim)?|sag ?ol(un)?|eyvallah|tamam bu kadar|bu kadar|simdilik bu kadar|gorusuruz|baska bir sey yok|yok bu kadar|tamam tesekkurler|tamam sag ol)$/.test(f);
}

/**
 * @param {{acik: ()=>boolean, azamiSessizlik?: number, azamiTur?: number}} o
 */
export function surekliKonusmaOlustur({ acik, azamiSessizlik = 2, azamiTur = 20 }) {
  let tur = 0; let sessizlik = 0; let aktif = false;

  return {
    basla() { aktif = true; tur = 0; sessizlik = 0; },
    bitir() { aktif = false; },
    get aktif() { return aktif; },

    /** Aşil cevap verdikten sonra ne yapılacak: 'dinle_cevap' | 'dinle' | 'bekle' */
    sonrakiAdim(yanit, { sesli = false } = {}) {
      if (yanit?.tur === 'sistem' && yanit.eylem === 'sonlandir') { aktif = false; return 'bekle'; }
      if (!sesli) return 'bekle';
      if (BEKLEYEN.has(yanit?.tur)) return 'dinle_cevap';
      if (!acik()) { aktif = false; return 'bekle'; }
      tur += 1;
      if (tur >= azamiTur) { aktif = false; return 'bekle'; }
      aktif = true;
      return 'dinle';
    },

    /** Dinleme bitti: {eylem:'cevapla'|'tekrar_dinle'|'kapanis'|'kapat', konusma?} */
    dinlemeSonucu({ metin, hata } = {}) {
      if (metin && metin.trim()) {
        sessizlik = 0;
        if (aktif && kapanisMi(metin)) { aktif = false; return { eylem: 'kapanis', konusma: 'Rica ederim. Bir şey olursa seslen.' }; }
        return { eylem: 'cevapla' };
      }
      const sessiz = !hata || SESSIZ_HATA.test(String(hata));
      if (!aktif || !sessiz) { aktif = false; return { eylem: 'kapat' }; }
      sessizlik += 1;
      if (sessizlik >= azamiSessizlik) { aktif = false; return { eylem: 'kapat', konusma: 'Bir şey olursa "Hey Aşil" de.' }; }
      return { eylem: 'tekrar_dinle' };
    },
  };
}
