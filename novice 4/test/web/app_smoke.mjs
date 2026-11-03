/**
 * Smoke tests for the built Flutter bundle, driven over CDP.
 *
 * These check the things `flutter test` structurally cannot: that no service
 * worker registers, that the coaching clips and the metronome bridge are
 * actually reachable at the paths the Dart code asks for, and that the shell
 * paints the product's colours rather than the prototype's. Every one of those
 * has shipped broken at least once, and each time the unit tests passed.
 *
 *   flutter build web --release --base-href /app/
 *   python3 scripts/strip_service_worker.py build/web
 *
 * The bundle is built with `--base-href /app/`, so it has to be SERVED under
 * /app/ or every relative URL in it 404s — which presents as a dozen
 * unrelated failures rather than one path mistake:
 *
 *   mkdir -p /tmp/novice-serve && ln -sfn "$PWD/build/web" /tmp/novice-serve/app
 *   (cd /tmp/novice-serve && python3 -m http.server 8099) &
 *   node test/web/app_smoke.mjs
 *
 * BASE defaults to that. Point it at a deployment to check one:
 *   BASE=https://novice-lyart.vercel.app/app node test/web/app_smoke.mjs
 */
import { spawn } from "node:child_process"

const BASE = (process.env.BASE ?? "http://127.0.0.1:8099/app").replace(/\/$/, "")
const PORT = 9412
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const chrome = spawn(
  CHROME,
  ["--headless=new", `--remote-debugging-port=${PORT}`, "--no-first-run",
   // CanvasKit needs WebGL, and MediaPipe asks for a GPU context before
   // falling back to CPU. With --disable-gpu the engine never creates a view
   // at all, which looks exactly like the app being broken. SwiftShader gives
   // headless a software WebGL implementation instead.
   "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
   // Clips are played from a Dart callback, not a click handler, so without
   // this the autoplay policy blocks them and every voice test fails for a
   // reason that does not exist on a real device, where the trainee tapped
   // "Start session" first.
   "--autoplay-policy=no-user-gesture-required",
   `--user-data-dir=/tmp/novice-app-smoke-${Date.now()}`, "about:blank"],
  { stdio: "ignore" },
)

let wsUrl
for (let i = 0; i < 60; i++) {
  try {
    const list = await (await fetch(`http://localhost:${PORT}/json/list`)).json()
    const page = list.find((t) => t.type === "page")
    if (page) { wsUrl = page.webSocketDebuggerUrl; break }
  } catch { /* chrome not up yet */ }
  await sleep(250)
}
if (!wsUrl) { console.error("could not reach headless Chrome"); process.exit(2) }

const ws = new WebSocket(wsUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const pending = new Map()
const exceptions = []
ws.onmessage = (e) => {
  const m = JSON.parse(e.data)
  if (m.method === "Runtime.exceptionThrown") {
    const d = m.params.exceptionDetails.exception?.description ??
              m.params.exceptionDetails.text
    // We blocked main.dart.js and CanvasKit on purpose above; the loader's
    // own "failed to fetch" for those is expected, not a finding.
    if (!/Failed to fetch|NetworkError|ERR_BLOCKED/i.test(d)) {
      exceptions.push(d)
    }
  }
  if (m.method === "Page.domContentEventFired") domContent.forEach((r) => r())
  if (m.method === "Page.domContentEventFired") domContent.length = 0
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id) }
}
/** Resolvers waiting on the next DOMContentLoaded. */
const domContent = []
const send = (method, params = {}) => {
  const i = ++id
  ws.send(JSON.stringify({ id: i, method, params }))
  return new Promise((r) => pending.set(i, r))
}
const ev = async (expr) =>
  (await send("Runtime.evaluate",
    { expression: expr, returnByValue: true, awaitPromise: true })).result.value

await send("Page.enable")
await send("Runtime.enable")
await send("Network.enable")

// Stop the Dart bundle and CanvasKit from loading at all.
//
// Nothing below needs the Flutter engine: these tests are about the shell —
// the bridges it loads, the assets it serves, the colours it paints. Letting
// the engine start makes them slow and flaky instead, because CanvasKit under
// SwiftShader saturates the main thread for minutes, which delays even
// readyState and the deferred bridge scripts. The Flutter UI above the shell
// is covered by `flutter test`.
// MediaPipe is blocked for the same reason: flutter_pose_bridge.js is an ES
// module that imports tasks-vision from a CDN and then downloads a pose model,
// which on its own can hold the document in readyState 'loading' past any
// sensible timeout — and it holds up the deferred bridge scripts behind it.
await send("Network.setBlockedURLs", {
  urls: ["*main.dart.js", "*canvaskit*", "*skwasm*", "*/assets/*",
         "*jsdelivr.net*", "*storage.googleapis.com*"],
})

const results = []
const test = async (name, fn) => {
  try { await fn(); results.push(true); console.log("PASS  " + name) }
  catch (e) { results.push(false); console.log("FAIL  " + name + "\n      " + e.message) }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg) }

/** Navigates and waits for the shell's own scripts to have run.
 *
 *  Deliberately does NOT wait for Flutter's first frame. CanvasKit needs
 *  WebGL, and headless Chrome only has SwiftShader, under which rasterising
 *  the first frame takes minutes or hangs outright — so a first-frame gate
 *  tests the software rasteriser, not this app. What the shell is responsible
 *  for is reachable without it: the bridges it loads, the assets it serves and
 *  the colours it paints. The Flutter UI above that is covered by
 *  `flutter test`.
 */
async function go(path) {
  // Waits on the CDP DOMContentLoaded event for the INCOMING document.
  //
  // Polling document.readyState instead reads whatever document is current
  // when the poll lands, and right after Page.navigate that is still the
  // outgoing one — which is already 'complete', so go() returned immediately
  // and every assertion ran against the previous page. That failed only on
  // the second navigation in a session, so it looked like flakiness in the
  // deployment rather than a bug in the harness.
  //
  // Deliberately NOT the load event: that waits on CanvasKit and the Dart
  // bundle, which is what the blocked URLs above are avoiding. DOMContentLoaded
  // is fired after deferred scripts execute, which is exactly the point the
  // shell's bridges are in place.
  const fired = new Promise((r) => domContent.push(r))
  const timeout = new Promise((r) => setTimeout(() => r("timeout"), 30000))
  await send("Page.navigate", { url: BASE + path })
  return (await Promise.race([fired, timeout])) !== "timeout"
}

await test("the shell loads and hands off to the Flutter loader", async () => {
  must(await go("/index.html"), "document never left readyState loading")
  must(await ev("typeof window._flutter === 'object'"),
    "flutter_bootstrap.js did not run — the engine will never start")
})

await test("no service worker registers", async () => {
  // The whole stale-bundle class of bug. A worker here means returning
  // visitors will keep running whatever bundle it cached, however many times
  // we deploy.
  const regs = await ev(
    "navigator.serviceWorker.getRegistrations().then(r=>r.length)")
  must(regs === 0, `${regs} service worker(s) registered`)
})

await test("the shell paints the product background, not the prototype's",
  async () => {
    const bg = await ev("getComputedStyle(document.body).backgroundColor")
    must(bg === "rgb(244, 242, 237)", `body background is ${bg}`)
  })

await test("the metronome bridge loaded and schedules on the audio clock",
  async () => {
    must(await ev("typeof window._noviceMetronomeStart === 'function'"),
      "_noviceMetronomeStart missing — flutter_metronome.js did not load")
    must(await ev("window._noviceMetronomeStart(110, 0)"),
      "metronome refused to start")
    must(await ev("window._noviceMetronomeRunning()"),
      "metronome reports not running after start")
    await ev("window._noviceMetronomeStop()")
    must((await ev("window._noviceMetronomeRunning()")) === false,
      "metronome still running after stop")
  })

await test("every coaching clip is reachable in both languages", async () => {
  // The paths VoiceClipPlayer builds. A 404 here is a silent language: English
  // falls back to synthesis, Kinyarwanda says nothing at all.
  const keys = [
    "start", "not_compressing", "no_compression_motion", "hand_placement",
    "hand_too_high", "hand_too_low", "bent_elbows", "body_lean",
    "too_shallow", "too_shallow_severe", "too_deep", "too_deep_severe",
    "incomplete_decomp", "rate_too_slow", "rate_too_slow_severe",
    "rate_too_fast", "rate_too_fast_severe", "pause_detected", "good",
    "awaiting_compressions", "model_unavailable",
  ]
  const bad = await ev(`(async () => {
    const keys = ${JSON.stringify(keys)}
    const bad = []
    for (const lang of ['en','rw']) {
      for (const k of keys) {
        const r = await fetch('audio/' + lang + '/' + k + '.mp3',
                              { method: 'HEAD' })
        if (!r.ok) bad.push(lang + '/' + k)
      }
    }
    return JSON.stringify(bad)
  })()`)
  must(bad === "[]", `unreachable clips: ${bad}`)
})

await test("a clip actually decodes as audio", async () => {
  // A 200 that serves an HTML error page would pass the HEAD check above.
  const ok = await ev(`(async () => {
    const buf = await (await fetch('audio/rw/hand_placement.mp3')).arrayBuffer()
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const audio = await ctx.decodeAudioData(buf)
    return audio.duration > 0.5 && audio.duration < 12
  })()`)
  must(ok === true, "clip did not decode to a plausible duration")
})

await test("the landing overlay cannot cover the app", async () => {
  // #landing-page was fixed/inset:0/z-index:999 with no display:none, so it
  // rendered the marketing page on top of the running app at every deep link
  // — which is how "Try Novice" appeared to land on a months-old build.
  // Checked as computed style on a real load, since that is what a stray
  // stylesheet rule would change.
  await go("/index.html")
  const display = await ev(`(()=>{
    const el = document.getElementById('landing-page')
    return el ? getComputedStyle(el).display : 'absent'
  })()`)
  must(display === "none" || display === "absent",
    `landing overlay is displayed as ${display}`)
})

await test("no uncaught exceptions during load", async () => {
  must(exceptions.length === 0, exceptions.join("\n      "))
})

chrome.kill()
const failed = results.filter((r) => !r).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
