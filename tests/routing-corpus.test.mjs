// Aşil yönlendirme + gizlilik + cümle sonu: 122 etiketli Türkçe örnek.
// Çalıştır: node --test tests/routing-corpus.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { ROUTES, TURN_END } from './corpus.mjs';

const root = new URL('..', import.meta.url).pathname;
const ctx = { console, Intl, Date, JSON, Math, String, Number, RegExp, Array, Object, Set, Map, TextEncoder, parseFloat, localStorage: { getItem: () => null } };
ctx.window = ctx; ctx.globalThis = ctx; ctx.addEventListener = () => {}; ctx.document = { addEventListener() {} };
for (const f of ['app/src/main/assets/site/assets/asil/privacy.js', 'app/src/main/assets/site/assets/asil/voice-flow.js',
  'app/src/main/assets/www/asil-bridge.js', 'app/src/main/assets/asil-app/tr-words.js', 'app/src/main/assets/asil-app/quick.js', 'app/src/main/assets/asil-app/reminders.js', 'app/src/main/assets/asil-app/aliases.js', 'app/src/main/assets/asil-app/router.js']) {
  vm.runInNewContext(fs.readFileSync(root + f, 'utf8'), ctx, { filename: f });
}
const R = ctx.AsilRouter, VF = ctx.ASILVoiceFlow;

test('kişisel finans istekleri Eon Finans\'a yönlendirilir, buluta gitmez', () => {
  for (const t of ['finans örnek verilerini silebilir misin', 'Eon Finansı yönetebilir misin', 'markete ne harcadım', 'son kaydı sil'])
    assert.equal(R.classify(t).kind, 'fin-elsewhere', t);
});

test('test seti en az 100 örnek', () => assert.ok(ROUTES.length + TURN_END.length >= 100));

for (const [text, kind] of ROUTES) {
  test('yönlendirme: ' + text + ' → ' + kind, () => assert.equal(R.classify(text).kind, kind));
}

test('gizlilik: finans, rehber, özel bilgi ve yarım cümle asla buluta gitmez', () => {
  const never = ROUTES.filter(([, k]) => ['fin-elsewhere', 'contacts', 'private', 'fragment', 'phone'].includes(k));
  for (const [text] of never) assert.notEqual(R.classify(text).kind, 'cloud', text);
});

test('yerel çözülme oranı raporu', () => {
  const local = ROUTES.filter(([t]) => R.classify(t).kind !== 'cloud').length;
  console.log(`yerel: ${local}/${ROUTES.length} (%${Math.round(100 * local / ROUTES.length)})`);
});

for (const [text, kind] of TURN_END) {
  test('cümle sonu: ' + text + ' → ' + kind, () => {
    const ms = VF.silenceFor(text);
    if (kind === 'short') assert.ok(ms <= 1200, ms + ' ms'); else assert.ok(ms >= 2200, ms + ' ms');
  });
}
