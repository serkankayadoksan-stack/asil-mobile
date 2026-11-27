// Supertonic 3 çıkarım çekirdeği — çalışma ortamından bağımsız.
// onnxruntime-web (tarayıcı/worker) veya onnxruntime-node ile aynı kod çalışır: `ort` dışarıdan verilir.
//
// Hat (resmi web/helper.js TextToSpeech._infer ile aynı):
//   1) duration_predictor(text_ids, style_dp, text_mask) -> duration (sn) / hız
//   2) text_encoder(text_ids, style_ttl, text_mask) -> text_emb
//   3) gürültülü latent ~ N(0,1) * latent_mask ; vector_estimator ile total_step kez akış eşleme
//   4) vocoder(latent) -> wav_tts ; süreye göre kırp

import { onIsle, kimliklereCevir, uzunluktanMaske, uzunMetniBol } from './metin-isleyici.mjs';

export const SUPERTONIC_ERKEK_SESLER = Object.freeze(['M1', 'M2', 'M3', 'M4', 'M5']);
export const SUPERTONIC_KADIN_SESLER = Object.freeze(['F1', 'F2', 'F3', 'F4', 'F5']);

/** Ses stili JSON'unu ({style_ttl:{dims,data}, style_dp:{dims,data}}) tensöre çevirir. */
export function sesStiliOku(ort, json) {
  const tensor = (alan) => {
    const o = json?.[alan];
    if (!o?.dims || !o?.data) throw new Error(`Ses stili bozuk: ${alan} eksik`);
    const duz = Float32Array.from(o.data.flat(Infinity));
    const dims = [1, o.dims[1], o.dims[2]];
    if (duz.length !== dims[1] * dims[2]) throw new Error(`Ses stili boyutu uyuşmuyor: ${alan}`);
    return new ort.Tensor('float32', duz, dims);
  };
  return { ttl: tensor('style_ttl'), dp: tensor('style_dp') };
}

function gauss(rastgele) {
  // Box–Muller
  let u = 0; let v = 0;
  while (u === 0) u = rastgele();
  while (v === 0) v = rastgele();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const cikti = (sonuc, ad) => sonuc[ad] || sonuc[Object.keys(sonuc)[0]];

export class SupertonicCekirdek {
  /**
   * @param {object} o
   * @param {object} o.ort          onnxruntime modülü (Tensor sınıfı gerekir)
   * @param {{dp, enc, vec, voc}} o.oturumlar  InferenceSession nesneleri
   * @param {object} o.cfg          tts.json
   * @param {number[]} o.indexer    unicode_indexer.json
   * @param {()=>number} [o.rastgele]
   */
  constructor({ ort, oturumlar, cfg, indexer, rastgele = Math.random }) {
    for (const k of ['dp', 'enc', 'vec', 'voc']) if (!oturumlar?.[k]) throw new Error(`ONNX oturumu eksik: ${k}`);
    if (!cfg?.ae?.sample_rate || !cfg?.ae?.base_chunk_size || !cfg?.ttl?.chunk_compress_factor || !cfg?.ttl?.latent_dim) {
      throw new Error('tts.json beklenen alanları içermiyor (ae.sample_rate, ae.base_chunk_size, ttl.chunk_compress_factor, ttl.latent_dim)');
    }
    if (!Array.isArray(indexer) || indexer.length < 128) throw new Error('unicode_indexer.json geçersiz');
    this.ort = ort; this.s = oturumlar; this.cfg = cfg; this.indexer = indexer; this.rastgele = rastgele;
    this.ornekHizi = cfg.ae.sample_rate;
  }

  /**
   * Tek parça sentez.
   * @param {string} metin
   * @param {{ttl, dp}} stil  sesStiliOku çıktısı
   * @param {{adim?:number, hiz?:number, dil?:string, ilerleme?:(i:number,n:number)=>void, iptal?:()=>boolean}} [opt]
   * @returns {Promise<{ornekler: Float32Array, ornekHizi: number, sure: number}>}
   */
  async parcaSentezle(metin, stil, { adim = 5, hiz = 1.05, dil = 'tr', ilerleme, iptal } = {}) {
    const { Tensor } = this.ort;
    const hazir = onIsle(metin, dil);
    if (!hazir) return { ornekler: new Float32Array(0), ornekHizi: this.ornekHizi, sure: 0 };
    const { ids, uzunluklar, maxUzunluk, bilinmeyen } = kimliklereCevir([hazir], this.indexer);
    if (bilinmeyen.length) this.sonBilinmeyen = bilinmeyen;

    const textIds = new Tensor('int64', ids, [1, maxUzunluk]);
    const textMask = new Tensor('float32', uzunluktanMaske(uzunluklar, maxUzunluk), [1, 1, maxUzunluk]);

    // 1) süre
    const dpOut = await this.s.dp.run({ text_ids: textIds, style_dp: stil.dp, text_mask: textMask });
    const sureHam = Number(cikti(dpOut, 'duration').data[0]);
    if (!Number.isFinite(sureHam) || sureHam <= 0) throw new Error('Süre tahmini geçersiz');
    const sure = sureHam / hiz;

    // 2) metin kodlayıcı
    const encOut = await this.s.enc.run({ text_ids: textIds, style_ttl: stil.ttl, text_mask: textMask });
    const textEmb = cikti(encOut, 'text_emb');

    // 3) gürültülü latent
    const sr = this.ornekHizi;
    const chunk = this.cfg.ae.base_chunk_size * this.cfg.ttl.chunk_compress_factor;
    const wavLen = Math.floor(sure * sr);
    const latentLen = Math.max(1, Math.ceil(wavLen / chunk));
    const latentDim = this.cfg.ttl.latent_dim * this.cfg.ttl.chunk_compress_factor;
    const latentMaskVeri = uzunluktanMaske([latentLen], latentLen);
    const latentMask = new Tensor('float32', latentMaskVeri, [1, 1, latentLen]);
    let xt = new Float32Array(latentDim * latentLen);
    for (let d = 0; d < latentDim; d++) for (let t = 0; t < latentLen; t++) xt[d * latentLen + t] = gauss(this.rastgele) * latentMaskVeri[t];

    const toplam = new Tensor('float32', new Float32Array([adim]), [1]);
    for (let i = 0; i < adim; i++) {
      if (iptal?.()) throw Object.assign(new Error('iptal'), { iptal: true });
      const vecOut = await this.s.vec.run({
        noisy_latent: new Tensor('float32', xt, [1, latentDim, latentLen]),
        text_emb: textEmb, style_ttl: stil.ttl, latent_mask: latentMask, text_mask: textMask,
        current_step: new Tensor('float32', new Float32Array([i]), [1]), total_step: toplam,
      });
      xt = Float32Array.from(cikti(vecOut, 'denoised_latent').data);
      ilerleme?.(i + 1, adim);
    }

    // 4) vocoder + kırpma
    const vocOut = await this.s.voc.run({ latent: new Tensor('float32', xt, [1, latentDim, latentLen]) });
    const wav = cikti(vocOut, 'wav_tts').data;
    const ornekler = Float32Array.from(wav.subarray ? wav.subarray(0, Math.min(wav.length, wavLen)) : wav.slice(0, wavLen));
    return { ornekler, ornekHizi: sr, sure };
  }

  /** Uzun metin: ≤300 karakterlik parçalar + aralarında sessizlik. */
  async sentezle(metin, stil, opt = {}) {
    const parcalar = uzunMetniBol(metin, opt.maxParca || 300);
    const sesler = [];
    for (const p of parcalar) sesler.push((await this.parcaSentezle(p, stil, opt)).ornekler);
    const bosluk = Math.round((opt.sessizlikSn ?? 0.3) * this.ornekHizi);
    const toplamUz = sesler.reduce((a, s) => a + s.length, 0) + bosluk * Math.max(0, sesler.length - 1);
    const out = new Float32Array(toplamUz); let o = 0;
    sesler.forEach((s, i) => { out.set(s, o); o += s.length + (i < sesler.length - 1 ? bosluk : 0); });
    return { ornekler: out, ornekHizi: this.ornekHizi };
  }
}
