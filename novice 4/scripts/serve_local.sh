#!/usr/bin/env bash
# Serve both halves the way Vercel does, so local testing means something.
#
# WHY THIS EXISTS
#   Production is two apps on one origin: the React site at / and the Flutter
#   bundle at /app/ (see vercel.json). Serving either one alone gives you an
#   app that half works in ways that look like bugs:
#
#     • `python3 -m http.server` in build/web  → the Flutter app boots, then
#       navigates to /hub and 404s, because /hub is a React route and nothing
#       is serving the site.
#     • Either one alone → no SPA fallback, so every deep link 404s on reload.
#
#   This script builds both, lays them out at the paths they expect, and
#   serves them with the same rewrites vercel.json declares.
#
# Usage:
#   bash scripts/serve_local.sh            # build both, then serve
#   bash scripts/serve_local.sh --no-build # serve what is already built
#   PORT=9000 bash scripts/serve_local.sh
set -euo pipefail

cd "$(dirname "$0")/.."
PORT="${PORT:-8080}"
ROOT="${TMPDIR:-/tmp}/novice-local"

if [[ "${1:-}" != "--no-build" ]]; then
  echo "[serve_local] building the Flutter bundle for /app/ ..."
  flutter build web --release --pwa-strategy=none --no-tree-shake-icons \
    --base-href /app/
  # --pwa-strategy=none does not actually remove the registration on Flutter
  # 3.29.3. Skipping this leaves a service worker installed on localhost that
  # caches main.dart.js and serves it back after later builds — the same trap
  # that had production on a months-old bundle, just on your machine.
  python3 scripts/strip_service_worker.py build/web

  echo "[serve_local] building the site ..."
  ( cd website && pnpm build )
fi

rm -rf "$ROOT"
mkdir -p "$ROOT"
cp -R website/dist/. "$ROOT"/
mkdir -p "$ROOT/app"
cp -R build/web/. "$ROOT/app"/

echo "[serve_local] serving $ROOT on http://127.0.0.1:$PORT"
echo "[serve_local]   /          the site and every dashboard"
echo "[serve_local]   /app/      the CPR session engine"
echo "[serve_local]   /hub       trainee hub (needs a signed-in account)"
echo "[serve_local]   /app/consent?course=cpr   straight into a session"
echo

ROOT="$ROOT" PORT="$PORT" python3 - <<'PY'
import os, functools, http.server, socketserver, posixpath

ROOT = os.environ["ROOT"]
PORT = int(os.environ["PORT"])

class Handler(http.server.SimpleHTTPRequestHandler):
    """Mirrors the rewrites and headers in vercel.json.

    Two rewrites: anything under /app/ that is not a real file falls back to
    /app/index.html, and anything else that is not a real file falls back to
    /index.html. Without them a reload on /hub or /app/results/123 is a 404,
    which is a property of the server and not of the app.
    """

    def translate_path(self, path):
        return super().translate_path(path)

    def send_head(self):
        rel = posixpath.normpath(self.path.split("?", 1)[0].split("#", 1)[0]).lstrip("/")
        full = os.path.join(ROOT, rel)
        if rel and not os.path.exists(full):
            self.path = "/app/index.html" if rel.startswith("app/") else "/index.html"
        return super().send_head()

    def end_headers(self):
        # The session engine needs cross-origin isolation for the pose graph's
        # SharedArrayBuffer, and it is scoped to /app/ in production because
        # require-corp on the site would block its own CDN fonts.
        if self.path.startswith("/app"):
            self.send_header("Cross-Origin-Opener-Policy", "same-origin")
            self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
            self.send_header("Cross-Origin-Resource-Policy", "cross-origin")
        super().end_headers()

    def log_message(self, fmt, *args):
        # The default log prints one line per request, and a session start
        # fetches 21 clips at once. Errors only.
        if not str(args[1] if len(args) > 1 else "").startswith("2"):
            super().log_message(fmt, *args)

socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("127.0.0.1", PORT),
                            functools.partial(Handler, directory=ROOT)) as httpd:
    httpd.serve_forever()
PY
