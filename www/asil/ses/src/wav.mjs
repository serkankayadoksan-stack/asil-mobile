// WAV (RIFF PCM) çözücü/kodlayıcı.
// iOS Safari'de decodeAudioData bazı WAV'larda takıldığı için PCM'i kendimiz çözüyoruz.

/** @returns {{ornekler: Float32Array, ornekHizi: number}} (mono; çok kanallıysa ilk kanal) */
export function wavCoz(arrayBuffer) {
  const v = new DataView(arrayBuffer);
  const str = (o, n) => String.fromCharCode(...new Uint8Array(arrayBuffer, o, n));
  if (str(0, 4) !== 'RIFF' || str(8, 4) !== 'WAVE') throw new Error('WAV değil');
  let o = 12; let fmt = null; let veriOfs = -1; let veriBoy = 0;
  while (o + 8 <= v.byteLength) {
    const id = str(o, 4); const boy = v.getUint32(o + 4, true);
    if (id === 'fmt ') {
      fmt = { bicim: v.getUint16(o + 8, true), kanal: v.getUint16(o + 10, true), hiz: v.getUint32(o + 12, true), bit: v.getUint16(o + 22, true) };
    } else if (id === 'data') { veriOfs = o + 8; veriBoy = Math.min(boy, v.byteLength - veriOfs); break; }
    o += 8 + boy + (boy % 2);
  }
  if (!fmt || veriOfs < 0) throw new Error('WAV başlığı eksik');
  const kare = (fmt.bit / 8) * fmt.kanal; const adet = Math.floor(veriBoy / kare);
  const out = new Float32Array(adet);
  for (let i = 0; i < adet; i++) {
    const p = veriOfs + i * kare;
    if (fmt.bicim === 3 && fmt.bit === 32) out[i] = v.getFloat32(p, true);
    else if (fmt.bit === 16) out[i] = v.getInt16(p, true) / 32768;
    else if (fmt.bit === 8) out[i] = (v.getUint8(p) - 128) / 128;
    else if (fmt.bit === 32) out[i] = v.getInt32(p, true) / 2147483648;
    else throw new Error(`Desteklenmeyen bit derinliği: ${fmt.bit}`);
  }
  return { ornekler: out, ornekHizi: fmt.hiz };
}

/** Float32 mono -> 16-bit WAV ArrayBuffer (örnek kayıt indirmek için) */
export function wavKodla(ornekler, ornekHizi) {
  const buf = new ArrayBuffer(44 + ornekler.length * 2); const v = new DataView(buf);
  const yaz = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  yaz(0, 'RIFF'); v.setUint32(4, 36 + ornekler.length * 2, true); yaz(8, 'WAVE');
  yaz(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, ornekHizi, true); v.setUint32(28, ornekHizi * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  yaz(36, 'data'); v.setUint32(40, ornekler.length * 2, true);
  for (let i = 0; i < ornekler.length; i++) {
    const x = Math.max(-1, Math.min(1, ornekler[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 32768 : x * 32767, true);
  }
  return buf;
}

/** Parçalar arası doğal duraklama için sessizlik ekler. */
export function sessizlikEkle(ornekler, ornekHizi, ms) {
  const ek = Math.round((ornekHizi * ms) / 1000);
  const out = new Float32Array(ornekler.length + ek); out.set(ornekler, 0); return out;
}
