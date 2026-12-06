"""Eon Finans ekranlar arası bağlantı testi: giriş → görünüm, ödeme, düzenleme, silme, alan süzgeci."""
import sys, time, re, datetime
sys.path.insert(0, __import__('os').path.dirname(__file__))
from links_lib import App

T = datetime.date.today()
iso = lambda d: d.isoformat()
TODAY = iso(T); D7 = iso(T + datetime.timedelta(days=7)); D6 = iso(T + datetime.timedelta(days=6))
def add_month(d, k):
    y, m = d.year + (d.month - 1 + k) // 12, (d.month - 1 + k) % 12 + 1
    import calendar
    return datetime.date(y, m, min(d.day, calendar.monthrange(y, m)[1]))
M1 = iso(add_month(T, 1)); M2 = iso(add_month(T, 2)); M3 = iso(add_month(T, 3))
BILL_DAY = 20 if T.day < 20 else 28
a = App(sys.argv[1] if len(sys.argv) > 1 else '/tmp/e2e_root'); pg = a.page
c = a.check
def tx_by(note): return [t for t in a.data()['tx'] if t.get('note', '').startswith(note) or t.get('cat') == note]
def plan_by(title): return [p for p in a.data()['plans'] if p['title'].startswith(title)]
def digest(): r = pg.evaluate('()=>window.__reminders.at(-1)'); return r or {'days': []}
def digest_text(day): return next((d['t'] for d in digest()['days'] if d['d'] == day), '')
def wait_digest(): time.sleep(1.9)
def num(s): return s.replace(' ', ' ').replace('\xa0', ' ')

# ===== 1. Takvim → gelecek ödeme (tek sefer) =====
a.go('takvim'); a.click('#v-takvim [data-act="newPlan"]')
a.pick('out'); a.pick('ofis'); a.pick('Vergi'); a.sclick('[data-sug="KDV"]'); a.pick('1'); a.sclick('[data-q="5000"]')
a.sclick(f'[data-day="{D7}"]'); a.sclick('#pSave'); a.wait_closed()
c(len(plan_by('KDV')) == 1 and plan_by('KDV')[0]['date'] == D7, '1.1 Plan kaydı oluştu (KDV, 7 gün sonra)')
tk = a.text('#v-takvim')
c('KDV' in tk and '7 gün kaldı' in tk, '1.2 Takvim listesinde görünüyor', tk[:300])
c(pg.locator(f'#v-takvim [data-cday="{D7}"] em.o').count() == 1 if D7[:7] == TODAY[:7] else True, '1.3 Takvim gününde ödeme işareti')
c('5.000' in num(a.text('#v-takvim .ts.out')), '1.4 Takvim "ödenecek" toplamına eklendi', a.text('#v-takvim .ts.out'))
a.go('ozet'); oz = a.text('#v-ozet')
c('KDV' in oz, '1.5 Genel → Yaklaşanlar kartında görünüyor')
wv = num(pg.eval_on_selector('#v-ozet .card[data-acc="wave"]', 'e=>e.textContent')); c(('−₺5.000' in wv) if D7[:7] == TODAY[:7] else True, '1.6 Genel → Kasa akışı ay sonu tahminine yansıdı', wv[-120:])
c(re.search(r'Bu ay kalan', oz) is not None and '5.000' in num(oz), '1.7 Genel ekranda "bu ay kalan ödeme" özeti', oz[:200])
wait_digest()
c('KDV' in digest_text(D6) and 'yarın' in digest_text(D6), '1.8 Telefon hatırlatma özeti: bir gün önce "yarın"', digest_text(D6))
c('KDV' in digest_text(D7) and 'bugün' in digest_text(D7), '1.9 Telefon hatırlatma özeti: vade günü "bugün"', digest_text(D7))
a.go('takvim'); a.click('#v-takvim [data-area="ev"]')
c('KDV' not in a.text('#v-takvim'), '1.10 Ev süzgecinde ofis ödemesi gizleniyor')
a.click('#v-takvim [data-area="all"]')
c('KDV' in a.text('#v-takvim'), '1.11 "Tümü" süzgecinde geri geliyor')

# ===== 2. Taksitli ödeme (3 ay) =====
a.click('#v-takvim [data-act="newPlan"]'); a.pick('out'); a.pick('ev'); a.pick('Kredi & taksit'); a.sclick('[data-sug="Kredi taksiti"]')
a.pick('3'); a.sclick('[data-q="1000"]'); a.sclick(f'[data-day="{M1}"]'); a.sclick('#pSave'); a.wait_closed()
ks = sorted(plan_by('Kredi taksiti'), key=lambda p: p['date'])
c([p['date'] for p in ks] == [M1, M2, M3] and ks[0]['title'].endswith('1/3'), '2.1 Üç taksit ayrı aylara yazıldı', [(p['title'], p['date']) for p in ks])
a.go('takvim')
c('Kredi taksiti 1/3' in a.text('#v-takvim'), '2.2 İlk taksit Takvim yaklaşanlarda (45 gün)')
a.go('ozet'); c('Kredi taksiti' not in a.text('#v-ozet .card[data-acc="rem"]'), '2.3 Genel "Yaklaşanlar" (7 gün) dışında kalıyor')

# ===== 3. Vadeli gelir (Takvim → Plan ekle → Vadeli gelir) =====
a.go('takvim'); a.click('#v-takvim [data-act="newPlan"]'); a.pick('in'); time.sleep(0.5)
a.pick('Eon Software'); a.sclick('[data-q="25000"]'); a.sclick(f'[data-day="{D7}"]'); a.sclick('#iSave'); a.wait_closed()
ins = [p for p in a.data()['plans'] if p['dir'] == 'in']
c(len(ins) == 1 and ins[0]['amount'] == 25000, '3.1 Vadeli gelir plan olarak kaydedildi')
a.go('takvim'); time.sleep(1.2); ti = num(pg.eval_on_selector('#v-takvim .ts.in', 'e=>e.textContent')); c('25.000' in ti, '3.2 Takvim "tahsil edilecek" toplamında', ti)
a.go('ozet'); oz = a.text('#v-ozet')
c('Eon Software' in oz or 'Tahsil et' in oz, '3.3 Genel → Yaklaşanlar kartında')
c('25.000' in num(oz) and 'tahsilat' in oz.lower(), '3.4 Genel "bu ay kalan" özetinde tahsilat', oz[:250])

# ===== 4. Sabit gider (Takvim → Sabit giderler → Ekle) =====
a.go('takvim'); a.click('#v-takvim [data-act="newBill"]'); a.pick('ev'); a.pick('Aidat'); a.sclick('[data-sug="Site aidatı"]')
a.sclick('[data-k="1"]'); a.sclick('[data-k="2"]'); a.sclick('[data-k="0"]'); a.sclick('[data-k="0"]')
ok = pg.locator('#sheetBody #amtOk');
if ok.count(): a.sclick('#amtOk')
a.sclick(f'[data-dd="{BILL_DAY}"]'); a.sclick('#bSave'); a.wait_closed()
bl = a.data()['bills']; c(len(bl) == 1 and bl[0]['day'] == BILL_DAY and bl[0]['amount'] == 1200, '4.1 Sabit gider kaydedildi', bl)
tk = a.text('#v-takvim'); c('Site aidatı' in tk, '4.2 Takvim → Sabit giderler listesinde')
c(tk.count('Site aidatı') >= 2, '4.3 Takvim yaklaşanlarda bu ayın ödemesi olarak da görünüyor', tk.count('Site aidatı'))
a.go('ozet'); c('Site aidatı' in a.text('#v-ozet'), '4.4 Genel → Sabit giderler kartında')

# ===== 5. Takvimden "Öde" → hareket =====
a.go('takvim')
kdv = plan_by('KDV')[0]
a.click(f'#v-takvim [data-evdo="plan|{kdv["id"]}|{D7[:7]}"]'); time.sleep(0.6)
d = a.data(); kt = [t for t in d['tx'] if t.get('planId') == kdv['id']]
c(len(kt) == 1 and kt[0]['amount'] == 5000 and kt[0]['date'] == TODAY and kt[0]['area'] == 'ofis', '5.1 Öde → gider hareketi oluştu (bugün, ofis)', kt)
c(plan_by('KDV')[0]['done'] == (kt[0]['id'] if kt else None), '5.2 Plan "ödendi" olarak bağlandı')
c('Ödendi' in a.text('#v-takvim'), '5.3 Takvimde "Ödendi" görünüyor')
a.go('hareketler'); c('KDV' in a.text('#v-hareketler') and '5.000' in num(a.text('#v-hareketler')), '5.4 Hareketler listesinde')
a.go('ozet'); oz = num(a.text('#v-ozet'))
c('5.000 gider' in oz, '5.5 Genel aylık özet giderine eklendi', oz[:300])
a.go('rapor'); c('5.000' in num(a.text('#v-rapor')), '5.6 Raporlarda (ofis ödemeleri)')
wait_digest(); c('KDV' not in digest_text(D7), '5.7 Ödenince telefon hatırlatmasından çıktı', digest_text(D7))

# ===== 6. Ödenmiş planın hareketini düzenle (Hareketler) =====
a.go('hareketler'); a.click('#v-hareketler .m-only [data-tx]')
a.sclick('[data-jump="amt"]'); a.sclick('[data-k="del"]'); a.sclick('[data-k="del"]'); a.sclick('[data-k="del"]'); a.sclick('[data-k="del"]'); a.keypad('5500')
if pg.locator('#sheetBody #amtOk').count(): a.sclick('#amtOk')
if pg.locator('#sheetBody #fSave').count(): a.sclick('#fSave')
time.sleep(0.6)
d = a.data(); kt = [t for t in d['tx'] if t.get('note') == 'KDV']; kp = plan_by('KDV')[0]
c(kt and kt[0]['amount'] == 5500 and kp['amount'] == 5500 and kt[0].get('planId') == kp['id'], '6.1 Ödenmiş planın tutarı düzenlenebiliyor; plan ve hareket birlikte güncellendi', (kt, kp, a.toasts_all()[-2:]))
if a.sheet_open(): a.sclick('[data-close]'); a.wait_closed()

# ===== 7. Ödenmiş hareketi sil (Hareketler) → plan tekrar ödenmemiş =====
a.go('hareketler'); a.click('#v-hareketler .m-only [data-tx]'); a.sclick('#fDel'); time.sleep(0.6)
d = a.data(); kp = plan_by('KDV')[0]
c(not [t for t in d['tx'] if t.get('note') == 'KDV'] and kp['done'] is None, '7.1 Bağlı hareket silinince plan tekrar "ödenecek" oldu', (kp, a.toasts_all()[-2:]))
if a.sheet_open(): a.sclick('[data-close]'); a.wait_closed()

# ===== 8. Öde → Geri al (Takvim) =====
a.go('takvim'); kdv = plan_by('KDV')[0]
a.click(f'#v-takvim [data-evdo="plan|{kdv["id"]}|{D7[:7]}"]'); time.sleep(0.5)
a.click(f'#v-takvim [data-evundo="plan|{kdv["id"]}|{D7[:7]}"]'); time.sleep(0.5)
c(plan_by('KDV')[0]['done'] is None and not [t for t in a.data()['tx'] if t.get('planId') == kdv['id']], '8.1 Takvimde "Geri al" hareketi kaldırdı')

# ===== 9. Ödenmiş planı Takvimden düzenle / sil =====
a.click(f'#v-takvim [data-evdo="plan|{kdv["id"]}|{D7[:7]}"]'); time.sleep(0.5)
a.click(f'#v-takvim [data-evedit="plan|{kdv["id"]}"]'); a.sclick('[data-jump="amt"]')
for _ in range(5): a.sclick('[data-k="del"]')
a.keypad('6000'); a.sclick('#amtOk')
if pg.locator('#sheetBody #pSave').count(): a.sclick('#pSave')
time.sleep(0.5); kp = plan_by('KDV')[0]; kt = [t for t in a.data()['tx'] if t.get('planId') == kp['id']]
c(kp['amount'] == 6000 and kt and kt[0]['amount'] == 6000, '9.1 Ödenmiş plan Takvimden düzenlenince bağlı hareket de güncellendi', (kp, kt, a.toasts_all()[-2:]))
if a.sheet_open(): a.sclick('[data-close]'); a.wait_closed()
a.go('takvim'); a.click(f'#v-takvim [data-evedit="plan|{kdv["id"]}"]'); a.sclick('#pDel'); time.sleep(0.5)
d = a.data(); left = [t for t in d['tx'] if t.get('note') == 'KDV']
c(not plan_by('KDV') and left and 'planId' not in left[0], '9.2 Ödenmiş plan silinince hareket gider olarak kalıyor (bağ kopuyor)', (plan_by('KDV'), left, a.toasts_all()[-2:]))
if a.sheet_open(): a.sclick('[data-close]'); a.wait_closed()

# ===== 10. Sabit gideri öde → düzenle → sil =====
a.go('takvim'); b = a.data()['bills'][0]; ym = TODAY[:7]
a.click(f'#v-takvim [data-pay="{b["id"]}"]'); time.sleep(0.4)
if pg.locator('#sheetBody #same').count(): a.sclick('#same')
else: a.keypad('1200'); a.sclick('#amOk')
time.sleep(0.5); b = a.data()['bills'][0]; bt = [t for t in a.data()['tx'] if t.get('billId') == b['id']]
c(bt and b['paid'].get(ym) == bt[0]['id'], '10.1 Sabit gider ödendi, hareket bağlandı', (b, bt))
a.go('ozet'); c('girildi' in a.text('#v-ozet .fx'), '10.2 Genel → Sabit giderler kartında "girildi"')
a.go('hareketler'); c('Site aidatı' in a.text('#v-hareketler'), '10.3 Hareketlerde görünüyor')
a.go('takvim'); a.click(f'#v-takvim [data-bill="{b["id"]}"]'); a.sclick('[data-jump="area"]'); a.pick('ofis'); time.sleep(0.3)
if pg.locator('#sheetBody [data-pick="Aidat"]').count(): a.pick('Aidat')
for _ in range(3):
    if pg.locator('#sheetBody #bSave').count(): break
    if pg.locator('#sheetBody #nmOk').count(): a.sclick('#nmOk')
    elif pg.locator('#sheetBody #amtOk').count(): a.sclick('#amtOk')
    elif pg.locator(f'#sheetBody [data-dd="{BILL_DAY}"]').count(): a.sclick(f'[data-dd="{BILL_DAY}"]')
a.sclick('#bSave'); time.sleep(0.5)
b = a.data()['bills'][0]; bt = [t for t in a.data()['tx'] if t.get('billId') == b['id']]
c(b['area'] == 'ofis' and bt and bt[0]['area'] == 'ofis', '10.4 Ödenmiş sabit giderin alanı değişince hareketin alanı da değişti', (b.get('area'), bt, a.toasts_all()[-2:]))
if a.sheet_open(): a.sclick('[data-close]'); a.wait_closed()
a.go('takvim'); a.click(f'#v-takvim [data-bill="{b["id"]}"]'); a.sclick('#bDel'); time.sleep(0.5)
d = a.data(); left = [t for t in d['tx'] if 'Site aidatı' in t.get('note', '')]
c(not d['bills'] and left and 'billId' not in left[0], '10.5 Ödenmiş sabit gider silinince geçmiş ödeme hareket olarak kalıyor', (d['bills'], left, a.toasts_all()[-2:]))
if a.sheet_open(): a.sclick('[data-close]'); a.wait_closed()

# ===== 11. Gider ekle (Genel) → her yerde =====
a.go('ozet'); a.act('newExp'); a.pick('ev'); a.pick('Market'); a.keypad('750'); a.sclick('#amtOk'); a.sclick(f'[data-day="{TODAY}"]') if pg.locator(f'#sheetBody [data-day="{TODAY}"]').count() else None
if pg.locator('#sheetBody #fSave').count(): a.sclick('#fSave')
a.wait_closed(); mk = [t for t in a.data()['tx'] if t['cat'] == 'Market']
c(mk and mk[0]['amount'] == 750 and mk[0]['area'] == 'ev', '11.1 Gider kaydedildi', mk)
oz = num(a.text('#v-ozet')); wk = pg.eval_on_selector('#v-ozet .card[data-acc="wk"]', 'e=>e.textContent'); c('Market' in wk, '11.2 Genel → Haftalık halkada Market', wk[:200])
a.go('rapor'); c('750' in num(a.text('#v-rapor')), '11.3 Raporlarda ev ödemesi')

# ===== 12. Takvim bildirim kartı (Android) =====
a.go('takvim'); nt = a.text('#v-takvim .notif')
c('desteklemiyor' not in nt and '09:00' in nt, '12.1 Android bildirim kartı doğru bilgi veriyor', nt)

fails = a.finish()
sys.exit(1 if fails else 0)
