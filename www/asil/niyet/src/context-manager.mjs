// Bağlam yöneticisi: "peki geçen ay?", "ya ofiste?", "bir önceki ay", "geçen yılın aynı ayıyla karşılaştır"
// gibi eksik cümleleri önceki sorguya göre tamamlar. Yalnızca NİYET saklanır; finans sonuçları saklanmaz
// ve modele asla gönderilmez.

import { oncekiDonem, gecenYilAyni, donemCoz } from './date-resolver.mjs';

const DONEM_ALANLARI = ['donem', 'n', 'baslangic', 'bitis'];

const donemVar = (o) => o && o.donem != null;
const donemKopyala = (o) => Object.fromEntries(DONEM_ALANLARI.map((k) => [k, o?.[k] ?? null]));
const ozelDonem = (aralik) => ({ donem: 'ozel', n: null, baslangic: aralik.baslangic, bitis: aralik.bitis });

export class BaglamYoneticisi {
  /**
   * @param {{maxTur?:number, zamanAsimiMs?:number, bekleyenZamanAsimiMs?:number, saat?:()=>number}} o
   */
  constructor({ maxTur = 10, zamanAsimiMs = 10 * 60 * 1000, bekleyenZamanAsimiMs = 3 * 60 * 1000, saat = () => Date.now() } = {}) {
    this.maxTur = maxTur;
    this.zamanAsimiMs = zamanAsimiMs;
    this.bekleyenZamanAsimiMs = bekleyenZamanAsimiMs;
    this.saat = saat;
    this.gecmis = [];     // [{niyet, ts}] — yalnızca doğrulanmış sorgu niyetleri
    this.bekleyen = null; // {tur, ..., ts}
  }

  // ---------- Son sorgu ----------
  sonSorgu() {
    const son = this.gecmis[this.gecmis.length - 1];
    if (!son) return null;
    if (this.saat() - son.ts > this.zamanAsimiMs) return null;
    return son.niyet;
  }

  sorguKaydet(niyet, aralik, olcut) {
    const kayit = {
      sorgu_tipi: niyet.sorgu_tipi, alan: niyet.alan, kategori: niyet.kategori,
      odeme_durumu: niyet.odeme_durumu, ...donemKopyala(niyet),
      _aralik: aralik ? { ...aralik } : null, olcut: olcut || null,
    };
    this.gecmis.push({ niyet: kayit, ts: this.saat() });
    if (this.gecmis.length > this.maxTur) this.gecmis.shift();
  }

  // ---------- Bekleyen durum (netleştirme / çoklu işlem / hedef seçimi / onay) ----------
  bekleyenAyarla(durum) { this.bekleyen = { ...durum, ts: this.saat() }; }

  bekleyenAl(tur) {
    if (!this.bekleyen) return null;
    if (this.saat() - this.bekleyen.ts > this.bekleyenZamanAsimiMs) { this.bekleyen = null; return null; }
    if (tur && this.bekleyen.tur !== tur) return null;
    return this.bekleyen;
  }

  bekleyenTemizle() { this.bekleyen = null; }

  sifirla() { this.gecmis = []; this.bekleyen = null; }

  /** Modele gidecek bağlam: sadece yapısal alanlar, tutar/kayıt/sonuç YOK. */
  modelOzeti() {
    const s = this.sonSorgu();
    const b = this.bekleyenAl('netlestirme');
    return {
      onceki_sorgu: s ? {
        sorgu_tipi: s.sorgu_tipi, alan: s.alan, kategori: s.kategori, ...donemKopyala(s),
      } : null,
      bekleyen_soru: b ? b.eksik[0] : null,
    };
  }

  /**
   * Kısmi niyeti bağlamla tamamlar.
   * @param {object} p  ham niyet (yerel ayrıştırıcı veya model)
   * @param {object} s  sinyaller
   * @param {string} bugun
   * @returns {{niyet:object, olcut:string|null, kaynak:'dogrudan'|'baglam'|'netlestirme'}}
   */
  birlestir(p, s = {}, bugun) {
    // 1) Bekleyen netleştirmeyi doldurma
    const bek = this.bekleyenAl('netlestirme');
    if (bek && p.niyet !== 'islem' && (!p.sorgu_tipi || p.sorgu_tipi === bek.kismi.sorgu_tipi)) {
      const m = { ...bek.kismi, eksik_bilgi: [] };
      if (donemVar(p)) Object.assign(m, donemKopyala(p));
      for (const k of ['alan', 'kategori', 'odeme_durumu']) if (p[k] != null) m[k] = p[k];
      if (p.karsilastirma) m.karsilastirma = p.karsilastirma;
      m.niyet = 'sorgu';
      this.bekleyenTemizle();
      return { niyet: m, olcut: bek.olcut || p.olcut || null, kaynak: 'netlestirme' };
    }

    const son = this.sonSorgu();
    const atif = p.onceki_soruya_atif || s.takip || s.oncekiAy || s.gecenYilAyni;
    const karsilastirma = p.sorgu_tipi === 'karsilastirma' || s.karsilastirmaIstek || s.gecenYilAyni;

    // 2) Bağlamsız karşılaştırma: "geçen aya göre nasılım" -> bu ay vs geçen ay
    if (karsilastirma && !son) {
      const m = { ...p, sorgu_tipi: 'karsilastirma', niyet: 'sorgu' };
      if (donemVar(p) && !p.karsilastirma) {
        if (s.gecenYilAyni) {
          const ana = donemCoz(p, bugun);
          if (ana) m.karsilastirma = ozelDonem(gecenYilAyni(ana));
        } else {
          m.karsilastirma = donemKopyala(p);
          Object.assign(m, { donem: 'bu_ay', n: null, baslangic: null, bitis: null });
        }
      } else if (!donemVar(p)) {
        Object.assign(m, { donem: 'bu_ay', n: null, baslangic: null, bitis: null });
        const ana = donemCoz(m, bugun);
        m.karsilastirma = ozelDonem(s.gecenYilAyni ? gecenYilAyni(ana) : oncekiDonem(ana));
      }
      return { niyet: m, olcut: p.olcut || 'harcama_toplam', kaynak: 'dogrudan' };
    }

    if (!son || !(atif || karsilastirma)) return { niyet: p, olcut: p.olcut || null, kaynak: 'dogrudan' };

    // 3) Bağlamla tamamlama
    const m = {
      ...p,
      niyet: 'sorgu',
      sorgu_tipi: p.sorgu_tipi || son.sorgu_tipi,
      alan: p.alan ?? son.alan,
      kategori: p.kategori ?? son.kategori,
      odeme_durumu: p.odeme_durumu ?? son.odeme_durumu,
      onceki_soruya_atif: true,
      eksik_bilgi: (p.eksik_bilgi || []).filter((e) => e !== 'donem'),
    };
    const sonAralik = son._aralik;
    if (s.oncekiAy && sonAralik) Object.assign(m, ozelDonem(oncekiDonem(sonAralik)));
    else if (donemVar(p)) Object.assign(m, donemKopyala(p));
    else Object.assign(m, donemKopyala(son));

    let olcut = p.olcut || son.olcut || (son.sorgu_tipi !== 'karsilastirma' ? son.sorgu_tipi : null);
    if (karsilastirma) {
      m.sorgu_tipi = 'karsilastirma';
      if (p.karsilastirma) {
        m.karsilastirma = p.karsilastirma; // cümlede iki dönem var
      } else if (s.gecenYilAyni && sonAralik) {
        Object.assign(m, donemKopyala(son));
        m.karsilastirma = ozelDonem(gecenYilAyni(sonAralik));
      } else if (donemVar(p) && sonAralik) {
        // "geçen ayla karşılaştır": ana dönem önceki sorgunun dönemi, ikinci dönem cümledeki
        m.karsilastirma = donemKopyala(p);
        Object.assign(m, donemKopyala(son));
      } else if (sonAralik) {
        Object.assign(m, donemKopyala(son));
        m.karsilastirma = ozelDonem(oncekiDonem(sonAralik));
      }
      if (!olcut || !['harcama_toplam', 'gelir_toplam'].includes(olcut)) olcut = 'harcama_toplam';
    } else {
      m.karsilastirma = null;
    }
    return { niyet: m, olcut, kaynak: 'baglam' };
  }
}
