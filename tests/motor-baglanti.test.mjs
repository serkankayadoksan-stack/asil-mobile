// Aşil Mobile motorunun sohbet ekranına bağlanışı: hangi cümleyi motor üstlenir, hangisi sohbet akışında kalır.
// Çalıştır: node --test tests/motor-baglanti.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES } from './corpus.mjs';

globalThis.CustomEvent ??= class { constructor(n) { this.type = n; } };
await import('../app/src/main/assets/asil-app/telefon/motor.mjs');
const M = globalThis.AsilMotor;

test('motor yüklenir ve web modunda çalışır', () => { assert.ok(M); assert.equal(M.yerel, false); });

test('önce motor: hafıza, derin arama, çoklu görev, geri al', () => {
  for (const t of ['Eşimin adı Ayşe', 'Gökmen müşterim', 'Benim hakkımda ne biliyorsun', 'Gökmen ile yaptığım WhatsApp konuşmalarını getir',
    'Geçen ay kimlerle fiyat konuştum?', "Yarın sekizde uyandır, dokuzda Serhat'ı aramamı hatırlat ve 1.500 TL benzini finansa işle", 'geri al'])
    assert.equal(M.ustlenir(t), 'once', t);
});

test('genel sohbete düşecekse motor: takvim, fener, ses, panel, zamanlayıcı, hava, SMS', () => {
  for (const t of ["Pazartesi saat 14.00'e toplantı ekle", 'Feneri aç', 'Sesi aç', 'Wi-Fi ayarlarını aç', '10 dakikalık zamanlayıcı kur', 'Bugün hava nasıl', "Ayşe'ye SMS ile geliyorum yaz"])
    assert.equal(M.ustlenir(t), 'sonra', t);
});

test('sohbet ekranının kendi işleri motora gitmez', () => {
  const kendi = new Set(['contacts', 'finance', 'fin-add', 'fin-delete', 'fin-edit', 'remind', 'alias', 'quick', 'demo-hide', 'demo-show', 'fin-control', 'can-delete', 'thanks', 'hello', 'help', 'bye', 'cancel']);
  for (const [t, k] of ROUTES) if (kendi.has(k)) assert.equal(M.ustlenir(t), null, t + ' → ' + k);
});
