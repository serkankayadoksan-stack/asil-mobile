#!/usr/bin/env bash
# Vosk Türkçe küçük modeli (Apache 2.0, ~35 MB) eklentinin assets klasörüne indirir. GitHub derlemesinde otomatik çalışır.
set -euo pipefail
HEDEF="plugins/asil-telefon/android/src/main/assets/model-tr"
URL="https://alphacephei.com/vosk/models/vosk-model-small-tr-0.3.zip"
if [ -f "$HEDEF/uuid" ]; then echo "Model zaten var: $HEDEF"; exit 0; fi
TMP="$(mktemp -d)"
curl -fL --retry 3 -o "$TMP/model.zip" "$URL"
unzip -q "$TMP/model.zip" -d "$TMP"
rm -rf "$HEDEF"; mkdir -p "$(dirname "$HEDEF")"
mv "$TMP/vosk-model-small-tr-0.3" "$HEDEF"
# Vosk StorageService, modeli ilk açılışta açarken sürüm kontrolü için 'uuid' dosyası bekler
echo "vosk-model-small-tr-0.3-$(date +%Y%m%d)" > "$HEDEF/uuid"
sha256sum "$TMP/model.zip" | tee "$HEDEF/KAYNAK_SHA256.txt"
echo "$URL" >> "$HEDEF/KAYNAK_SHA256.txt"
rm -rf "$TMP"
du -sh "$HEDEF"
