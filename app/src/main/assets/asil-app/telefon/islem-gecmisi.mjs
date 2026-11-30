// İşlem geçmişi ve geri alma. Mesaj içerikleri saklanmaz; yalnızca işlem türü, kısa özet ve geri alma bilgisi.
// Depo: { oku():string|null, yaz(s) } — uygulamada localStorage (uygulamaya özel WebView deposu), testte bellek.

const AZAMI = 200;

export function bellekDeposu() {
  let v = null;
  return { oku: () => v, yaz: (s) => { v = s; } };
}

export function yerelDepo(anahtar) {
  return {
    oku: () => { try { return globalThis.localStorage?.getItem(anahtar) ?? null; } catch { return null; } },
    yaz: (s) => { try { globalThis.localStorage?.setItem(anahtar, s); } catch { /* yok */ } },
  };
}

/**
 * @param {{depo?:object, saat?:()=>number, geriAlicilar?:Object<string,(veri)=>Promise<any>>}} o
 *   geriAlicilar: { hatirlaticiIptal: (veri)=>..., takvimSil: ..., finansGeriAl: ... }
 */
export function islemGecmisiOlustur(o = {}) {
  const depo = o.depo || bellekDeposu();
  const saat = o.saat || (() => Date.now());
  const geriAlicilar = o.geriAlicilar || {};
  const oku = () => { try { return JSON.parse(depo.oku() || '[]'); } catch { return []; } };
  const yaz = (l) => depo.yaz(JSON.stringify(l.slice(-AZAMI)));

  return {
    /** @param {{tur:string, ozet:string, geriAl?:{eylem:string, veri:object}}} k */
    ekle(k) {
      const l = oku();
      const kayit = { id: `${saat().toString(36)}${Math.random().toString(36).slice(2, 6)}`, zaman: saat(), tur: k.tur, ozet: k.ozet, geriAl: k.geriAl || null, geriAlindi: false };
      l.push(kayit); yaz(l);
      return kayit;
    },
    liste() { return oku().reverse(); },
    temizle() { yaz([]); },
    /** Son geri alınabilir işlemi (veya verilen id'yi) geri alır */
    async geriAl(id) {
      const l = oku();
      const k = id ? l.find((x) => x.id === id) : [...l].reverse().find((x) => x.geriAl && !x.geriAlindi);
      if (!k) return { ok: false, sebep: 'geri_alinacak_yok' };
      if (!k.geriAl || k.geriAlindi) return { ok: false, sebep: 'geri_alinamaz', kayit: k };
      const fn = geriAlicilar[k.geriAl.eylem];
      if (!fn) return { ok: false, sebep: 'desteklenmiyor', kayit: k };
      try {
        const r = await fn(k.geriAl.veri);
        if (r === false || r?.ok === false) return { ok: false, sebep: 'basarisiz', kayit: k };
      } catch (e) {
        return { ok: false, sebep: 'basarisiz', kayit: k, hata: String(e?.message || e) };
      }
      k.geriAlindi = true; yaz(l);
      return { ok: true, kayit: k };
    },
  };
}

/** Kayıtlı yerler (ev, iş): yalnızca telefonda saklanır */
export function kayitliYerlerOlustur(depo = bellekDeposu()) {
  const oku = () => { try { return JSON.parse(depo.oku() || '{}'); } catch { return {}; } };
  return {
    al: (k) => oku()[k] || null,
    kaydet: (k, adres) => { const v = oku(); v[k] = adres; depo.yaz(JSON.stringify(v)); },
    sil: (k) => { const v = oku(); delete v[k]; depo.yaz(JSON.stringify(v)); },
    hepsi: () => oku(),
  };
}
