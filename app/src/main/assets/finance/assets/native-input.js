/* One Android on-device recognizer session at a time; no network recognizer fallback. */
(() => {
  const bridge = window.EonFinanceVoice;
  if (!bridge) return;
  // Ids continue across page reloads so Android never mistakes a new page for a stale session.
  let seq = Date.now() % 1000000000, active = null;
  bridge.onmessage = ({data}) => {
    let m;
    try { m = JSON.parse(data); } catch (_) { return; }
    const r = active;
    if (!r || m.id !== r.id) return;
    if (m.kind === 'loading') r.onloading?.();
    if (m.kind === 'start') r.onstart?.();
    if (m.kind === 'begin') r.onspeechstart?.();
    if (m.kind === 'speechEnd') r.onspeechend?.();
    if (m.kind === 'error') r.onerror?.({error:m.error});
    if (m.kind === 'result' && typeof m.text === 'string') {
      const rows = [{transcript:m.text,confidence:typeof m.conf === 'number' ? m.conf : 1}];
      rows.isFinal = Boolean(m.final);
      r.onresult?.({resultIndex:0,results:[rows]});
    }
    if (m.kind === 'end') { active = null; r.onend?.(); }
  };
  window.EonFinanceRecognition = class {
    start() {
      if (active) throw new DOMException('Dinleme zaten açık','InvalidStateError');
      this.id = ++seq;
      active = this;
      try { bridge.postMessage(JSON.stringify(/^(?:area|kind)$/.test(this.grammar || '') ? {action:'start',id:this.id,grammar:this.grammar} : {action:'start',id:this.id})); }
      catch (e) { active = null; throw e; }
    }
    stop() { if (active === this) bridge.postMessage(JSON.stringify({action:'stop',id:this.id})); }
    abort() { if (active === this) bridge.postMessage(JSON.stringify({action:'abort',id:this.id})); }
  };
})();
