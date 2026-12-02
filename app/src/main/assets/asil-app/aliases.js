/*!
 * aliases.js — rehber takma adları: "annem dediğimde Ayşe Yılmaz'ı anla", "Mehmet Kaya'yı ortak olarak kaydet",
 * "takma adlarım neler", "ortak takma adını sil". Takma adlar YALNIZ telefonda (localStorage 'asil.aliases') durur.
 * Arama/WhatsApp sırasında asil-bridge.js bu tabloya bakar.
 */
(function (root) {
  'use strict';
  var KEY = 'asil.aliases';
  function low(t) { return String(t || '').toLocaleLowerCase('tr-TR').replace(/[’]/g, "'").replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim(); }
  /** "Ayşe Yılmaz'ı" → "Ayşe Yılmaz" (kesme işaretinden sonrası ek) */
  function cutSuffix(s) { return String(s).replace(/['’][a-zçğıöşü]*$/i, '').trim(); }
  function key(alias) { return low(cutSuffix(alias)).replace(/^(?:benim\s+)/, ''); }

  function parse(text) {
    var raw = String(text || '').replace(/[.!?]+$/, '').trim(), t = low(raw), m;
    if (/^(?:takma\s+adlar(?:ım|ı)?|kısayollar(?:ım)?)(?:\s+(?:neler|ne|göster|listele))?$|hangi takma adlar/.test(t)) return { kind: 'list' };
    if ((m = t.match(/^(.+?)\s+(?:takma\s+adını|kısayolunu)\s+(?:sil|unut|kaldır)$/))) return { kind: 'forget', alias: key(m[1]) };
    // "annem dediğimde Ayşe Yılmaz'ı anla/ara"
    if ((m = raw.match(/^(.+?)\s+(?:dediğimde|deyince|dersem|diyince)\s+(.+?)\s+(?:anla|ara|kastediyorum|kastet|bul|olsun)$/i)))
      return { kind: 'set', alias: key(m[1]), target: cutSuffix(m[2]) };
    // "Mehmet Kaya'yı ortak olarak kaydet"
    if (!/\d{3}/.test(raw) && (m = raw.match(/^(.+?['’](?:y?[ıiuü]))\s+(.+?)\s+olarak\s+(?:kaydet|hatırla|bil|tanı)$/i)))   // numara varsa rehbere ekleme
      return { kind: 'set', alias: key(m[2]), target: cutSuffix(m[1]) };
    return null;
  }
  function all(storage) { try { var o = JSON.parse((storage || root.localStorage).getItem(KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function set(alias, name, storage) {
    var a = all(storage); if (!alias || alias.length > 40 || !name) return false;
    if (Object.keys(a).length >= 100 && !(alias in a)) return false;
    a[alias] = String(name).slice(0, 80);
    try { (storage || root.localStorage).setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; }
  }
  function forget(alias, storage) {
    var a = all(storage); if (!(alias in a)) return false; delete a[alias];
    try { (storage || root.localStorage).setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; }
  }
  /** İsim (ekli olabilir: "annemi", "ortağa") → kayıtlı rehber adı ya da null */
  function resolve(name, storage) {
    var a = all(storage), n = low(name);
    if (!n) return null;
    var bare = n.replace(/(?:n[ıiuü]n|[ıiuü]n|d[ae]n|t[ae]n|d[ae]|t[ae]|y?[ıiuüae])$/, '');
    var tries = [n, key(n), bare, bare.replace(/ğ$/, 'k')];   // annemi → annem, ortağa → ortak
    for (var i = 0; i < tries.length; i++) if (tries[i] && Object.prototype.hasOwnProperty.call(a, tries[i])) return a[tries[i]];
    return null;
  }
  root.AsilAlias = { parse: parse, all: all, set: set, forget: forget, resolve: resolve, key: key };
})(typeof window !== 'undefined' ? window : globalThis);
