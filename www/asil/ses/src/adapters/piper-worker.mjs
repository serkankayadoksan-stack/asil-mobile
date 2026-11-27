// Piper sentezini ana iş parçacığından ayırır: animasyon ve arayüz takılmaz.
// Modül worker olarak yüklenir: new Worker(url, { type: 'module' })
// Kütüphane: @mintplex-labs/piper-tts-web (MIT) — onnxruntime-web + piper_phonemize (espeak-ng) WASM.
// Model ilk indirmeden sonra tarayıcının kalıcı deposunda (OPFS) saklanır; sonraki açılışlar çevrimdışı çalışır.

let tts = null;

async function kutuphane(kaynak) {
  if (!tts) tts = await import(kaynak);
  return tts;
}

self.onmessage = async (e) => {
  const { tip, id, sesId, metin, kutuphaneUrl } = e.data || {};
  try {
    const lib = await kutuphane(kutuphaneUrl);
    if (tip === 'hazirla') {
      const kayitli = (await lib.stored?.()) || [];
      if (!kayitli.includes(sesId)) {
        await lib.download(sesId, (p) => {
          self.postMessage({ tip: 'ilerleme', id, yuklenen: p.loaded, toplam: p.total, url: p.url });
        });
      }
      self.postMessage({ tip: 'tamam', id });
    } else if (tip === 'sentez') {
      const wav = await lib.predict({ text: metin, voiceId: sesId });
      const buf = await wav.arrayBuffer();
      self.postMessage({ tip: 'tamam', id, wav: buf }, [buf]);
    } else if (tip === 'sil') {
      await lib.remove?.(sesId);
      self.postMessage({ tip: 'tamam', id });
    }
  } catch (hata) {
    self.postMessage({ tip: 'hata', id, mesaj: String(hata?.message || hata) });
  }
};
