"""Bağlantı testi 2: danışman komisyonu, abonelik numarası, Aşil bekleyen ödemeler, limit, gelir, alan süzgeci."""
import sys, time, re, datetime
sys.path.insert(0, __import__('os').path.dirname(__file__))
from links_lib import App
T = datetime.date.today(); TODAY = T.isoformat(); D3 = (T + datetime.timedelta(days=3)).isoformat()
BILL_DAY = 20 if T.day < 20 else 28
seed = {'tx': [], 'bills': [{'id': 'belk', 'name': 'Elektrik', 'area': 'ev', 'cat': 'Elektrik', 'amount': 0, 'day': BILL_DAY, 'kind': 'i', 'paid': {}, 'since': TODAY}],
        'plans': [{'id': 'pkom', 'dir': 'in', 'area': 'ofis', 'title': 'Satış komisyonu · Ali', 'cat': 'Komisyon', 'amount': 40000, 'date': D3, 'done': None, 'since': TODAY, 'dan': 'Ali', 'danPay': 50}],
        'cfgs': [{'id': 'cfg-team', 'list': ['Ali']}, {'id': 'cfg-limits', 'limits': {'ev': 500, 'ofis': 0}}]}
a = App(sys.argv[1] if len(sys.argv) > 1 else '/tmp/e2e_root', seed=seed); pg = a.page; c = a.check
num = lambda s: s.replace(' ', ' ').replace('\xa0', ' ')
tc = lambda sel: num(pg.eval_on_selector(sel, 'e=>e.textContent'))

# --- Danışman: vadeli komisyon → bekleyen; tahsil → kazanç ve hakediş
a.go('danisman'); dv = tc('#v-danisman')
c('Ali' in dv and '40.000' in dv, 'D.1 Vadeli komisyon Danışmanlar ekranında bekleyen olarak görünüyor', dv[:300])
a.go('takvim'); a.click('#v-takvim [data-evdo="plan|pkom|' + D3[:7] + '"]'); time.sleep(0.6)
tx = [t for t in a.data()['tx'] if t.get('planId') == 'pkom']
c(tx and tx[0]['type'] == 'gelir' and tx[0].get('dan') == 'Ali' and tx[0].get('danPay') == 50, 'D.2 Tahsil edilince danışman ve pay oranı gelire taşındı', tx)
a.go('danisman'); dv = tc('#v-danisman')
c('20.000' in dv, 'D.3 Danışmanlar: Ali için %50 hakediş (20.000) görünüyor', dv[:400])
a.go('ozet'); c('40.000 gelir' in tc('#v-ozet'), 'D.4 Genel aylık gelire eklendi')
a.go('rapor'); c('40.000' in tc('#v-rapor'), 'D.5 Raporlarda gelir')

# --- Abonelik numarası: panelden gir → takvim, sabit gider kartı, fatura girişi
a.go('abone'); a.click('#v-abone [data-sub="belk"]')
a.sclick('[data-prov="Osmangazi Elektrik"]'); pg.fill('#sheetBody #noIn', '4455667788'); time.sleep(0.2); a.sclick('#subOk'); a.wait_closed()
b = a.data()['bills'][0]; c(b.get('subNo') == '4455667788' and b.get('provider') == 'Osmangazi Elektrik', 'A.1 Abone numarası kaydedildi', b)
a.go('takvim'); c('4455667788' in tc('#v-takvim'), 'A.2 Takvim → Sabit giderler satırında abone no')
a.go('ozet'); c('4455667788' in tc('#v-ozet'), 'A.3 Genel → Sabit giderler kartında abone no')
a.go('takvim'); a.click('#v-takvim [data-pay="belk"]'); time.sleep(0.4)
c('4455667788' in tc('#sheetBody'), 'A.4 Fatura girişinde abone no ve kopyala düğmesi')
a.sclick('[data-close]'); a.wait_closed()
a.go('veri'); c('1 abone no' in tc('#v-veri'), 'A.5 Ayarlar → Abonelikler kartında sayı güncel', tc('#v-veri')[:200])

# --- Limit: ev limiti 500, 750 market → uyarı
a.go('ozet'); a.act('newExp'); a.pick('ev'); a.pick('Market'); a.keypad('750'); a.sclick('#amtOk')
if pg.locator(f'#sheetBody [data-day="{TODAY}"]').count(): a.sclick(f'[data-day="{TODAY}"]')
if pg.locator('#sheetBody #fSave').count(): a.sclick('#fSave')
a.wait_closed(); time.sleep(0.3)
c(any('limit' in t.lower() for t in a.toasts_all()), 'L.1 Limit aşımı kayıt sırasında uyarılıyor', a.toasts_all()[-2:])
lim = tc('#v-ozet'); c('750' in lim and '500' in lim, 'L.2 Genel → Limit kartında harcama/limit görünüyor', '')

# --- Alan süzgeci tutarlılığı
a.go('hareketler'); a.click('#v-hareketler [data-area="ofis"]')
hv = tc('#v-hareketler .m-only'); c('Market' not in hv and 'Komisyon' in hv, 'F.1 Hareketler ofis süzgeci: ev gideri gizli, ofis geliri görünüyor', hv[:200])
a.go('ozet'); oz = tc('#v-ozet'); c('Market' not in tc('#v-ozet .card[data-acc="wk"]'), 'F.2 Genel ofis süzgecinde ev harcaması haftalık halkada yok')
a.click('#v-ozet [data-area="all"]')

# --- Aşil: bekleyen ödemeler ve tahsilatlar
a.go('ozet'); a.click('[data-act="asilTalk"]'); pg.wait_for_selector('#voice-message')
def ask(q):
    n = pg.eval_on_selector_all('#asil-voice-root .voice-assistant', 'a=>a.length')
    pg.fill('#voice-message', q); pg.click('#asil-voice-root .voice-compose button')
    pg.wait_for_function('n=>document.querySelectorAll("#asil-voice-root .voice-assistant").length>n', arg=n, timeout=10000); time.sleep(0.1)
    return pg.eval_on_selector('#asil-voice-root .voice-assistant:last-of-type', 'e=>e.textContent')
r = ask('Bekleyen ödemeler neler?'); print('   Aşil:', r[:200])
c('Elektrik' in r or 'bekleyen' in r.lower(), 'S.1 Aşil bekleyen ödemeleri takvimden okuyor', r)
r = ask('Bu ay ne kadar harcadım?'); print('   Aşil:', r[:200])
c('750' in num(r), 'S.2 Aşil bu ayki harcamayı hareketlerden okuyor', r)

fails = a.finish(); sys.exit(1 if fails else 0)
