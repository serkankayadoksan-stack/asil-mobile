#!/bin/sh
# Kullanım: sh tests/run-browser.sh   (Python 3 + playwright + Google Chrome gerekir)
# Eksik görseller yerine boş dosya konur; bu bir Android mikrofon testi değildir.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; DEST="${TMPDIR:-/tmp}/eon_e2e_root"
rm -rf "$DEST"; cp -r "$ROOT/app/src/main/assets/finance" "$DEST"
python3 - "$ROOT" "$DEST" <<'PY'
import json,sys,os
src,dest=sys.argv[1],sys.argv[2]
for a in json.load(open(os.path.join(src,'omitted-assets.json')))['assets']:
    p=a['path']
    if p.startswith('assets/finance/'):
        f=os.path.join(dest,p[len('assets/finance/'):]); os.makedirs(os.path.dirname(f),exist_ok=True)
        if not os.path.exists(f): open(f,'wb').write(b'\0')
PY
python3 "$ROOT/tests/browser_23_10_4.py" "$DEST"
