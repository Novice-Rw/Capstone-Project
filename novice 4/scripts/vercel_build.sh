#!/usr/bin/env bash
# Novice — CPR-AI Coach
# GNU General Public License v3.0
# Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University
#
# scripts/vercel_build.sh
# ───────────────────────
# Called by vercel.json's buildCommand.
# Flutter is cloned to /tmp/flutter by vercel.json's installCommand.
#
# Config injection strategy:
#   Credentials are injected into build/web/index.html AFTER flutter build web
#   via the Python block below. The source web/index.html may already contain
#   hardcoded values (for local dev convenience) — this script strips and
#   re-injects from Vercel env vars so the production build always uses the
#   values set in the Vercel dashboard, never whatever was committed to source.
#
# Required Vercel environment variables (Settings → Environment Variables):
#   SUPABASE_URL      — e.g. https://xyzxyz.supabase.co
#   SUPABASE_ANON_KEY — your project's anon/public key

set -euo pipefail

FLUTTER="/tmp/flutter/bin/flutter"

# ── Validate required env vars BEFORE building ──────────────────────────────
# Fail fast with a clear message rather than silently producing a broken build.
if [[ -z "${SUPABASE_URL:-}" ]]; then
  echo "[vercel_build] ✗ SUPABASE_URL is not set in Vercel Environment Variables."
  echo "  Go to: Vercel dashboard → novice → Settings → Environment Variables"
  exit 1
fi
if [[ -z "${SUPABASE_ANON_KEY:-}" ]]; then
  echo "[vercel_build] ✗ SUPABASE_ANON_KEY is not set in Vercel Environment Variables."
  echo "  Go to: Vercel dashboard → novice → Settings → Environment Variables"
  exit 1
fi

echo "[vercel_build] ✓ Env vars present."
echo "[vercel_build] SUPABASE_URL = ${SUPABASE_URL:0:30}..."

# ── Build ────────────────────────────────────────────────────────────────────
echo "[vercel_build] Flutter version:"
"$FLUTTER" --version

echo "[vercel_build] pub get..."
"$FLUTTER" pub get

# The training app no longer owns the site root. It is served from /app/ so
# the new front end can sit at / — which also lets the two carry different
# cross-origin headers (see vercel.json): the app needs COEP require-corp for
# SharedArrayBuffer, and that same header would block the site's webfonts.
# ── Guard: nothing compiled may live in web/ ─────────────────────────────
# web/ is Flutter's SOURCE directory and its contents are copied verbatim
# over the compiled output. A main.dart.js left there — ours was from 26
# June — silently replaces the bundle dart2js just produced, so every Dart
# change is discarded while the build still reports success. Production ran
# that stale bundle for months: the removed participant gate was still live
# because the code removing it never shipped.
for stale in main.dart.js main.dart.js.map flutter.js flutter_bootstrap.js \
             flutter_service_worker.js version.json canvaskit assets; do
  if [[ -e "web/$stale" ]]; then
    echo "[vercel_build] removing stale build artifact web/$stale"
    rm -rf "web/$stale"
  fi
done

echo "[vercel_build] Building release web under /app/ ..."
# --pwa-strategy=none: the generated service worker cached main.dart.js and
# went on serving it after later deploys, so returning visitors ran a stale
# bundle indefinitely while the origin served the current one. Pose inference
# is a hosted call, so the app has no useful offline mode to cache for.
# web/index.html carries a kill switch that evicts workers already installed
# in people's browsers.
"$FLUTTER" build web \
  --release \
  --pwa-strategy=none \
  --no-tree-shake-icons \
  --base-href /app/

# ── Assert the bundle is actually ours ───────────────────────────────────
# A sentinel that exists only in current source. If it is missing, the build
# output is not what we just compiled, and shipping it would quietly restore
# whatever the stale bundle contained. Fail loudly instead.
SENTINEL='novice_device_id_v1'
if ! grep -qF "$SENTINEL" build/web/main.dart.js 2>/dev/null; then
  echo "[vercel_build] ✗ build/web/main.dart.js does not contain '$SENTINEL'."
  echo "[vercel_build]   The compiled bundle is stale or was overwritten."
  echo "[vercel_build]   Check for compiled files committed under web/."
  exit 1
fi
echo "[vercel_build] bundle sentinel OK"

# ── Remove the service-worker registration ───────────────────────────────
# --pwa-strategy=none above does not do this on Flutter 3.29.3 — the
# generated flutter_bootstrap.js still registers a worker. See the script
# header for why that worker had to go.
python3 scripts/strip_service_worker.py build/web

# ── Assert the coaching clips shipped ────────────────────────────────────
# web/audio/ is source, copied over the compiled output like the rest of
# web/. Kinyarwanda has no synthesis fallback, so a missing clip set is a
# language silently unavailable rather than a degraded one.
for lang in en rw; do
  count=$(ls build/web/audio/$lang/*.mp3 2>/dev/null | wc -l | tr -d ' ')
  if [[ "$count" -lt 21 ]]; then
    echo "[vercel_build] ✗ build/web/audio/$lang has $count clips, expected 21."
    echo "[vercel_build]   Run: python3 tools/prebake_cues.py --lang $lang"
    exit 1
  fi
  echo "[vercel_build] $lang coaching clips OK ($count)"
done

echo "[vercel_build] Flutter build complete."

# ── Inject window.__NOVICE_CONFIG__ into build/web/index.html ───────────────
# Strips any previously-injected block (idempotent) then re-injects from env.
python3 - <<PYEOF
import os, re, pathlib, sys

url = os.environ["SUPABASE_URL"]
key = os.environ["SUPABASE_ANON_KEY"]

path = pathlib.Path("build/web/index.html")
if not path.exists():
    print("[inject] ERROR: build/web/index.html not found — did flutter build web succeed?", file=sys.stderr)
    sys.exit(1)

html = path.read_text(encoding="utf-8")

# Strip any previously-injected block (handles both source-committed and
# previously-injected values — makes this script fully idempotent).
html = re.sub(
    r'<script>\s*window\.__NOVICE_CONFIG__\s*=\s*\{.*?\};\s*</script>',
    '',
    html,
    flags=re.DOTALL,
)

snippet = (
    f'<script>window.__NOVICE_CONFIG__={{'
    f'supabaseUrl:"{url}",'
    f'supabaseAnonKey:"{key}"'
    f'}};</script>'
)

if "</head>" not in html:
    print("[inject] ERROR: </head> not found in index.html — cannot inject config.", file=sys.stderr)
    sys.exit(1)

html = html.replace("</head>", snippet + "</head>", 1)
path.write_text(html, encoding="utf-8")

# Verify injection landed
if snippet in path.read_text(encoding="utf-8"):
    print(f"[inject] ✓ window.__NOVICE_CONFIG__ injected into build/web/index.html")
    print(f"[inject]   supabaseUrl     = {url[:30]}...")
    print(f"[inject]   supabaseAnonKey = {key[:20]}...")
else:
    print("[inject] ERROR: injection verification failed.", file=sys.stderr)
    sys.exit(1)
PYEOF

# ── Build the front end that now owns the site root ─────────────────────────
# Vite reads VITE_-prefixed vars at build time. Both are public by design; the
# anon key is only ever as safe as the row-level security behind it.
echo "[vercel_build] Building website..."
export VITE_SUPABASE_URL="$SUPABASE_URL"
export VITE_SUPABASE_ANON_KEY="$SUPABASE_ANON_KEY"

# Corepack picks up "packageManager" from website/package.json, so the build
# image's bundled pnpm does not decide whether our lockfileVersion 9 file is
# readable. If that fails for any reason we still want a site, so the install
# degrades rather than failing the whole deployment:
#   frozen pnpm  ->  unfrozen pnpm  ->  npm
# Only the first guarantees the exact dependency set, so it is tried first and
# the fallbacks are announced loudly in the log.
corepack enable >/dev/null 2>&1 || true

pushd website >/dev/null
  installed=0
  if command -v pnpm >/dev/null 2>&1; then
    echo "[vercel_build] pnpm $(pnpm --version 2>/dev/null || echo '?')"
    if pnpm install --frozen-lockfile; then
      installed=1
    else
      echo "[vercel_build] ⚠ frozen install failed — retrying without the lockfile"
      if pnpm install --no-frozen-lockfile; then
        installed=1
      fi
    fi
  fi
  if [[ "$installed" -eq 0 ]]; then
    echo "[vercel_build] ⚠ falling back to npm"
    npm install --no-audit --no-fund
  fi

  if command -v pnpm >/dev/null 2>&1 && [[ -d node_modules/.pnpm ]]; then
    pnpm build
  else
    npm run build
  fi
popd >/dev/null

# ── Assemble one deployment out of the two builds ───────────────────────────
#   build/combined/        website  -> served at /
#   build/combined/app/    Flutter  -> served at /app/, keeps the CPR engine
echo "[vercel_build] Assembling combined output..."
rm -rf build/combined
mkdir -p build/combined
cp -R website/dist/. build/combined/
mkdir -p build/combined/app
cp -R build/web/.    build/combined/app/

# Fail loudly rather than deploying half a site.
test -f build/combined/index.html     || { echo "[vercel_build] ✗ website index.html missing"; exit 1; }
test -f build/combined/app/index.html || { echo "[vercel_build] ✗ app index.html missing";     exit 1; }
grep -q 'base href="/app/"' build/combined/app/index.html \
  || { echo "[vercel_build] ✗ app base href was not rewritten to /app/"; exit 1; }

echo "[vercel_build] Done. Deployment output: build/combined/"
echo "[vercel_build]   /      -> website"
echo "[vercel_build]   /app/  -> CPR training app"