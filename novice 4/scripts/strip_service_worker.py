#!/usr/bin/env python3
"""Remove the service-worker registration from a built Flutter web bundle.

WHY THIS EXISTS
---------------
The generated service worker cached main.dart.js and went on serving it after
every later deploy, so anyone who had visited before kept running a months-old
bundle — old palette, old logo — while the origin served the current one. Pose
inference is a hosted call, so the app has no useful offline mode to cache for;
the worker bought nothing and cost exactly that.

`flutter build web --pwa-strategy=none` is supposed to handle this, and on
Flutter 3.29.3 it does not: flutter_bootstrap.js is still emitted with a
populated serviceWorkerSettings block and flutter_service_worker.js is still
written. Verified on 3.29.3 (framework ea121f8859). So the registration is
removed here instead, as an explicit step that fails loudly rather than a flag
that fails silently.

web/index.html carries a matching kill switch for workers already installed in
people's browsers — this stops new ones being registered, it cannot evict an
existing one from outside the page.

Usage:
    python3 scripts/strip_service_worker.py build/web
"""

from __future__ import annotations

import pathlib
import re
import sys


def _registers_worker(src: str) -> bool:
    """True if any _flutter.loader.load() call is passed worker settings.

    Looks at call sites only. flutter_bootstrap.js bundles the minified
    loader, whose own `async load({serviceWorkerSettings: t, ...})` parameter
    list mentions the name and always will, so searching the whole file would
    report a registration that is not there.
    """
    for call in re.findall(r"_flutter\.loader\.load\((.{0,300}?)\);", src, re.S):
        if "serviceWorker" in call:
            return True
    return False


def main(argv: list[str]) -> int:
    out = pathlib.Path(argv[1] if len(argv) > 1 else "build/web")
    bootstrap = out / "flutter_bootstrap.js"
    if not bootstrap.exists():
        print(f"[strip-sw] ✗ {bootstrap} not found — did the build run?",
              file=sys.stderr)
        return 1

    src = bootstrap.read_text()

    # Matches the generated call exactly:
    #   _flutter.loader.load({
    #     serviceWorkerSettings: {
    #       serviceWorkerVersion: "2234772459"
    #     }
    #   });
    # Anchored on loader.load( so a serviceWorkerSettings mention anywhere
    # else in the (minified) loader source is left alone.
    pattern = re.compile(
        r"(_flutter\.loader\.load\(\{)\s*serviceWorkerSettings:\s*\{.*?\}\s*,?\s*(\}\);)",
        re.S,
    )
    patched, n = pattern.subn(r"\1\2", src)

    if n == 0:
        # Distinguish "already stripped" from "the template changed". Both
        # leave serviceWorkerSettings in the file, because the minified
        # loader's own parameter list mentions it — so the call site is what
        # decides. Idempotency matters: this runs on every build, and a
        # second run must not fail.
        if not _registers_worker(src):
            print("[strip-sw] no registration present — nothing to do")
        else:
            # The generated shape changed. Failing is the right move: silently
            # shipping a registration is how the stale-bundle bug lasted.
            print("[strip-sw] ✗ a loader.load() call passes service-worker "
                  "settings in a shape this script does not recognise. "
                  "Flutter's bootstrap template has changed — update the "
                  "pattern above.", file=sys.stderr)
            return 1
    else:
        bootstrap.write_text(patched)
        print(f"[strip-sw] removed {n} service-worker registration(s) from "
              f"{bootstrap.name}")

    worker = out / "flutter_service_worker.js"
    if worker.exists():
        worker.unlink()
        print("[strip-sw] deleted flutter_service_worker.js")

    # Assert the outcome rather than trusting the edit.
    if _registers_worker(bootstrap.read_text()):
        print("[strip-sw] ✗ a loader.load() call still passes service-worker "
              "settings after patching", file=sys.stderr)
        return 1
    if worker.exists():
        print("[strip-sw] ✗ flutter_service_worker.js still present",
              file=sys.stderr)
        return 1

    print("[strip-sw] OK — no service worker will be registered")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
