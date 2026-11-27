// Dudak senkronu verisi: ses dalgasından genlik zarfı, kelime zamanlaması ve ağız şekli.
// Piper kelime zamanı vermez; zamanlamayı hece ağırlığı + sessizlik boşluklarına hizalayarak tahmin ederiz.

const UNLU = /[aeıioöuüâîû]/g;

/** Kelimedeki hece (ünlü) sayısı, en az 1 */
export function heceSayisi(kelime) {
  return Math.max(1, (String(kelime).toLocaleLowerCase('tr-TR').match(UNLU) || []).length);
}

/**
 * Genlik zarfı: her animasyon karesi için 0..1 arası ağız açıklığı.
 * @param {Float32Array} ornekler
 * @param {number} ornekHizi
 * @param {number} fps
 * @returns {Float32Array}
 */
export function genlikZarfi(ornekler, ornekHizi, fps = 60) {
  const pencere = Math.max(1, Math.round(ornekHizi / fps));
  const kareSayisi = Math.ceil(ornekler.length / pencere);
  const rms = new Float32Array(kareSayisi);
  for (let k = 0; k < kareSayisi; k++) {
    let t = 0; const bas = k * pencere; const son = Math.min(ornekler.length, bas + pencere);
    for (let i = bas; i < son; i++) t += ornekler[i] * ornekler[i];
    rms[k] = Math.sqrt(t / Math.max(1, son - bas));
  }
  // %95 yüzdelik değere göre normalleştir (tek bir patlama tüm animasyonu kısmasın)
  const sirali = Float32Array.from(rms).sort();
  const ust = sirali[Math.floor(sirali.length * 0.95)] || 1e-6;
  const out = new Float32Array(kareSayisi);
  let onceki = 0;
  for (let k = 0; k < kareSayisi; k++) {
    const x = Math.min(1, rms[k] / ust);
    // hızlı açılma, yumuşak kapanma (ağız titremesin)
    onceki = x > onceki ? x : onceki * 0.65 + x * 0.35;
    out[k] = onceki < 0.04 ? 0 : onceki;
  }
  return out;
}

/**
 * Kelime zamanlarını tahmin eder.
 * @param {string[]} kelimeler
 * @param {Float32Array} zarf  genlikZarfi çıktısı
 * @param {number} fps
 * @returns {Array<{kelime:string, index:number, bas:number, son:number}>} saniye cinsinden
 */
export function kelimeZamanlari(kelimeler, zarf, fps = 60) {
  if (!kelimeler.length || !zarf.length) return [];
  const esik = 0.06;
  let ilk = zarf.findIndex((x) => x > esik); if (ilk < 0) ilk = 0;
  let son = zarf.length - 1; while (son > ilk && zarf[son] <= esik) son--;
  const agirlik = kelimeler.map((k) => heceSayisi(k) + (/[,;:]$/.test(k) ? 0.6 : 0) + (/[.!?…]$/.test(k) ? 0.8 : 0));
  const toplam = agirlik.reduce((a, b) => a + b, 0);
  const aralik = son - ilk + 1;

  // 1) orantılı sınırlar
  const sinir = [ilk]; let birikim = 0;
  for (let i = 0; i < kelimeler.length; i++) { birikim += agirlik[i]; sinir.push(ilk + (birikim / toplam) * aralik); }

  // 2) iç sınırları yakındaki en sessiz kareye çek
  const ortKelime = aralik / kelimeler.length;
  const yaricap = Math.max(1, Math.round(ortKelime * 0.3));
  for (let i = 1; i < sinir.length - 1; i++) {
    const merkez = Math.round(sinir[i]);
    const alt = Math.max(Math.ceil(sinir[i - 1]) + 1, merkez - yaricap);
    const ust = Math.min(Math.floor(sinir[i + 1]) - 1, merkez + yaricap);
    let enIyi = merkez; let enDusuk = Infinity;
    for (let k = alt; k <= ust; k++) {
      const d = zarf[k] + Math.abs(k - merkez) * 0.002; // merkeze yakın olanı tercih et
      if (d < enDusuk) { enDusuk = d; enIyi = k; }
    }
    sinir[i] = enIyi;
  }
  return kelimeler.map((kelime, index) => ({
    kelime, index, bas: Math.round(sinir[index]) / fps, son: Math.round(sinir[index + 1]) / fps,
  }));
}

/**
 * Ağız şekli (viseme). Animasyon sisteminizde karşılığı olan 4 temel şekil:
 *  'kapali' | 'genis' (a, e) | 'yuvarlak' (o, ö, u, ü) | 'dar' (ı, i)
 * @param {string} kelime  o an söylenen kelime
 * @param {number} ilerleme  kelime içindeki konum 0..1
 * @param {number} genlik  0..1
 */
export function agizSekli(kelime, ilerleme, genlik) {
  if (!kelime || genlik < 0.05) return { sekil: 'kapali', aciklik: 0 };
  const unluler = String(kelime).toLocaleLowerCase('tr-TR').match(UNLU) || [];
  if (!unluler.length) return { sekil: 'kapali', aciklik: genlik * 0.3 };
  const u = unluler[Math.min(unluler.length - 1, Math.floor(Math.max(0, Math.min(0.999, ilerleme)) * unluler.length))];
  const sekil = /[aeâ]/.test(u) ? 'genis' : /[oöuüû]/.test(u) ? 'yuvarlak' : 'dar';
  const carpan = sekil === 'genis' ? 1 : sekil === 'yuvarlak' ? 0.75 : 0.55;
  return { sekil, aciklik: Math.min(1, genlik * carpan), unlu: u };
}

/** Canlı analiz (isteğe bağlı): AnalyserNode'dan anlık RMS 0..1 */
export function canliGenlik(analyser, tampon) {
  const t = tampon || new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(t);
  let s = 0; for (let i = 0; i < t.length; i++) s += t[i] * t[i];
  return Math.min(1, Math.sqrt(s / t.length) * 4);
}
