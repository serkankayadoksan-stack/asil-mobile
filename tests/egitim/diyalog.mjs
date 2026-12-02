// Aşama 2 — diyalog eğitimi: bağlam ("onu ara"), düzeltme ("hayır, X'i"), netleştirme ("Kimi arayayım?").
// Her senaryo bir konuşmadır. Tur: [kullanıcı, beklenen]
//   beklenen: { soru: /…/ }  → Aşil soru sormalı
//             { etiket, kisi?, metin? } → yeniden yazılmış komut bu yeteneğe, bu kişiye gitmeli
// Sahte rehber: rehberdeki gerçek adı telefon kartı döndürür (ogren bunu öğrenir).
import fs from 'node:fs';
import vm from 'node:vm';
import { karar } from './karar.mjs';

const A = new URL('../../app/src/main/assets/asil-app/', import.meta.url).pathname;
vm.runInThisContext(fs.readFileSync(A + 'baglam.js', 'utf8'), { filename: 'baglam.js' });
const B = globalThis.AsilBaglam;

const REHBER = { ahmet: 'Ahmet Yılmaz', 'ahmet yılmaz': 'Ahmet Yılmaz', 'ahmet kaya': 'Ahmet Kaya', mehmet: 'Mehmet Demir', annem: 'Annem', babam: 'Babam',
  gökmen: 'Gökmen Bey', serhat: 'Serhat Kaya', zeynep: 'Zeynep', selin: 'Selin Ak', burak: 'Burak Öz', ayşe: 'Ayşe Tan', eşim: 'Eşim', ali: 'Ali Usta', murat: 'Murat Usta',
  kemal: 'Kemal Bey', elif: 'Elif', 'gökmen bey': 'Gökmen Bey', 'mehmet demir': 'Mehmet Demir', tolga: 'Tolga', gizem: 'Gizem', deniz: 'Deniz' };
function rehberAdi(ham) {
  const k = B.kok(String(ham || '')).toLocaleLowerCase('tr-TR').replace(/^(.+?)\s+(?:bey|hanım|abi|usta)$/, '$1');
  return REHBER[k] || REHBER[k.split(' ')[0]] || null;
}
/** route() cevabını taklit eder: telefon komutunda kart = rehberdeki ad */
function sahteSonuc(k) {
  const v = k.veri || {};
  const who = v.who ?? v.kisi;
  if (['ara', 'whatsapp_mesaj', 'sms', 'rehber'].includes(k.etiket) && who) {
    const ad = rehberAdi(who);
    return ad ? { src: 'phone', card: { type: 'phone', name: ad, sub: 'Aranıyor' }, text: 'Tamam' } : { src: 'phone', text: 'Rehberde bulamadım.' };
  }
  if (k.etiket === 'rehber' && v.who) { const ad = rehberAdi(v.who); return ad ? { src: 'contacts', card: { type: 'person', name: ad } } : { src: 'contacts', text: 'bulamadım' }; }
  return { src: 'local', text: '' };
}

export const DIYALOG_EGITIM = [
  // --- "onu / ona / onun" ---
  [["Ahmet'i ara", { etiket: 'ara', kisi: 'ahmet' }], ['onu tekrar ara', { etiket: 'ara', kisi: 'ahmet yılmaz' }]],
  [["Ahmet'i ara", { etiket: 'ara' }], ['ona geç kalacağım yaz', { soru: /WhatsApp'tan mı/ }], ['WhatsApp', { etiket: 'whatsapp_mesaj', kisi: 'ahmet yılmaz', metin: 'geç kalacağım' }]],
  [["WhatsApp'tan Serhat'a geliyorum yaz", { etiket: 'whatsapp_mesaj' }], ['bir de ona yarın görüşürüz yaz', { etiket: 'whatsapp_mesaj', kisi: 'serhat kaya', metin: 'yarın görüşürüz' }]],
  [["Ayşe'ye SMS ile geliyorum yaz", { etiket: 'sms' }], ['ona da kapıdayım yaz', { etiket: 'sms', kisi: 'ayşe tan', metin: 'kapıdayım' }]],
  [["Gökmen'in numarası ne", { etiket: 'rehber' }], ['onu ara', { etiket: 'ara', kisi: 'gökmen bey' }]],
  [['annemi ara', { etiket: 'ara' }], ['onun numarası ne', { etiket: 'rehber', kisi: 'annem' }]],
  [["Mehmet'i ara", { etiket: 'ara' }], ["ona WhatsApp'tan toplantı iptal yaz", { etiket: 'whatsapp_mesaj', kisi: 'mehmet demir', metin: 'toplantı iptal' }]],
  [["Zeynep'i ara", { etiket: 'ara' }], ['ona SMS ile müsait misin yaz', { etiket: 'sms', kisi: 'zeynep', metin: 'müsait misin' }]],
  [["WhatsApp'tan Selin'e tamam yaz", { etiket: 'whatsapp_mesaj' }], ['onu ara', { etiket: 'ara', kisi: 'selin ak' }]],
  [["Burak'ı ara", { etiket: 'ara' }], ['tekrar ara', { etiket: 'ara', kisi: 'burak öz' }]],
  [["Burak'ı ara", { etiket: 'ara' }], ['bir daha ara', { etiket: 'ara', kisi: 'burak öz' }]],
  [['babamı ara', { etiket: 'ara' }], ['ona yaz', { soru: /ne yazayım/ }], ['akşam geliyorum', { soru: /WhatsApp'tan mı/ }], ['sms', { etiket: 'sms', kisi: 'babam', metin: 'akşam geliyorum' }]],
  // --- aynısı / tekrar ---
  [["WhatsApp'tan Ahmet'e toplantı saat üçte yaz", { etiket: 'whatsapp_mesaj' }], ["aynısını Mehmet'e de gönder", { etiket: 'whatsapp_mesaj', kisi: 'mehmet', metin: 'toplantı saat üçte' }]],
  [["Ayşe'ye SMS ile geldim yaz", { etiket: 'sms' }], ["aynı mesajı Zeynep'e de gönder", { etiket: 'sms', kisi: 'zeynep', metin: 'geldim' }]],
  [["Serhat'ı ara", { etiket: 'ara' }], ['tekrar et', { etiket: 'ara', kisi: 'serhat' }]],
  // --- düzeltme ---
  [["Ahmet'i ara", { etiket: 'ara' }], ["hayır, Ahmet Kaya'yı", { etiket: 'ara', kisi: 'ahmet kaya' }]],
  [["Ahmet'i ara", { etiket: 'ara' }], ["hayır Mehmet'i kastettim", { etiket: 'ara', kisi: 'mehmet' }]],
  [["WhatsApp'tan Selin'e geliyorum yaz", { etiket: 'whatsapp_mesaj' }], ["Selin değil Zeynep", { etiket: 'whatsapp_mesaj', kisi: 'zeynep', metin: 'geliyorum' }]],
  [["WhatsApp'tan Burak'a geliyorum yaz", { etiket: 'whatsapp_mesaj' }], ['hayır SMS ile', { etiket: 'sms', kisi: 'burak öz', metin: 'geliyorum' }]],
  [["Ayşe'ye SMS ile yoldayım yaz", { etiket: 'sms' }], ["SMS değil WhatsApp'tan", { etiket: 'whatsapp_mesaj', kisi: 'ayşe tan', metin: 'yoldayım' }]],
  [["Gökmen'i ara", { etiket: 'ara' }], ['yanlış, Serhat', { etiket: 'ara', kisi: 'serhat' }]],
  // --- netleştirme ---
  [['ara', { soru: /Kimi arayayım/ }], ['Ahmet', { etiket: 'ara', kisi: 'ahmet' }]],
  [['ara', { soru: /Kimi arayayım/ }], ['annemi', { etiket: 'ara', kisi: 'annem' }]],
  [['mesaj at', { soru: /Kime yazayım/ }], ['Selin', { soru: /ne yazayım/ }], ['birazdan çıkıyorum', { soru: /WhatsApp'tan mı/ }], ['whatsapptan', { etiket: 'whatsapp_mesaj', kisi: 'selin', metin: 'birazdan çıkıyorum' }]],
  [["WhatsApp'tan mesaj at", { soru: /Kime yazayım/ }], ['Burak', { soru: /ne yazayım/ }], ['geliyorum', { etiket: 'whatsapp_mesaj', kisi: 'burak', metin: 'geliyorum' }]],
  [["Ahmet'e geliyorum yaz", { soru: /WhatsApp'tan mı/ }], ['WhatsApp', { etiket: 'whatsapp_mesaj', kisi: 'ahmet', metin: 'geliyorum' }]],
  [["Ahmet'e geliyorum yaz", { soru: /WhatsApp'tan mı/ }], ['SMS', { etiket: 'sms', kisi: 'ahmet', metin: 'geliyorum' }]],
  [["Kemal'e yaz", { soru: /ne yazayım/ }], ['yarın uğrarım', { soru: /WhatsApp'tan mı/ }], ['whatsapp', { etiket: 'whatsapp_mesaj', kisi: 'kemal', metin: 'yarın uğrarım' }]],
  [['rota ayarla', { soru: /Nereye/ }], ['Espark', { etiket: 'rota' }]],
  [['ara', { soru: /Kimi arayayım/ }], ['vazgeç', { soru: /vazgeçtim/ }]],
  [['ara', { soru: /Kimi arayayım/ }], ['feneri aç', { etiket: 'fener' }]],
  [['onu ara', { soru: /Kimi kastettiğini/ }], ['Murat', { etiket: 'ara', kisi: 'murat' }]],
  [['numarasını ver', { soru: /Kimin numarası/ }], ['Ali', { etiket: 'rehber', kisi: 'ali' }]],
  // --- ses tanıma düzeltmesi ---
  [["vats app'tan Ahmet'e geliyorum yaz", { etiket: 'whatsapp_mesaj', kisi: 'ahmet' }]],
  [['blu tut aç', { etiket: 'ayar_paneli' }]],
  [['vay fay aç', { etiket: 'ayar_paneli' }]],
  [['yarın 7 de uyandır', { etiket: 'alarm' }]],
  [["Hey Aşil, Elif'i ara", { etiket: 'ara', kisi: 'elif' }]],
  [["esemes ile Ayşe'ye geldim yaz", { etiket: 'sms', kisi: 'ayşe' }]],
  // --- bağlam karışmamalı: normal komutlar etkilenmez ---
  [["Ahmet'i ara", { etiket: 'ara' }], ['feneri aç', { etiket: 'fener' }], ['onu ara', { etiket: 'ara', kisi: 'ahmet yılmaz' }]],
  [["Ahmet'i ara", { etiket: 'ara' }], ['bugün hava nasıl', { etiket: 'hava' }]],
  [["Ahmet'i ara", { etiket: 'ara' }], ['hayır', { etiket: 'nezaket' }]],
  // --- Aşama 3: bağlam yokken geri / tekrar arama çağrı geçmişine gider ---
  [['geri ara', { etiket: 'geri_ara' }]],
  [['tekrar ara', { etiket: 'geri_ara' }]],
  [["Burak'ı ara", { etiket: 'ara' }], ['geri ara', { etiket: 'ara', kisi: 'burak öz' }]],
  [['cevapsız aramalarım', { etiket: 'cagri_gecmisi' }], ['cevapsız aramayı geri ara', { etiket: 'geri_ara' }]],
];

export const DIYALOG_SINAV = [
  [["Tolga'yı ara", { etiket: 'ara' }], ['onu bir daha ara', { etiket: 'ara', kisi: 'tolga' }]],
  [["Gizem'i ara", { etiket: 'ara' }], ['ona yoldayım yaz', { soru: /WhatsApp'tan mı/ }], ['sms ile', { etiket: 'sms', kisi: 'gizem', metin: 'yoldayım' }]],
  [["WhatsApp'tan Deniz'e kapıdayım yaz", { etiket: 'whatsapp_mesaj' }], ['ona da beni ara yaz', { etiket: 'whatsapp_mesaj', kisi: 'deniz', metin: 'beni ara' }]],
  [["Tolga'yı ara", { etiket: 'ara' }], ["hayır Gizem'i", { etiket: 'ara', kisi: 'gizem' }]],
  [['telefon et', { soru: /Kimi arayayım/ }], ['Deniz', { etiket: 'ara', kisi: 'deniz' }]],
  [['sms at', { soru: /Kime yazayım/ }], ['Tolga', { soru: /ne yazayım/ }], ['tamamdır', { etiket: 'sms', kisi: 'tolga', metin: 'tamamdır' }]],
  [["Gizem'e akşam görüşürüz yaz", { soru: /WhatsApp'tan mı/ }], ['vatsap', { etiket: 'whatsapp_mesaj', kisi: 'gizem', metin: 'akşam görüşürüz' }]],
  [["WhatsApp'tan Tolga'ya geldim yaz", { etiket: 'whatsapp_mesaj' }], ["aynısını Deniz'e de gönder", { etiket: 'whatsapp_mesaj', kisi: 'deniz', metin: 'geldim' }]],
  [['onun numarası ne', { soru: /Kimi kastettiğini/ }], ['Gizem', { etiket: 'rehber', kisi: 'gizem' }]],
  [['yol tarifi', { soru: /Nereye/ }], ['eve', { etiket: 'rota' }]],
  [["WhatsApp'tan Deniz'e yoldayım yaz", { etiket: 'whatsapp_mesaj' }], ["WhatsApp değil SMS", { etiket: 'sms', kisi: 'deniz', metin: 'yoldayım' }]],
  [['yu tup aç', { etiket: 'uygulama_ac' }]],
];

const kat = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/['’]/g, '').trim();

/** Bir senaryoyu oynatır; her tur için {ok, metin, bulunan} döner */
export function oynat(senaryo) {
  const ctx = {}; const turlar = [];
  for (const [soz, bek] of senaryo) {
    const b = B.once(soz, ctx, {});
    let ok, bulunan;
    if (b && b.soru) {
      bulunan = `soru: ${b.soru}`;
      ok = !!bek.soru && bek.soru.test(b.soru);
    } else {
      const komutMetni = (b && b.metin) || soz;
      const k = karar(komutMetni);
      const v = k.veri || {};
      const kisiHam = String(v.who ?? v.kisi ?? ''), kisi = kat(B.kok(kisiHam)), metin = kat(v.text ?? v.metin);
      bulunan = `${k.etiket} [${komutMetni}] kişi=${kisi || '-'} metin=${metin || '-'}`;
      ok = !bek.soru && k.etiket === bek.etiket
        && (!bek.kisi || kisi === kat(bek.kisi))
        && (!bek.metin || metin === kat(bek.metin));
      B.ogren(komutMetni, sahteSonuc(k), ctx);
    }
    turlar.push({ soz, ok, bulunan });
  }
  return turlar;
}

// Kör sınav: düzeltmelerden SONRA yazıldı, ölçmeden önce koda bakılmadı.
export const DIYALOG_SINAV2 = [
  [["Kemal'i ara", { etiket: 'ara' }], ['onu da ara', { etiket: 'ara', kisi: 'kemal bey' }]],
  [["WhatsApp'tan Elif'e geldim yaz", { etiket: 'whatsapp_mesaj' }], ['ona da kapıyı aç yaz', { etiket: 'whatsapp_mesaj', kisi: 'elif', metin: 'kapıyı aç' }]],
  [["Murat'ı ara", { etiket: 'ara' }], ["yok Ali'yi", { etiket: 'ara', kisi: 'ali' }]],
  [['bir arama yap', { soru: /Kimi arayayım/ }], ['eşimi', { etiket: 'ara', kisi: 'eşim' }]],
  [['mesaj gönder', { soru: /Kime yazayım/ }], ['Kemal', { soru: /ne yazayım/ }], ['geç kalacağım', { soru: /WhatsApp'tan mı/ }], ['normal mesaj', { etiket: 'sms', kisi: 'kemal', metin: 'geç kalacağım' }]],
  [["Elif'e bugün gelemiyorum yaz", { soru: /WhatsApp'tan mı/ }], ['whatsapp olsun', { etiket: 'whatsapp_mesaj', kisi: 'elif', metin: 'bugün gelemiyorum' }]],
  [["Ali'yi ara", { etiket: 'ara' }], ['onun numarası ne', { etiket: 'rehber', kisi: 'ali usta' }]],
  [["Ayşe'ye SMS ile tamam yaz", { etiket: 'sms' }], ["aynı mesajı Kemal'e de gönder", { etiket: 'sms', kisi: 'kemal', metin: 'tamam' }]],
  [['ara', { soru: /Kimi arayayım/ }], ['iptal', { soru: /vazgeçtim/ }], ['feneri kapat', { etiket: 'fener' }]],
  [["Hey Aşil, vatsaptan Murat'a geliyorum yaz", { etiket: 'whatsapp_mesaj', kisi: 'murat', metin: 'geliyorum' }]],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [ad, liste] of [['EĞİTİM', DIYALOG_EGITIM], ['SINAV', DIYALOG_SINAV], ['KÖR SINAV', DIYALOG_SINAV2]]) {
    let ok = 0;
    for (const s of liste) {
      const t = oynat(s); const hepsi = t.every((x) => x.ok); if (hepsi) ok++;
      else console.log(`✗ ${t.map((x) => `${x.ok ? '✓' : '✗'} "${x.soz}" → ${x.bulunan}`).join('\n    ')}`);
    }
    console.log(`${ad}: ${ok}/${liste.length} senaryo`);
  }
}

