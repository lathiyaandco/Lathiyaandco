#!/usr/bin/env bash
# Usage: ./optimize-hero.sh /path/to/hero-original.jpg
# Resizes to max 1920px wide and compresses to a web-friendly JPEG at images/hero.jpg
set -euo pipefail

SRC="${1:-}"
if [[ -z "$SRC" || ! -f "$SRC" ]]; then
  echo "Usage: $0 /path/to/hero-original.jpg" >&2
  exit 1
fi

mkdir -p images
DEST="images/hero.jpg"

# sips: cap the longest edge at 1920px, then re-encode as JPEG at ~72% quality.
cp "$SRC" "$DEST.tmp.jpg"
sips --resampleWidth 1920 "$DEST.tmp.jpg" >/dev/null
sips -s format jpeg -s formatOptions 72 "$DEST.tmp.jpg" --out "$DEST" >/dev/null
rm -f "$DEST.tmp.jpg"

BYTES=$(stat -f%z "$DEST")
KB=$(( BYTES / 1024 ))
echo "Wrote $DEST (${KB} KB)"
if (( KB > 400 )); then
  echo "Note: still >400KB. Lower the quality (e.g. formatOptions 60) if needed." >&2
fi
