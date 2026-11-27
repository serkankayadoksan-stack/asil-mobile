// TARAYICI TARAFI — /api/intent uç noktasını çağıran ince istemci.
// niyetMotoruOlustur({ model: modelIstemcisi() }) şeklinde verilir.

export function modelIstemcisi({ endpoint = '/api/intent', zamanAsimiMs = 9000, fetchImpl, basliklar, credentials = 'same-origin' } = {}) {
  return async function model({ metin, bugun, baglam, kategoriler }) {
    const f = fetchImpl || fetch;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), zamanAsimiMs);
    try {
      const r = await f(endpoint, {
        method: 'POST',
        // basliklar: mevcut oturum token'ınız, ör. () => ({ Authorization: `Bearer ${token}` })
        headers: { 'Content-Type': 'application/json', ...(basliklar ? await basliklar() : {}) },
        credentials, // çerez tabanlı oturumlar için
        body: JSON.stringify({ metin, bugun, baglam, kategoriler }),
        signal: ctrl.signal,
      });
      const veri = await r.json().catch(() => null);
      if (r.status === 422) return null; // sunucu doğrulaması reddetti -> motor netleştirme sorar
      if (r.status === 429) throw new Error(veri?.hata === 'kota_gunluk' ? 'kota_gunluk' : 'kota_dakika');
      if (!r.ok || !veri?.ok) throw new Error(veri?.hata || `http_${r.status}`);
      return veri.niyet;
    } finally { clearTimeout(t); }
  };
}
