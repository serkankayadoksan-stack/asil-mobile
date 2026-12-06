"""Eon Finans 23.10.4 tarayıcı doğrulaması (Playwright + sistem Chrome). Gerçek Android mikrofon testi değildir."""
import sys, json, threading, functools, re, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(sys.argv[1]).resolve()
CSP = ("default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob: ; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data: blob:; connect-src 'self' blob: ; worker-src 'self' blob: ; media-src 'self' blob:; "
       "object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'")
TYPES = {'.mjs': 'text/javascript', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp'}
api_calls = []

class H(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def guess_type(self, path):
        for k, v in TYPES.items():
            if str(path).endswith(k): return v
        return super().guess_type(path)
    def end_headers(self):
        self.send_header('Content-Security-Policy', CSP); self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_GET(self):
        if self.path.startswith('/api'): api_calls.append(self.path)
        return super().do_GET()

srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
ORIGIN = f'http://127.0.0.1:{srv.server_address[1]}'

INIT = r"""
if (location.hostname === '127.0.0.1') {
  window.__exports=[]; window.__reminders=[]; window.__starts=[]; window.recogs=[]; window.liveMic=0; window.terminated=0; window.syntheses=0;
  window.EonFinanceFiles={postMessage:m=>window.__exports.push(JSON.parse(m))};
  window.EonFinanceReminders={postMessage:m=>window.__reminders.push(JSON.parse(m))};
  let voiceID=null;
  const fire=(id,kind,other={})=>window.EonFinanceVoice.onmessage?.({data:JSON.stringify({id,kind,...other})});
  window.__fire=fire;
  window.EonFinanceVoice={onmessage:null,postMessage(raw){
    const m=JSON.parse(raw);const {id,action}=m;
    if(action==='start'){
      window.__starts.push(m);
      if(voiceID!==null)throw Error('duplicate start');
      voiceID=id;window.liveMic++;
      const end=()=>{if(voiceID!==id)return;voiceID=null;window.liveMic--;fire(id,'end');};
      window.recogs.push({id,begin:()=>fire(id,'begin'),speechEnd:()=>fire(id,'speechEnd'),emit:(text,final=true,conf)=>fire(id,'result',conf===undefined?{text,final}:{text,final,conf}),error:e=>fire(id,'error',{error:e}),naturalEnd:end});
      setTimeout(()=>fire(id,'start'),10);
    } else if(voiceID===id) setTimeout(()=>window.recogs.at(-1).naturalEnd(),80);
  }};
  const W=window.Worker;
  window.Worker=class{constructor(url,opt){if(!/supertonic-worker\.mjs|m1-offline-worker\.mjs/.test(String(url)))return new W(url,opt);}
    postMessage(m){setTimeout(()=>{if(m.tip==='hazirla'){this.onmessage?.({data:{id:m.id,tip:'tamam',saglayici:'wasm',ornekHizi:22050,rtf:0.5}});}
      else if(m.tip==='sentez'){window.syntheses++;this.onmessage?.({data:{id:m.id,tip:'tamam',ornekler:Float32Array.from({length:2205},(_,i)=>Math.sin(i/10)*.1),ornekHizi:22050}});}},20);}
    terminate(){window.terminated++;}};
}
"""

results = []
def ok(name): results.append(('PASS', name)); print('PASS', name, flush=True)
def check(cond, name, info=''):
    if not cond:
        print('FAIL', name, info, flush=True); results.append(('FAIL', name)); return False
    ok(name); return True

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--autoplay-policy=no-user-gesture-required'])
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    ctx.add_init_script(INIT)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(ORIGIN + '/', wait_until='domcontentloaded')
    page.wait_for_function("()=>window.EonAsil&&!document.querySelector('.app-intro')&&!document.querySelector('.app')?.inert", timeout=20000)
    panel = '#asil-voice-root'; log = panel + ' .voice-conversation'
    page.click('[data-act=asilTalk]'); page.wait_for_selector('#voice-message')
    def last(): return page.eval_on_selector(log + ' p.voice-assistant:last-of-type', 'e=>e.textContent')
    def send(s):
        n = page.eval_on_selector_all(log + ' p.voice-assistant', 'a=>a.length')
        page.fill('#voice-message', s); page.click(panel + ' .voice-compose button')
        page.wait_for_function('n=>document.querySelectorAll("#asil-voice-root .voice-conversation p.voice-assistant").length>n', arg=n, timeout=15000)
        time.sleep(0.05); return last()
    def read(): return page.evaluate("()=>JSON.parse(localStorage.getItem('denge.v2')||'{\"tx\":[],\"bills\":[],\"plans\":[],\"cfgs\":[]}')")
    def chips(): return page.eval_on_selector_all('[aria-label="Abonelik seçimi"] button', 'a=>a.map(b=>b.textContent)')
    def choose(label):
        page.wait_for_function('t=>[...document.querySelectorAll(\'[aria-label="Abonelik seçimi"] button\')].some(b=>b.textContent===t)', arg=label, timeout=8000)
        page.evaluate('t=>[...document.querySelectorAll(\'[aria-label="Abonelik seçimi"] button\')].find(b=>b.textContent===t).click()', label)
    def close_form():
        page.locator('#sheetBody [data-close]').click(); page.wait_for_function("()=>document.querySelector('#sheetWrap').hidden")

    # 6 — bağlamsız "Peki geçen ay?"
    r = send('Peki geçen ay?'); check('Hangi kalemi' in r, 'bağlamsız "Peki geçen ay?" → hangi kalem sorusu', r)
    # 15 — gizlilik cevabı
    r = send('Verilerim nerede saklanıyor?'); check('Android sürümünde' in r and 'Vercel' not in r, 'APK gizlilik cevabı doğru', r)
    # 1 — ödeme girişi abonelik modülüne takılmaz
    for s in ['Elektriğe 200 lira ödedim', 'Su faturası 300 lira', 'Elektrik faturası 450 lira geldi']:
        r = send(s)
        check(re.search('Kaydedeyim mi|ev için mi', r, re.I) and not re.search('sorgulayabiliyorum', r), f'ödeme girişi taslağa gider: "{s}"', r)
        send('taslağı iptal et')
    check(len(read()['tx']) == 0, 'onaysız hiçbir hareket yazılmadı')
    # Abonelik kaydı: Ev/Ofis sorusu, form onayı, varsayılan gün
    r = send('Doğalgaz abone numarasını sisteme kaydet'); check('ev için mi, ofis için mi' in r, 'Ev/Ofis sorusu', r)
    check('Vazgeç' in chips(), 'Vazgeç seçeneği var')
    choose('Ev'); page.wait_for_selector('#noIn', state='visible'); page.fill('#noIn', '00990123'); page.locator('#subOk').click()
    page.wait_for_function("()=>document.querySelector('#sheetWrap').hidden")
    gas = read()['bills'][0]
    check(gas['subNo'] == '00990123' and gas['area'] == 'ev' and gas['day'] == 20, 'form onayı ile kayıt, doğalgaz günü 20', gas)
    check('00990123' not in page.inner_text(log), 'numara sohbette görünmez')
    # 13 + 5 — tek kayıt olsa da alan sorulur, "ev olsun" cevabı anlaşılır
    r = send('Doğalgaz abone numarasını kaydet'); check('ev için mi' in r, 'tek kayıt varken de Ev/Ofis sorulur', r)
    send('ev olsun'); page.wait_for_selector('#noIn', state='visible')
    check('Ev · Doğalgaz' in page.inner_text(log), '"ev olsun" takip cevabı anlaşıldı')
    close_form(); check(read()['bills'][0]['subNo'] == '00990123', 'kapatılan form kaydetmez')
    # 2 + 4 + 5 — "abone umarız", internet, "iş yeri"
    r = send('abone umarız'); check('Hangi abonelik' in r and 'internet' in r, '"abone umarız" → hangi abonelik', r)
    check('İnternet' in chips() and 'Telefon' in chips(), 'İnternet ve Telefon seçenekleri', chips())
    r = send('internet'); check('İnternet aboneliği ev için mi' in r, 'sözlü "internet" cevabı', r)
    send('iş yeri'); page.wait_for_selector('#noIn', state='visible')
    check('Ofis · İnternet ve telefon' in page.inner_text(log), '"iş yeri" → ofis internet formu')
    close_form()
    # 5 — anlaşılmayan cevapta soru silinmez, "vazgeç" çalışır
    send('Abone numarasını kaydet')
    r = send('evet'); check('Anlayamadım' in r, 'anlaşılmayan takip cevabında soru yinelenir', r)
    r = send('vazgeç'); check('vazgeçtim' in r, '"vazgeç" bekleyen soruyu kapatır', r)
    # gerileme yok: sorgu + bağlamlı takip, sohbetteki numara
    r = send('Bu ay ev doğalgaz ne kadar?'); check('Ev · Doğalgaz' in r, 'abonelik sorgusu çalışır', r)
    r = send('Peki geçen ay?'); check('Ev · Doğalgaz' in r, 'bağlamlı "Peki geçen ay?" aynı aboneliği sorar', r)
    r = send('Ofis doğalgaz abone no 987654321 kaydet'); check('ev için mi' not in r, 'alan söylenince tekrar sorulmaz', r)
    page.wait_for_selector('#noIn', state='visible'); close_form()
    check('987654321' not in page.inner_text(log), 'sohbette söylenen numara gösterilmez')
    # 12 — abonelik soruları
    r = send('Su aboneliğim ne kadar?'); check('paylaşma' not in r, '"Su aboneliğim ne kadar" yanlış uyarı vermez', r); print('   →', r)
    r = send('Doğalgaz aboneliğini sil'); check('Numarayı sil' in r, 'silme isteği panele yönlendirir', r)
    r = send('Doğalgaz abone numarasını kaydetme'); check('kaydetmiyorum' in r, '"kaydetme" reddi', r)
    # 7 — hatırlatma özeti Android'e gider
    page.wait_for_function('()=>window.__reminders.length>0', timeout=8000)
    rem = page.evaluate('()=>window.__reminders.at(-1)')
    check(rem['v'] == 1 and any('Doğalgaz' in d['t'] for d in rem['days']), 'hatırlatma özeti Android köprüsüne gönderildi', json.dumps(rem, ensure_ascii=False)[:300])

    # ---- Sesli akış ----
    page.evaluate("()=>document.querySelectorAll('#asil-voice-root .voice-conversation > *').forEach(e=>e.remove())")
    page.click('#m1-setup-button')
    page.wait_for_function("()=>document.querySelector('#m1-setup-button')?.textContent==='M1 ses motoru hazır'", timeout=20000)
    page.click('#voice-session')
    wait_listen = lambda: page.wait_for_function("()=>document.querySelector('#asil-voice-root')?.dataset.turnPhase==='listening'&&window.liveMic===1", timeout=15000)
    wait_listen()
    def say(text, conf=0.95, final=True):
        page.evaluate('([t,c,f])=>{const r=recogs.at(-1);r.begin();r.emit(t,f,c);if(f)r.speechEnd();r.naturalEnd();}', [text, conf, final])
    def users(): return page.eval_on_selector_all('.voice-user', 'a=>a.length')
    # 3 — düşük güvenli tanıma doğrulatılır
    n = users(); say('abone umarız', 0.31)
    page.wait_for_function('n=>document.querySelectorAll(".voice-user").length>n', arg=n, timeout=10000); time.sleep(0.3)
    r = last(); check('tam duyamadım' in r and 'abone umarız' in r, 'düşük güvenli tanıma komut olarak çalışmaz, doğrulatılır', r)
    wait_listen(); n = users(); say('evet', 0.97)
    page.wait_for_function('n=>document.querySelectorAll(".voice-user").length>n', arg=n, timeout=10000); time.sleep(0.3)
    r = last(); check('Hangi abonelik' in r, '"evet" ile doğrulanan komut çalışır', r)
    wait_listen()
    st = page.evaluate('()=>window.__starts.at(-1)')
    check(st.get('grammar') == 'kind', 'takip sorusunda tanıyıcıya kelime listesi istenir', st)
    n = users(); say('vazgeç', 0.95)
    try: page.wait_for_function('n=>document.querySelectorAll(".voice-user").length>n', arg=n, timeout=10000); wait_listen()
    except Exception:
        print('DEBUG', page.evaluate("()=>({phase:document.querySelector('#asil-voice-root').dataset.turnPhase,mic:window.liveMic,starts:window.__starts.slice(-3),log:[...document.querySelectorAll('#asil-voice-root .voice-conversation p')].slice(-5).map(p=>p.className+': '+p.textContent),status:document.querySelector('#voice-state').textContent})")); raise
    check('grammar' not in page.evaluate('()=>window.__starts.at(-1)'), 'soru kapanınca kelime listesi kalkar')
    # 11 — belirsiz "evet" oturumu kapatmaz
    n = users(); say('Bugün ev market 500 lira harcadım', 0.95)
    page.wait_for_function('n=>document.querySelectorAll(".voice-user").length>n', arg=n, timeout=10000); time.sleep(0.3)
    r = last(); check('Kaydedeyim mi' in r, 'sesli taslak', r)
    wait_listen()
    page.evaluate("()=>{const r=recogs.at(-1);r.begin();r.emit('evet',false,0.4);r.error('uncertain');r.naturalEnd();}")
    page.wait_for_function("()=>[...document.querySelectorAll('.voice-assistant')].at(-1)?.textContent.includes('Emin olamadım')", timeout=10000)
    check(page.get_attribute('#voice-session', 'aria-pressed') == 'true', 'belirsiz "evet" sesli oturumu kapatmaz')
    check(len(read()['tx']) == 0, 'belirsiz "evet" kayıt yazmaz')
    choose('Evet')
    page.wait_for_function("()=>JSON.parse(localStorage.getItem('denge.v2')).tx.length===1", timeout=10000)
    check(read()['tx'][0]['amount'] == 500, '"Evet" seçimi ile tek kayıt yazıldı')
    # 6 — kesintide model kapatılmaz
    wait_listen(); page.focus('#voice-message'); time.sleep(0.5)
    check(page.evaluate('()=>window.terminated') == 0, 'konuşma/oturum kesintisinde M1 işçisi kapatılmadı', page.evaluate('()=>window.terminated'))
    check(not errors, 'sayfa hatası yok', errors)
    check(not api_calls, 'ağ/API isteği yok', api_calls)
    browser.close()
srv.shutdown()
fails = [n for s, n in results if s == 'FAIL']
print(f"\n{len(results)-len(fails)}/{len(results)} geçti")
sys.exit(1 if fails else 0)
