#!/usr/bin/env bash
# Builds the paper PDF from the generated markdown.
# Usage: scripts/build-paper-pdf.sh [output-dir]   (default: paper/)
# Needs pandoc and Chrome. Run scripts/build-paper.js first.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/paper}"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"

CHROME_BIN="${CHROME:-}"
for c in google-chrome google-chrome-stable chromium chromium-browser "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
  if [ -z "$CHROME_BIN" ] && command -v "$c" >/dev/null 2>&1; then CHROME_BIN="$c"; fi
done
[ -n "$CHROME_BIN" ] || { echo "Chrome not found. Set CHROME=/path/to/chrome"; exit 1; }

TMP="$(mktemp -d)"
pandoc "$ROOT/paper/The_Hidden_Curriculum.md" -s --embed-resources -c "$ROOT/paper/paper.css" \
  --metadata lang=en -o "$TMP/paper.html"
"$CHROME_BIN" --headless=new --no-sandbox --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="$OUT/The_Hidden_Curriculum.pdf" "file://$TMP/paper.html" >/dev/null 2>&1
rm -rf "$TMP"
[ -s "$OUT/The_Hidden_Curriculum.pdf" ] || { echo "PDF was not produced"; exit 1; }
echo "Built $OUT/The_Hidden_Curriculum.pdf"
