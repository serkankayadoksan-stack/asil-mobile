// Küçük olay yayıcı (tarayıcı ve Node'da aynı çalışır)
export class Yayici {
  constructor() { this._d = new Map(); }
  on(olay, fn) { if (!this._d.has(olay)) this._d.set(olay, new Set()); this._d.get(olay).add(fn); return () => this.off(olay, fn); }
  once(olay, fn) { const kapat = this.on(olay, (v) => { kapat(); fn(v); }); return kapat; }
  off(olay, fn) { this._d.get(olay)?.delete(fn); }
  emit(olay, veri) {
    for (const fn of [...(this._d.get(olay) || [])]) {
      try { fn(veri); } catch (e) { if (olay !== 'hata') this.emit('hata', { asama: `dinleyici:${olay}`, hata: e }); }
    }
  }
}
