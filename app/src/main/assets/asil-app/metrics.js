/*!
 * Aşil ölçüm kaydı — yalnızca SAYILAR, telefonda (localStorage). Konuşma metni, ses, finans verisi YOK.
 * Cihaz kabul testi raporu için: tur sayısı, yerel/bulut oranı, cümle sonundan ilk sese süre (p50/p95),
 * "erken kesti" sayısı, 429 kaynakları, ses tanıma modu.
 */
(function (root) {
  'use strict';
  var KEY = 'asil.metrics.v1';
  function load() {
    try { var m = JSON.parse(localStorage.getItem(KEY)); if (m && m.v === 1) return m; } catch (e) {}
    return { v: 1, since: Date.now(), turns: 0, voiceTurns: 0, routes: {}, lat: [], cuts: 0, q429: {}, asr: {}, errors: {} };
  }
  var m = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {} }
  function inc(obj, k) { obj[k] = (obj[k] || 0) + 1; }
  function pct(a, p) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; }

  root.AsilMetrics = {
    turn: function (route, voice) { m.turns++; if (voice) m.voiceTurns++; inc(m.routes, String(route || 'local').replace(/[^a-z]/g, '')); save(); },
    latency: function (ms) { if (ms > 0 && ms < 60000) { m.lat.push(Math.round(ms)); if (m.lat.length > 300) m.lat.shift(); save(); } },
    cut: function () { m.cuts++; save(); },
    quota: function (source, reason) { inc(m.q429, String(source || '?').replace(/[^a-z]/g, '') + ':' + String(reason || '?').replace(/[^a-z_]/g, '')); save(); },
    asr: function (mode) { inc(m.asr, String(mode || 'none').replace(/[^a-z]/g, '')); save(); },
    error: function (code) { inc(m.errors, String(code || '?').replace(/[^a-z_-]/g, '')); save(); },
    reset: function () { m = { v: 1, since: Date.now(), turns: 0, voiceTurns: 0, routes: {}, lat: [], cuts: 0, q429: {}, asr: {}, errors: {} }; save(); },
    summary: function () {
      var cloud = m.routes.cloud || 0, total = m.turns || 0;
      return {
        since: new Date(m.since).toISOString().slice(0, 16).replace('T', ' '),
        turns: total, voiceTurns: m.voiceTurns,
        localRate: total ? Math.round(100 * (total - cloud) / total) : null,
        p50: pct(m.lat, 0.5), p95: pct(m.lat, 0.95), samples: m.lat.length,
        cuts: m.cuts, cutRate: m.voiceTurns ? Math.round(1000 * m.cuts / m.voiceTurns) / 10 : null,
        routes: m.routes, q429: m.q429, asr: m.asr, errors: m.errors
      };
    },
    report: function (extra) {
      var s = this.summary(), j = function (o) { return Object.keys(o).map(function (k) { return k + '=' + o[k]; }).join(', ') || '-'; };
      return ['Aşil ölçüm raporu (içerik yok, yalnızca sayılar)',
        'APK: ' + (extra && extra.apk || '?') + ' · Cihaz ses tanıma: ' + (extra && extra.asr || '?'),
        'Başlangıç: ' + s.since + ' UTC',
        'Tur: ' + s.turns + ' (sesli ' + s.voiceTurns + ') · Yerel çözülme: ' + (s.localRate == null ? '-' : '%' + s.localRate),
        'Cümle sonu → ilk ses: p50 ' + (s.p50 == null ? '-' : s.p50 + ' ms') + ', p95 ' + (s.p95 == null ? '-' : s.p95 + ' ms') + ' (' + s.samples + ' örnek)',
        'Erken kesme: ' + s.cuts + (s.cutRate == null ? '' : ' (%' + s.cutRate + ' sesli tur)'),
        'Yönlendirme: ' + j(s.routes),
        '429: ' + j(s.q429),
        'Ses tanıma modu: ' + j(s.asr),
        'Hatalar: ' + j(s.errors)].join('\n');
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
