/**
 * End-to-end smoke tests for the marketing site and the signed-out product.
 *
 * Lives in the repo because it kept being written into a temp directory and
 * lost between sessions, which meant re-deriving the same checks each time.
 *
 *   pnpm build && pnpm preview --port 4173 --strictPort &
 *   node tests/smoke.mjs
 *
 * Signed-in screens are not covered: that needs a real account, and the
 * credentials are not ours to put in a repo.
 */
import { spawn } from "node:child_process"

const BASE = process.env.BASE ?? "http://localhost:4173"
const PORT = 9411
const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const chrome = spawn(
  CHROME,
  ["--headless=new", `--remote-debugging-port=${PORT}`, "--no-first-run",
   "--disable-gpu", `--user-data-dir=/tmp/novice-smoke-${Date.now()}`, "about:blank"],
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
    exceptions.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
  }
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id) }
}
const send = (method, params = {}) => {
  const i = ++id
  ws.send(JSON.stringify({ id: i, method, params }))
  return new Promise((r) => pending.set(i, r))
}
const ev = async (expr) =>
  (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result.value

await send("Page.enable")
await send("Runtime.enable")

const results = []
const test = async (name, fn) => {
  try { await fn(); results.push(true); console.log("PASS  " + name) }
  catch (e) { results.push(false); console.log("FAIL  " + name + "\n      " + e.message) }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg) }
const viewport = (w, h, mobile = false) =>
  send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile })
async function go(path) {
  await send("Page.navigate", { url: BASE + path })
  for (let i = 0; i < 80; i++) {
    if (await ev("document.body.innerText.length > 40")) return
    await sleep(150)
  }
  await sleep(500)
}
const text = () => ev("document.body.innerText.replace(/\\s+/g,' ')")

await viewport(1440, 900)

await test("marketing page renders", async () => {
  await go("/")
  must((await text()).includes("Know who can respond"), "hero missing")
})

await test("development notice does not cover the nav", async () => {
  await go("/")
  const overlap = await ev(`(()=>{
    const n=document.querySelector('.dev-notice'), s=document.querySelector('.nav-shell');
    if(!n||!s) return 'missing';
    return n.getBoundingClientRect().bottom > s.getBoundingClientRect().top;
  })()`)
  must(overlap === false, `notice overlaps the nav (${overlap})`)
})

await test("nav order follows the page order", async () => {
  await go("/")
  const ys = JSON.parse(await ev(
    `JSON.stringify(['product','training','about','pricing','contact']` +
    `.map(id=>Math.round(document.getElementById(id).getBoundingClientRect().top+scrollY)))`))
  must(ys.every((v, i) => i === 0 || v > ys[i - 1]), `sections out of order: ${ys}`)
})

await test("team is not in the landing scroll", async () => {
  await go("/")
  must(!(await ev(`!!document.getElementById('team')`)), "team section still inline")
})

await test("founder bios are gone from both places", async () => {
  for (const path of ["/", "/our-team"]) {
    await go(path)
    must(!(await text()).includes("ESHS first-aid course"), `bio present on ${path}`)
  }
})

await test("logo returns to the hero", async () => {
  await go("/")
  await ev("window.scrollTo(0,4000)")
  await sleep(400)
  await ev(`document.querySelector('.brand').click()`)
  await sleep(1500)
  must((await ev("Math.round(scrollY)")) < 60, "did not scroll to the top")
})

await test("Try Novice enters the product, not the Flutter app", async () => {
  await go("/")
  const href = await ev(
    `(()=>{const a=[...document.querySelectorAll('a')].find(x=>x.textContent.trim().startsWith('Try Novice'));return a&&a.getAttribute('href')})()`)
  must(href === "/signin", `got ${href}`)
  must((await ev(`document.querySelectorAll('a[href*="/app/"]').length`)) === 0, "a /app/ link remains")
})

await test("Partner with Novice starts an organisation", async () => {
  await go("/")
  const href = await ev(
    `(()=>{const a=[...document.querySelectorAll('a')].find(x=>x.textContent.trim().startsWith('Partner with Novice'));return a&&a.getAttribute('href')})()`)
  must(href === "/start-organisation", `got ${href}`)
})

await test("/start-organisation states the package before asking", async () => {
  await go("/start-organisation")
  const s = await text()
  must(s.includes("30-day trial"), "trial terms missing")
  must(s.includes("Unlimited trainees"), "package contents missing")
})

await test("sign-in renders with the brand panel", async () => {
  await go("/signin")
  const s = await text()
  must(s.includes("Welcome"), "title missing")
  must(s.includes("Know who can respond"), "brand panel missing")
  must(await ev(`!!document.querySelector('input[type=email]')`), "email field missing")
})

await test("the create-account switch is visible on paper", async () => {
  await go("/signin")
  const d = JSON.parse(await ev(`(()=>{const b=document.querySelector('.auth-link');
    const r=b.getBoundingClientRect();
    return JSON.stringify({c:getComputedStyle(b).color,w:r.width>0,t:b.textContent.trim()})})()`))
  must(d.w, "switch has zero width")
  must(d.c !== "rgb(255, 255, 255)", `switch is white on paper: ${d.c}`)
  must(d.t === "Create one", `text is ${d.t}`)
})

await test("phone is offered as a second channel", async () => {
  await go("/signin")
  const tabs = await ev(`JSON.stringify([...document.querySelectorAll('.channel-switch__tab')].map(b=>b.textContent))`)
  must(tabs === '["Email","Phone"]', `got ${tabs}`)
  await ev(`[...document.querySelectorAll('.channel-switch__tab')].find(b=>b.textContent==='Phone').click()`)
  await sleep(500)
  must(await ev(`!!document.querySelector('input[type=tel]')`), "tel field missing")
  must(!(await ev(`!!document.querySelector('input[type=password]')`)), "password shown for phone")
})

await test("sign-up discloses that employers see scores", async () => {
  await go("/signup")
  must((await text()).includes("visible to that organisation"), "disclosure missing")
})

for (const route of ["/hub", "/team", "/admin", "/go"]) {
  await test(`${route} requires a session`, async () => {
    await go(route)
    await sleep(900)
    const u = await ev("location.pathname + location.search")
    must(u.startsWith("/signin"), `got ${u}`)
    must(u.includes("next="), "next= not preserved")
  })
}

await test("an invitation token survives the bounce to sign in", async () => {
  await go("/accept?invite=tok123")
  await sleep(1000)
  must((await ev("location.search")).includes("invite=tok123"), "token lost")
})

for (const [w, h, name] of [[390, 844, "phone"], [768, 1024, "tablet"], [1440, 900, "desktop"]]) {
  await test(`no horizontal overflow at ${name}`, async () => {
    await viewport(w, h, w < 800)
    await go("/signup")
    await sleep(600)
    must(!(await ev("document.documentElement.scrollWidth > document.documentElement.clientWidth")), "overflows")
  })
}

await test("Product is the door into the product, not a scroll", async () => {
  // Signed out, Product has to reach sign-in — which is also where you
  // register. It used to be an anchor to the #product section, so the only
  // way in was the hero button or guessing the URL.
  await viewport(1440, 900)
  await go("/")
  const href = await ev(`(()=>{
    const a = Array.from(document.querySelectorAll('.desktop-nav a'))
      .find(el => el.textContent.trim() === 'Product')
    return a ? new URL(a.href).pathname : 'ABSENT'
  })()`)
  must(href === "/signin", `nav Product points at ${href}`)
})

await test("Product actually lands on sign-in when clicked", async () => {
  // The href being right is not the same as the click working: these are
  // react-router <Link>s inside a header that also handles scroll.
  await go("/")
  await ev(`Array.from(document.querySelectorAll('.desktop-nav a'))
    .find(el => el.textContent.trim() === 'Product').click()`)
  await sleep(900)
  must((await ev("location.pathname")) === "/signin",
    `landed on ${await ev("location.pathname")}`)
  const body = await text()
  must(/sign in|create|register|continue/i.test(body),
    "sign-in page has no way to sign in or register")
})

await test("every image on the landing page actually decodes", async () => {
  // A 200 with Content-Type: image/png is not proof of an image.
  //
  // website/.gitattributes had these files in Git LFS, and Vercel's Git
  // integration clones without fetching LFS objects — so the build copied
  // 130-byte pointer files into dist/ and the CDN served them as images.
  // Every request was a 200 with the right type and the right-looking URL;
  // browsers decoded nothing, reported naturalWidth 0, and the layout
  // collapsed around zero-sized elements. Checking status codes found
  // nothing, which is why this asserts the decoded dimensions instead.
  await viewport(1440, 900)
  await go("/")
  // The audience photos are below the fold and lazy; scroll before asking.
  await ev("window.scrollTo(0, document.body.scrollHeight)")
  await sleep(1500)
  const broken = await ev(`(async () => {
    const imgs = Array.from(document.images)
    await Promise.all(imgs.map(i => i.complete ? null : i.decode().catch(() => null)))
    return JSON.stringify(imgs
      .filter(i => i.naturalWidth === 0 || i.naturalHeight === 0)
      .map(i => (i.currentSrc || i.src).replace(location.origin, "")))
  })()`)
  must(broken === "[]", `images served but not decodable: ${broken}`)
  must((await ev("document.images.length")) > 0, "no images on the page at all")
})

await test("the brand mark is a real image, not an LFS pointer", async () => {
  // The nav logo is a CSS mask, so it has no <img> to inspect and a broken
  // one shows as nothing at all rather than a broken-image icon.
  await go("/")
  const kind = await ev(`(async () => {
    const r = await fetch("/assets/novice-mark.png")
    const head = new Uint8Array(await r.clone().arrayBuffer()).slice(0, 8)
    const text = await r.text()
    if (text.startsWith("version https://git-lfs")) return "LFS POINTER"
    return head[0] === 0x89 && head[1] === 0x50 ? "png" : "unknown: " + text.slice(0, 40)
  })()`)
  must(kind === "png", `/assets/novice-mark.png is ${kind}`)
})

await test("no uncaught page exceptions anywhere", async () => {
  must(exceptions.length === 0, exceptions.slice(0, 2).join(" | "))
})

ws.close()
chrome.kill()
const passed = results.filter(Boolean).length
console.log(`\n${passed}/${results.length} passed`)
process.exit(passed === results.length ? 0 : 1)
