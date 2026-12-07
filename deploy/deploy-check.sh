#!/usr/bin/env bash
# Sanity-check the production build in dist/ before deploying.
# Usage: bash deploy/deploy-check.sh [dist-dir]
set -u
DIST="${1:-dist}"
fail=0

ok()   { echo "OK   $1"; }
miss() { echo "MISS $1"; fail=1; }
bad()  { echo "FAIL $1"; fail=1; }
warn() { echo "WARN $1"; }

for f in index.html manifest.webmanifest _headers _redirects favicon.svg og-card.svg; do
  if [ -s "$DIST/$f" ]; then ok "$DIST/$f"; else miss "$DIST/$f"; fi
done

# Thai-first page shell
if [ -f "$DIST/index.html" ]; then
  if grep -q '<html lang="th"' "$DIST/index.html"; then ok "index.html is Thai-first (lang=\"th\")"; else bad "index.html missing lang=\"th\""; fi
fi

# Social preview graphic: a 1200x630 SVG
if [ -f "$DIST/og-card.svg" ]; then
  if grep -q '<svg' "$DIST/og-card.svg" \
    && grep -q 'width="1200"' "$DIST/og-card.svg" \
    && grep -q 'height="630"' "$DIST/og-card.svg"; then
    ok "og-card.svg is a 1200x630 SVG"
  else
    bad "og-card.svg is not a 1200x630 SVG"
  fi
fi
# Raster copy for LINE / Facebook link previews (they do not render SVG)
if [ -s "$DIST/og-card.png" ]; then ok "$DIST/og-card.png"; else warn "$DIST/og-card.png missing (LINE/Facebook previews need a PNG)"; fi

# Web app manifest must be valid JSON
if [ -f "$DIST/manifest.webmanifest" ] && command -v node >/dev/null 2>&1; then
  if node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$DIST/manifest.webmanifest" 2>/dev/null; then
    ok "manifest.webmanifest is valid JSON"
  else
    bad "manifest.webmanifest is not valid JSON"
  fi
fi

if [ -d "$DIST/assets" ]; then
  kb=$(du -sk "$DIST/assets" | cut -f1)
  echo "assets size: $kb KB"
  if [ "$kb" -gt 3072 ]; then bad "bundle larger than 3 MB"; fi
else
  miss "$DIST/assets"
fi

if [ "$fail" -eq 0 ]; then echo "All checks passed."; else echo "Checks failed."; fi
exit "$fail"
