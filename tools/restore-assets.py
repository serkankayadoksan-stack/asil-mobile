#!/usr/bin/env python3
"""Restore only listed binary build assets from an already-downloaded, exact APK."""
from pathlib import Path, PurePosixPath
import hashlib, json, sys, zipfile
if len(sys.argv) != 2:
    raise SystemExit("Kullanım: python3 tools/restore-assets.py <23.10.3 APK yolu>")
root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "omitted-assets.json").read_text(encoding="utf-8"))
apk = Path(sys.argv[1])
def sha(data): return hashlib.sha256(data).hexdigest()
with apk.open("rb") as fh:
    proof=hashlib.file_digest(fh,"sha256").hexdigest()
if proof != manifest["apk_sha256"]:
    raise SystemExit("APK özeti eşleşmiyor; hiçbir dosya yazılmadı.")
source = root / "app" / "src" / "main"
with zipfile.ZipFile(apk) as z:
    pending = []
    for item in manifest["assets"]:
        name = PurePosixPath(item["path"])
        if not name.parts or name.parts[0] != "assets" or name.is_absolute() or ".." in name.parts:
            raise SystemExit("Geçersiz kaynak yolu.")
        destination = (source / name).resolve()
        if not destination.is_relative_to(source.resolve()):
            raise SystemExit("Yol paket dışına çıkıyor.")
        data = z.read(name.as_posix())
        if len(data)!=item["size"] or sha(data)!=item["sha256"]:
            raise SystemExit(f"Dosya özeti eşleşmiyor: {name}")
        if destination.exists() and destination.read_bytes() != data:
            raise SystemExit(f"Mevcut farklı dosya korunuyor: {name}")
        pending.append((destination,data))
    for destination,data in pending:
        destination.parent.mkdir(parents=True,exist_ok=True)
        if not destination.exists():
            destination.write_bytes(data)
print(f"{len(pending)} ikili varlık doğrulandı.")
