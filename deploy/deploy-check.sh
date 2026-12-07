#!/usr/bin/env bash
# Sanity-check the production build in dist/ before deploying.
set -u
DIST="${1:-dist}"
fail=0
for f in index.html manifest.webmanifest _headers _redirects favicon.svg; do
  if [ -f "$DIST/$f" ]; then echo "OK   $DIST/$f"; else echo "MISS $DIST/$f"; fail=1; fi
done
if [ -d "$DIST/assets" ]; then
  kb=$(du -sk "$DIST/assets" | cut -f1)
  echo "assets size: $kb KB"
  if [ "$kb" -gt 3072 ]; then echo "WARN bundle larger than 3 MB"; fail=1; fi
else
  echo "MISS $DIST/assets"; fail=1
fi
if [ "$fail" -eq 0 ]; then echo "All checks passed."; else echo "Checks failed."; fi
exit "$fail"
