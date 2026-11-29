/*!
 * Aşil sohbet ekranı için M1 (Supertonic) erkek sesi — Eon Finans'ın kurduğu ve doğruladığı aynı motor.
 * Kurulum Eon Finans > Aşil Talk'ta yapılır; burada yalnızca doğrulanmış önbellekten yüklenir (indirme yok).
 * Bellek: model büyük olduğu için yalnızca konuşurken yüklenir, close() ile bırakılır.
 */
(function (root) {
  'use strict';
  var CACHE = 'asil-finance-m1-1722-a45812d8';
  var MODEL = 'https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46';
  var PATHS = ['src/asil-ses-motoru.mjs', 'src/emitter.mjs', 'src/tr-normalize.mjs', 'src/lipsync.mjs', 'src/wav.mjs', 'src/adapters/supertonic-adapter.mjs',
    'src/supertonic/metin-isleyici.mjs', 'src/supertonic/supertonic-cekirdek.mjs', 'src/supertonic/supertonic-worker.mjs', 'src/supertonic/yukleyici.mjs'];

  var modules = null, motor = null, broken = false, checking = null;

  async function controlled() {
    if (!('serviceWorker' in navigator) || !root.caches) return false;
    if (navigator.serviceWorker.controller) return true;
    try {
      await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      if (navigator.serviceWorker.controller) return true;
      return await new Promise(function (res) {
        var t = setTimeout(function () { res(!!navigator.serviceWorker.controller); }, 5000);
        navigator.serviceWorker.addEventListener('controllerchange', function () { clearTimeout(t); res(true); }, { once: true });
      });
    } catch (e) { return false; }
  }

  /** M1 kurulu ve doğrulanmış mı? (modüller + model önbellekte) */
  function available() {
    if (broken) return Promise.resolve(false);
    if (modules) return Promise.resolve(true);
    if (checking) return checking;
    checking = (async function () {
      try {
        if (!root.ASILM1Cache || !root.caches || !(await caches.keys()).includes(CACHE)) return false;
        var mgr = root.ASILM1Cache.create();
        if (!(await mgr.verified(PATHS))) return false;
        var model = await mgr.modelStatus();
        if (!model.complete) return false;              // model indirilmemiş → Eon Finans'ta kurulmalı
        if (!(await controlled())) return false;
        var both = await Promise.all([import('/asil-m1-engine/src/asil-ses-motoru.mjs'), import('/asil-m1-engine/src/adapters/supertonic-adapter.mjs')]);
        modules = { mod: both[0], adapter: both[1] };
        return true;
      } catch (e) { return false; }
      finally { checking = null; }
    })();
    return checking;
  }

  function getMotor() {
    if (!motor) motor = new modules.mod.AsilSesMotoru({
      adaptor: modules.adapter.supertonicAdaptoru({ ses: 'M1', modelUrl: MODEL, adim: 5, yuklemeZamanAsimiMs: 600000, zamanAsimiMs: 90000 }),
      yedekSpeechSynthesis: false, onbellekBoyutu: 0
    });
    return motor;
  }

  /**
   * Metni M1 ile seslendirir.
   * @returns {Promise<'ok'|'stopped'|'failed'|'unavailable'>}
   *   failed → çağıran Android TTS'ye BİR KEZ geçer; unavailable → M1 kurulu değil, sessizce Android sesi
   */
  async function speak(text, hooks) {
    hooks = hooks || {};
    if (!(await available())) return 'unavailable';
    var m = getMotor(), offs = [];
    try {
      offs.push(m.on('basladi', function () { if (hooks.onStart) hooks.onStart(); }));
      offs.push(m.on('yukleniyor', function () { if (hooks.onLoading) hooks.onLoading(); }));
      await m.kilitAc();
      var r = await m.konus(String(text || ''));
      return r && r.tamamlandi ? 'ok' : (stopped ? 'stopped' : 'failed');
    } catch (e) {
      broken = true;               // bu oturumda bir daha deneme, Android sesine geç
      close();
      return 'failed';
    } finally {
      stopped = false;
      offs.forEach(function (u) { try { u(); } catch (e) {} });
    }
  }
  var stopped = false;
  function stop() { if (motor) { stopped = true; try { motor.durdur(); } catch (e) {} } }
  function close() { var m = motor; motor = null; if (m) { try { Promise.resolve(m.kapat()).catch(function () {}); } catch (e) {} } }

  root.AsilM1 = { available: available, speak: speak, stop: stop, close: close };
})(typeof window !== 'undefined' ? window : globalThis);
