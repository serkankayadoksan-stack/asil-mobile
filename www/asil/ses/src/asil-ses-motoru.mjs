// AŞİL v17 — Bağımsız ses motoru
// Sentez: değiştirilebilir adaptör (Piper / Supertonic), çalma: Web Audio API.
// Olaylar: yukleniyor, hazir, basladi, parca, kelime, agiz, bitti, durduruldu, hata
//
// Telefonun speechSynthesis sesine bağımlı değildir; yalnızca `yedekSpeechSynthesis:true`
// verilirse ve model hiç yüklenemezse son çare olarak kullanılır.

import { Yayici } from './emitter.mjs';
import { sesIcinNormallestir, parcala } from './tr-normalize.mjs';
import { genlikZarfi, kelimeZamanlari, agizSekli } from './lipsync.mjs';
import { wavKodla, sessizlikEkle } from './wav.mjs';

const durumlar = Object.freeze({ BOS: 'bos', YUKLENIYOR: 'yukleniyor', HAZIR: 'hazir', KONUSUYOR: 'konusuyor', HATA: 'hata' });
export const DURUM = durumlar;

export class AsilSesMotoru extends Yayici {
  /**
   * @param {object} o
   * @param {{hazirla:(ilerleme:Function)=>Promise<void>, sentezle:(metin:string)=>Promise<{ornekler:Float32Array, ornekHizi:number}>, ad?:string}} o.adaptor
   * @param {AudioContext} [o.audioContext]   test veya mevcut bağlam için
   * @param {number} [o.fps=60]
   * @param {number} [o.parcaArasiMs=90]      cümleler arası doğal duraklama
   * @param {number} [o.ses=1]                0..1 ses seviyesi
   * @param {number} [o.onbellekBoyutu=40]    tekrar eden cümleler için bellek içi önbellek
   * @param {boolean} [o.yedekSpeechSynthesis=false]
   * @param {(cb:Function)=>any} [o.raf]      requestAnimationFrame yerine (test)
   */
  constructor(o) {
    super();
    if (!o?.adaptor) throw new Error('adaptor zorunlu');
    this.adaptor = o.adaptor;
    this.fps = o.fps ?? 60;
    this.parcaArasiMs = o.parcaArasiMs ?? 90;
    this.sesSeviyesi = o.ses ?? 1;
    this.onbellekBoyutu = o.onbellekBoyutu ?? 40;
    this.yedek = !!o.yedekSpeechSynthesis;
    this._ctx = o.audioContext || null;
    this._raf = o.raf || ((cb) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(cb) : setTimeout(cb, 16)));
    this._onbellek = new Map();
    this._nesil = 0;
    this._kaynak = null;
    this.durum = DURUM.BOS;
    this._hazirSozu = null;
  }

  get konusuyor() { return this.durum === DURUM.KONUSUYOR; }

  /** Modeli indirip ısıtır. Uygulama açılışında arka planda çağırın. */
  hazirla() {
    if (this._hazirSozu) return this._hazirSozu;
    this.durum = DURUM.YUKLENIYOR;
    this._hazirSozu = (async () => {
      try {
        await this.adaptor.hazirla((ilerleme) => this.emit('yukleniyor', ilerleme));
        // Isınma: ilk gerçek cümlede gecikme olmasın
        await this._sentez('Merhaba.');
        this.durum = DURUM.HAZIR;
        this.emit('hazir', { adaptor: this.adaptor.ad || 'bilinmiyor' });
      } catch (hata) {
        this.durum = DURUM.HATA;
        this._hazirSozu = null;
        this.emit('hata', { asama: 'hazirla', hata });
        throw hata;
      }
    })();
    return this._hazirSozu;
  }

  /** iOS/Android: ilk kullanıcı dokunuşunda çağırın (ses kilidini açar). */
  async kilitAc() {
    const ctx = this._baglam();
    if (ctx.state === 'suspended') await ctx.resume();
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
  }

  setSes(v) { this.sesSeviyesi = Math.max(0, Math.min(1, v)); if (this._gain) this._gain.gain.value = this.sesSeviyesi; }

  /**
   * Konuşur. Önceki konuşmayı keser (söz kesme / barge-in uyumlu).
   * @returns {Promise<{tamamlandi:boolean}>}
   */
  async konus(metin, meta = {}) {
    this.durdur({ sessiz: true });
    const nesil = ++this._nesil;
    const normal = sesIcinNormallestir(metin);
    const parcalar = parcala(normal);
    if (!parcalar.length) return { tamamlandi: true };

    try { await this.hazirla(); } catch (hata) {
      if (this.yedek) return this._yedekKonus(normal, nesil, meta);
      return { tamamlandi: false };
    }
    if (nesil !== this._nesil) return { tamamlandi: false };

    const ctx = this._baglam();
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch { /* kullanıcı dokunuşu gerekebilir */ } }

    this.durum = DURUM.KONUSUYOR;
    let kelimeOfseti = 0;
    let sonraki = this._sentez(parcalar[0]);
    for (let i = 0; i < parcalar.length; i++) {
      let ses;
      try { ses = await sonraki; } catch (hata) {
        this.emit('hata', { asama: 'sentez', hata, parca: i });
        if (nesil === this._nesil) this.durum = DURUM.HAZIR;
        return { tamamlandi: false };
      }
      if (nesil !== this._nesil) return { tamamlandi: false };
      // Bir sonraki parçayı, bu parça çalarken üret (akıcılık)
      if (i + 1 < parcalar.length) { sonraki = this._sentez(parcalar[i + 1]); sonraki.catch(() => {}); }

      const kelimeler = parcalar[i].split(/\s+/).filter(Boolean);
      const ornekler = i + 1 < parcalar.length ? sessizlikEkle(ses.ornekler, ses.ornekHizi, this.parcaArasiMs) : ses.ornekler;
      const zarf = genlikZarfi(ornekler, ses.ornekHizi, this.fps);
      const zamanlar = kelimeZamanlari(kelimeler, zarf, this.fps);
      if (i === 0) this.emit('basladi', { metin, normal, parcaSayisi: parcalar.length, ...meta });
      this.emit('parca', { index: i, metin: parcalar[i], sure: ornekler.length / ses.ornekHizi, kelimeler: zamanlar.map((z) => ({ ...z, index: z.index + kelimeOfseti })), zarf, fps: this.fps });

      const bitti = await this._cal(ornekler, ses.ornekHizi, zarf, zamanlar, kelimeOfseti, nesil);
      if (!bitti || nesil !== this._nesil) return { tamamlandi: false };
      kelimeOfseti += kelimeler.length;
    }
    if (nesil === this._nesil) {
      this.durum = DURUM.HAZIR;
      this.emit('agiz', { genlik: 0, sekil: 'kapali', aciklik: 0, zaman: 0 });
      this.emit('bitti', { metin, ...meta });
    }
    return { tamamlandi: true };
  }

  /** Hemen susar. Söz kesmede mikrofon konuşma algıladığında çağırın. */
  durdur({ sessiz = false } = {}) {
    const konusuyordu = this.durum === DURUM.KONUSUYOR || !!this._kaynak;
    this._nesil++;
    if (this._kaynak) {
      try { this._kaynak.onended = null; this._kaynak.stop(); } catch { /* zaten durmuş */ }
      this._kaynak = null;
    }
    if (this._calCoz) { const c = this._calCoz; this._calCoz = null; c(false); } // bekleyen çalmayı serbest bırak
    if (this._yedekAktif && typeof speechSynthesis !== 'undefined') { speechSynthesis.cancel(); this._yedekAktif = false; }
    if (this.durum === DURUM.KONUSUYOR) this.durum = DURUM.HAZIR;
    if (konusuyordu) {
      this.emit('agiz', { genlik: 0, sekil: 'kapali', aciklik: 0, zaman: 0 });
      this.emit('durduruldu', { yeniKonusmaIcin: sessiz });
    }
  }

  /** Örnek kayıt: metnin tamamını tek WAV dosyası olarak üretir (indirmek için). */
  async kayitUret(metin) {
    await this.hazirla();
    const parcalar = parcala(sesIcinNormallestir(metin));
    const sesler = [];
    for (const p of parcalar) sesler.push(await this._sentez(p));
    const hiz = sesler[0]?.ornekHizi || 22050;
    const birlesik = sesler.reduce((acc, s, i) => {
      const parca = i + 1 < sesler.length ? sessizlikEkle(s.ornekler, hiz, this.parcaArasiMs) : s.ornekler;
      const out = new Float32Array(acc.length + parca.length); out.set(acc); out.set(parca, acc.length); return out;
    }, new Float32Array(0));
    return wavKodla(birlesik, hiz);
  }

  // ---------------- iç işler ----------------

  _baglam() {
    if (!this._ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) throw new Error('Bu tarayıcı Web Audio desteklemiyor');
      this._ctx = new AC();
    }
    if (!this._gain) {
      this._gain = this._ctx.createGain();
      this._gain.gain.value = this.sesSeviyesi;
      this.analyser = this._ctx.createAnalyser?.() || null;
      if (this.analyser) { this.analyser.fftSize = 1024; this._gain.connect(this.analyser); this.analyser.connect(this._ctx.destination); } else this._gain.connect(this._ctx.destination);
    }
    return this._ctx;
  }

  async _sentez(metin) {
    const anahtar = `${this.adaptor.ad || ''}|${metin}`; // ses değişince önbellek karışmasın
    if (this._onbellek.has(anahtar)) {
      const v = this._onbellek.get(anahtar); this._onbellek.delete(anahtar); this._onbellek.set(anahtar, v); return v;
    }
    const sonuc = await this.adaptor.sentezle(metin);
    if (!(sonuc?.ornekler instanceof Float32Array) || !sonuc.ornekler.length || !Number.isFinite(sonuc.ornekHizi) || sonuc.ornekHizi < 8000 || sonuc.ornekHizi > 192000 || !sonuc.ornekler.every(Number.isFinite)) throw new Error('Adaptör geçersiz ses döndürdü');
    this._onbellek.set(anahtar, sonuc);
    while (this._onbellek.size > this.onbellekBoyutu) this._onbellek.delete(this._onbellek.keys().next().value);
    return sonuc;
  }

  _cal(ornekler, ornekHizi, zarf, zamanlar, kelimeOfseti, nesil) {
    const ctx = this._baglam();
    return new Promise((coz) => {
      const buf = ctx.createBuffer(1, ornekler.length, ornekHizi);
      if (buf.copyToChannel) buf.copyToChannel(ornekler, 0); else buf.getChannelData(0).set(ornekler);
      const kaynak = ctx.createBufferSource();
      kaynak.buffer = buf;
      kaynak.connect(this._gain);
      this._kaynak = kaynak;
      const baslangic = ctx.currentTime + 0.02;
      const sure = ornekler.length / ornekHizi;
      let sonKelime = -1; let bitti = false;

      this._calCoz = (v) => { bitti = true; coz(v); };
      kaynak.onended = () => {
        bitti = true;
        if (this._kaynak === kaynak) this._kaynak = null;
        this._calCoz = null;
        coz(nesil === this._nesil);
      };
      kaynak.start(baslangic);

      const kare = () => {
        if (bitti || nesil !== this._nesil) return;
        const t = ctx.currentTime - baslangic;
        if (t >= 0 && t <= sure) {
          const k = Math.min(zarf.length - 1, Math.floor(t * this.fps));
          const genlik = zarf[k] || 0;
          let wi = sonKelime;
          while (wi + 1 < zamanlar.length && t >= zamanlar[wi + 1].bas) wi++;
          if (wi !== sonKelime && wi >= 0) {
            sonKelime = wi;
            const z = zamanlar[wi];
            this.emit('kelime', { kelime: z.kelime, index: z.index + kelimeOfseti, bas: z.bas, son: z.son, zaman: t });
          }
          const z = zamanlar[Math.max(0, wi)];
          const ilerleme = z ? (t - z.bas) / Math.max(0.01, z.son - z.bas) : 0;
          this.emit('agiz', { genlik, zaman: t, ...agizSekli(z?.kelime, ilerleme, genlik) });
        }
        this._raf(kare);
      };
      this._raf(kare);
    });
  }

  /**
   * Yedek: telefonun kendi Türkçe sesi. YALNIZCA adı açıkça erkek olan bir ses bulunursa kullanılır.
   * Kadın sesi perdesi düşürülerek erkek sesi gibi SUNULMAZ; erkek ses yoksa konuşulmaz ve hata yayılır.
   * Kullanıldığında olaylarda yedek:true, gercekErkekSesi:false (model sesi değil) bilgisi taşınır.
   */
  _yedekKonus(normal, nesil, meta) {
    if (typeof speechSynthesis === 'undefined') {
      this.emit('hata', { asama: 'yedek', hata: Object.assign(new Error('Tarayıcıda yedek ses yok'), { kod: 'yedek_yok' }) });
      return Promise.resolve({ tamamlandi: false });
    }
    const erkek = speechSynthesis.getVoices().find((v) => /^tr/i.test(v.lang) && /(ahmet|tolga|cem|male|erkek)/i.test(v.name));
    if (!erkek) {
      this.emit('hata', { asama: 'yedek', hata: Object.assign(new Error('Cihazda Türkçe erkek sesi yok; Aşil sesi yüklenemediği için konuşmadı.'), { kod: 'erkek_ses_yok' }) });
      return Promise.resolve({ tamamlandi: false });
    }
    this.emit('uyari', { kod: 'yedek_ses', mesaj: `Aşil'in kendi sesi yerine cihaz sesi kullanılıyor: ${erkek.name}`, ses: erkek.name, gercekErkekSesi: false });
    return new Promise((coz) => {
      const u = new SpeechSynthesisUtterance(normal);
      u.lang = 'tr-TR';
      u.voice = erkek;
      const yedekBilgi = { yedek: true, yedekSes: erkek.name, modelSesi: false };
      let i = 0;
      u.onstart = () => { this.durum = DURUM.KONUSUYOR; this._yedekAktif = true; this.emit('basladi', { metin: normal, normal, parcaSayisi: 1, ...yedekBilgi, ...meta }); };
      u.onboundary = (e) => {
        if (e.name && e.name !== 'word') return;
        const kelime = normal.slice(e.charIndex).split(/\s/)[0];
        this.emit('kelime', { kelime, index: i++, zaman: e.elapsedTime });
        this.emit('agiz', { genlik: 0.7, zaman: e.elapsedTime, ...agizSekli(kelime, 0.3, 0.7) });
      };
      u.onend = () => { this._yedekAktif = false; if (nesil === this._nesil) { this.durum = DURUM.HAZIR; this.emit('bitti', { metin: normal, ...yedekBilgi, ...meta }); } coz({ tamamlandi: nesil === this._nesil }); };
      u.onerror = (e) => { this._yedekAktif = false; this.emit('hata', { asama: 'yedek', hata: Object.assign(new Error(e?.error || 'yedek ses hatası'), { kod: 'yedek_hata' }) }); coz({ tamamlandi: false }); };
      speechSynthesis.speak(u);
    });
  }

  /** Motoru tamamen kapatır: konuşmayı keser, worker'ı sonlandırır, AudioContext'i kapatır. */
  async kapat() {
    this.durdur();
    this._nesil++;
    try { this.adaptor.kapat?.(); } catch { /* yoksay */ }
    this._onbellek.clear();
    this._hazirSozu = null;
    this.durum = DURUM.BOS;
    const ctx = this._ctx; this._ctx = null; this._gain = null; this.analyser = null;
    if (ctx?.close && ctx.state !== 'closed') { try { await ctx.close(); } catch { /* yoksay */ } }
    this.emit('kapandi', {});
  }
}
