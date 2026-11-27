// Supertonic 3 varlık yükleyici (tarayıcı / worker).
// - İndirme ilerlemesi, 3 deneme + geri çekilme
// - Cache Storage ile kalıcı saklama (ikinci açılış çevrimdışı)
// - WebGPU -> WASM yürütme sağlayıcısı yedeği
// - Anlaşılır hata kodları: ag, depolama, cors, model_bozuk, tarayici

import { SupertonicCekirdek, sesStiliOku, SUPERTONIC_ERKEK_SESLER } from './supertonic-cekirdek.mjs';

export const VARSAYILAN_MODEL_URL = 'https://huggingface.co/Supertone/supertonic-3/resolve/main';
export const VARSAYILAN_ORT_URL = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.0/dist/ort.webgpu.min.mjs';
export const ORT_WASM_YOLU = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.0/dist/';
const ONBELLEK_ADI = 'asil-supertonic-3-v1';

export const VARSAYILAN_DOSYALAR = Object.freeze({
  cfg: 'onnx/tts.json',
  indexer: 'onnx/unicode_indexer.json',
  dp: 'onnx/duration_predictor.onnx',
  enc: 'onnx/text_encoder.onnx',
  vec: 'onnx/vector_estimator.onnx',
  voc: 'onnx/vocoder.onnx',
  stil: (ses) => `voice_styles/${ses}.json`,
});

export class SesMotoruHatasi extends Error {
  constructor(kod, mesaj, neden) { super(mesaj); this.kod = kod; this.neden = neden; }
}

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

async function onbellekAc() {
  try { return typeof caches !== 'undefined' ? await caches.open(ONBELLEK_ADI) : null; } catch { return null; }
}

/** İlerlemeli + önbellekli indirme. */
export async function indir(url, { ilerleme, fetchImpl = fetch, deneme = 3, onbellek } = {}) {
  const cache = onbellek === undefined ? await onbellekAc() : onbellek;
  if (cache) {
    const hit = await cache.match(url).catch(() => null);
    if (hit) { const b = await hit.arrayBuffer(); ilerleme?.({ url, yuklenen: b.byteLength, toplam: b.byteLength, onbellekten: true }); return b; }
  }
  let sonHata;
  for (let i = 0; i < deneme; i++) {
    try {
      const r = await fetchImpl(url, { mode: 'cors' });
      if (!r.ok) throw new SesMotoruHatasi(r.status === 404 ? 'model_bulunamadi' : 'ag', `HTTP ${r.status}: ${url}`);
      const toplam = Number(r.headers?.get?.('content-length')) || 0;
      let buf;
      if (r.body?.getReader) {
        const okuyucu = r.body.getReader(); const parcalar = []; let yuklenen = 0;
        for (;;) {
          const { done, value } = await okuyucu.read();
          if (done) break;
          parcalar.push(value); yuklenen += value.byteLength;
          ilerleme?.({ url, yuklenen, toplam });
        }
        const birlesik = new Uint8Array(yuklenen); let o = 0;
        for (const p of parcalar) { birlesik.set(p, o); o += p.byteLength; }
        buf = birlesik.buffer;
      } else {
        buf = await r.arrayBuffer(); ilerleme?.({ url, yuklenen: buf.byteLength, toplam: buf.byteLength });
      }
      if (cache) {
        try { await cache.put(url, new Response(buf.slice(0))); } catch (e) {
          if (e?.name === 'QuotaExceededError') throw new SesMotoruHatasi('depolama', 'Cihazda model için yeterli depolama alanı yok.', e);
        }
      }
      return buf;
    } catch (e) {
      sonHata = e;
      if (e instanceof SesMotoruHatasi && ['model_bulunamadi', 'depolama'].includes(e.kod)) throw e;
      if (i < deneme - 1) await bekle(800 * 2 ** i);
    }
  }
  if (sonHata instanceof TypeError) throw new SesMotoruHatasi('ag', 'Model indirilemedi (bağlantı veya CORS).', sonHata);
  throw sonHata instanceof SesMotoruHatasi ? sonHata : new SesMotoruHatasi('ag', 'Model indirilemedi.', sonHata);
}

/** Kalıcı depolama izni iste (iOS/Android'de tarayıcının modeli silme olasılığını azaltır). */
export async function kaliciDepolamaIste() {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}

/**
 * Modeli yükler ve çekirdek döndürür.
 * @param {object} o
 * @param {string} [o.modelUrl]  kendi CDN'iniz (R2 vb.) ya da Hugging Face
 * @param {string} [o.ortUrl]
 * @param {object} [o.ort]       hazır onnxruntime modülü (test / paketleyici)
 * @param {string[]} [o.sesler]  yüklenecek ses stilleri (varsayılan: M1..M5)
 * @param {'auto'|'webgpu'|'wasm'} [o.saglayici]
 * @param {object} [o.dosyalar]  dosya yolları (int8 varyantı için değiştirilebilir)
 * @param {(p:object)=>void} [o.ilerleme]
 */
export async function supertonicYukle(o = {}) {
  const tabanUrl = (o.modelUrl || VARSAYILAN_MODEL_URL).replace(/\/$/, '');
  const dosyalar = { ...VARSAYILAN_DOSYALAR, ...(o.dosyalar || {}) };
  const sesler = o.sesler || [...SUPERTONIC_ERKEK_SESLER];

  let ort = o.ort;
  if (!ort) {
    try { ort = await import(/* @vite-ignore */ o.ortUrl || VARSAYILAN_ORT_URL); } catch (e) {
      throw new SesMotoruHatasi('tarayici', 'Ses motoru kütüphanesi yüklenemedi.', e);
    }
    ort = ort.default?.InferenceSession ? ort.default : ort;
    if (ort.env?.wasm) {
      ort.env.wasm.wasmPaths = o.wasmYolu || ORT_WASM_YOLU;
      ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
    }
  }

  // Toplam ilerleme: dosya bazında birleştir
  const durum = new Map();
  const ilerle = (p) => {
    durum.set(p.url, p);
    let y = 0; let t = 0; for (const v of durum.values()) { y += v.yuklenen || 0; t += v.toplam || 0; }
    o.ilerleme?.({ asama: 'indirme', yuklenen: y, toplam: t, oran: t ? y / t : null, dosya: p.url.split('/').pop(), onbellekten: !!p.onbellekten });
  };
  const url = (yol) => `${tabanUrl}/${yol}`;
  const jsonAl = async (yol) => {
    const b = await indir(url(yol), { ilerleme: ilerle, fetchImpl: o.fetchImpl });
    try { return JSON.parse(new TextDecoder().decode(b)); } catch (e) { throw new SesMotoruHatasi('model_bozuk', `${yol} okunamadı`, e); }
  };

  const [cfg, indexer, ...stilJson] = await Promise.all([jsonAl(dosyalar.cfg), jsonAl(dosyalar.indexer), ...sesler.map((s) => jsonAl(dosyalar.stil(s)))]);
  // Büyük ONNX dosyalarını sırayla indir: düşük RAM'li telefonlarda tepe bellek kullanımını sınırlar
  const modeller = {};
  for (const k of ['dp', 'enc', 'vec', 'voc']) modeller[k] = await indir(url(dosyalar[k]), { ilerleme: ilerle, fetchImpl: o.fetchImpl });

  o.ilerleme?.({ asama: 'baslatma' });
  const webgpuVar = typeof navigator !== 'undefined' && !!navigator.gpu;
  const denenecek = o.saglayici === 'wasm' ? ['wasm'] : o.saglayici === 'webgpu' ? ['webgpu'] : (webgpuVar ? ['webgpu', 'wasm'] : ['wasm']);
  let oturumlar = null; let saglayici = null; let sonHata = null;
  for (const ep of denenecek) {
    try {
      oturumlar = {};
      for (const k of ['dp', 'enc', 'vec', 'voc']) {
        oturumlar[k] = await ort.InferenceSession.create(new Uint8Array(modeller[k]), { executionProviders: [ep], graphOptimizationLevel: 'all' });
      }
      saglayici = ep; break;
    } catch (e) { sonHata = e; oturumlar = null; }
  }
  for (const k of Object.keys(modeller)) modeller[k] = null; // belleği bırak
  if (!oturumlar) throw new SesMotoruHatasi('model_bozuk', 'Model bu cihazda başlatılamadı.', sonHata);

  const cekirdek = new SupertonicCekirdek({ ort, oturumlar, cfg, indexer });
  const stiller = Object.fromEntries(sesler.map((s, i) => [s, sesStiliOku(ort, stilJson[i])]));
  return { cekirdek, stiller, saglayici, ornekHizi: cekirdek.ornekHizi };
}
