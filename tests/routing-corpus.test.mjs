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
for (const f of ['eon-finans/public/assets/asil/privacy.js', 'eon-finans/public/assets/asil/voice-flow.js',
  'app/src/main/assets/www/asil-bridge.js', 'app/src/main/assets/asil-app/finance-local.js', 'app/src/main/assets/asil-app/tr-words.js', 'app/src/main/assets/asil-app/quick.js', 'eon-finans/public/assets/asil/finance-backup.js', 'app/src/main/assets/asil-app/finance-write.js', 'app/src/main/assets/asil-app/reminders.js', 'app/src/main/assets/asil-app/aliases.js', 'app/src/main/assets/asil-app/router.js']) {
  vm.runInNewContext(fs.readFileSync(root + f, 'utf8'), ctx, { filename: f });
}
const R = ctx.AsilRouter, VF = ctx.ASILVoiceFlow;

test('evet/hayır sorusu ile emir ayrılır', () => {
  assert.equal(R.classify('finans örnek verilerini silebilir misin').ask, true);
  assert.equal(R.classify('örnek verileri silebiliyor musun').ask, true);
  assert.equal(R.classify('örnek verileri gizle').ask, false);
  assert.equal(R.classify('finans programına müdahale edebiliyor musun').ask, true);
});

test('test seti en az 100 örnek', () => assert.ok(ROUTES.length + TURN_END.length >= 100));

for (const [text, kind] of ROUTES) {
  test('yönlendirme: ' + text + ' → ' + kind, () => assert.equal(R.classify(text).kind, kind));
}

test('gizlilik: finans, rehber, özel bilgi ve yarım cümle asla buluta gitmez', () => {
  const never = ROUTES.filter(([, k]) => ['finance', 'contacts', 'private', 'fragment', 'phone'].includes(k));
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

test('Eon Finans ve Aşil sohbet yarım cümle kuralı aynı', () => {
  const app = fs.readFileSync(root + 'eon-finans/public/assets/app.js', 'utf8');
  const i = app.indexOf('const ASIL_FRAG_START'), j = app.indexOf('async function asilNaturalChat');
  const c2 = { console }; vm.runInNewContext(app.slice(i, j) + ';globalThis.f=asilVoiceFragment;', c2);
  for (const [text] of ROUTES.concat(TURN_END)) assert.equal(c2.f(text), R.fragment(text), text);
});
