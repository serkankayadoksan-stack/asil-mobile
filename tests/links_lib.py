"""Eon Finans ekranlar arası bağlantı testleri için ortak yardımcılar (Playwright + Chrome)."""
import json, threading, functools, time, re, sys
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

TYPES = {'.mjs': 'text/javascript', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp'}

class H(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def guess_type(self, path):
        for k, v in TYPES.items():
            if str(path).endswith(k): return v
        return super().guess_type(path)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()

INIT = r"""
if (location.hostname === '127.0.0.1') {
  window.__reminders=[]; window.__exports=[];
  window.EonFinanceReminders={postMessage:m=>window.__reminders.push(JSON.parse(m))};
  window.EonFinanceFiles={postMessage:m=>window.__exports.push(JSON.parse(m))};
  window.EonFinanceVoice={onmessage:null,postMessage(){}};
}
"""

class App:
    def __init__(self, root, seed=None):
        self.srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(root)))
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.origin = f'http://127.0.0.1:{self.srv.server_address[1]}'
        self.p = sync_playwright().start()
        self.b = self.p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        self.ctx = self.b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
        init = INIT + (f"\nif(location.hostname==='127.0.0.1'&&!sessionStorage.getItem('seeded')){{localStorage.setItem('denge.v2',{json.dumps(json.dumps(seed))});sessionStorage.setItem('seeded','1');}}" if seed else '')
        self.ctx.add_init_script(init)
        self.page = self.ctx.new_page()
        self.errors = []
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.toasts = []
        self.page.goto(self.origin + '/', wait_until='domcontentloaded')
        self.page.wait_for_function("()=>!document.querySelector('.app-intro')&&!document.querySelector('.app')?.inert", timeout=20000)
        self.page.evaluate("()=>{const t=document.getElementById('toast');if(t){new MutationObserver(()=>{const s=t.textContent.trim();if(s)(window.__toasts=window.__toasts||[]).push(s)}).observe(t,{childList:true,subtree:true,characterData:true})}}")
        self.results = []

    # ---- genel
    def go(self, view):
        self.page.evaluate(f"location.hash='{view}'"); time.sleep(0.35)
    def text(self, sel):
        return self.page.inner_text(sel)
    def data(self):
        return self.page.evaluate("()=>JSON.parse(localStorage.getItem('denge.v2')||'{\"tx\":[],\"bills\":[],\"plans\":[],\"cfgs\":[]}')")
    def toasts_all(self):
        return self.page.evaluate("()=>window.__toasts||[]")
    def sheet_open(self):
        return not self.page.evaluate("()=>document.querySelector('#sheetWrap').hidden")
    def wait_closed(self, timeout=6000):
        self.page.wait_for_function("()=>document.querySelector('#sheetWrap').hidden", timeout=timeout); time.sleep(0.3)
    def click(self, sel, nth=0):
        loc = self.page.locator(sel).nth(nth); loc.wait_for(state='visible', timeout=6000); loc.click(); time.sleep(0.45)
    def sclick(self, sel):
        """Açık formun (sheet) içinde tıkla."""
        self.click('#sheetBody ' + sel)
    def pick(self, v):
        self.sclick(f'[data-pick="{v}"]')
    def keypad(self, amount):
        for ch in str(amount):
            self.sclick(f'[data-k="{ch}"]')
    def act(self, name):
        self.click(f'[data-act="{name}"]')

    # ---- doğrulama
    def check(self, cond, name, info=''):
        st = 'PASS' if cond else 'FAIL'
        self.results.append((st, name, info)); print(st, name, ('' if cond else str(info)[:400]), flush=True)
        return cond
    def finish(self):
        fails = [r for r in self.results if r[0] == 'FAIL']
        print(f"\n{len(self.results)-len(fails)}/{len(self.results)} geçti; sayfa hataları: {self.errors}")
        self.b.close(); self.p.stop(); self.srv.shutdown()
        return fails
