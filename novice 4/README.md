# Novice — CPR and first-aid training for organisations

> Camera-based CPR assessment that an employer can act on. A trainee practises
> on a phone or laptop; the organisation that invited them sees the score the
> moment it is recorded.

[![Flutter](https://img.shields.io/badge/Flutter-3.29.3-02569B?logo=flutter)](https://flutter.dev)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://react.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3FCF8E?logo=supabase)](https://supabase.com)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Deployed on Vercel](https://img.shields.io/badge/Deployed-Vercel-black?logo=vercel)](https://novice-lyart.vercel.app)

> **[novice-lyart.vercel.app](https://novice-lyart.vercel.app/)** — live. Chrome
> 90+; the CPR module needs camera permission.

---

## What this is

Two applications on one origin.

| | Stack | Serves | Lives at |
|---|---|---|---|
| **Site and product** | React 19 · Vite 8 · TypeScript | Marketing pages, sign-in, and every signed-in dashboard | [`website/`](website/) → `/` |
| **Session engine** | Flutter 3.29.3 web (CanvasKit) | The camera-based CPR session and its results | [`lib/`](lib/) → `/app/` |

Same origin is deliberate: a trainee clicks through from the hub into the
camera session and back without leaving the product, and the two halves can
read each other's browser state.

Data and access control are Postgres: Supabase with row-level security, so
every rule below is enforced in the database and not in a client.

---

## Who can do what

Novice is multi-tenant. A trainee reaches a session only through an
organisation that invited them.

| Role | Can |
|---|---|
| **Trainee** | Take sessions in courses their organisation has released; see their own history |
| **Trainer** | Invite trainees, see their scores. **Cannot** take sessions, and cannot see or invite owners |
| **Owner** | Everything a trainer can, plus invite trainers and owners, release courses, request invoices, read organisation insights |
| **Platform admin** | Cross-tenant: every organisation, person, session and invoice, for support and billing |

Three rules worth stating because they shaped the schema:

**Competence is owned twice.** A trainee owns their record, and so does the
employer they held it under. Changing employer keeps the history from each
organisation separately — `training_sessions` carries both `user_id` and
`organisation_id`, and the read policy admits either.

**An employer does not ask permission.** Scores are visible to the
organisation as soon as they are recorded. The lawful basis is the contract
with that organisation, not the trainee's consent, which is why the app tells
people rather than asking them. See
[`lib/features/legal/privacy_policy_screen.dart`](lib/features/legal/privacy_policy_screen.dart).

**A trainee cannot promote themselves.** `app_accept_invitation()` reads the
role from the stored invitation row, never from the request, and
`app_can_invite_role()` enforces rank on every membership write.

### Getting to a session

A trainee can start a CPR session only when all of these hold:

```
verified email  ∧  member of the organisation  ∧  organisation entitled
                ∧  course released by that organisation  ∧  role = trainee
```

That conjunction is one SQL function, `app_can_train()`, in
[`supabase/migrations/20261102160000_platform_tenancy.sql`](supabase/migrations/20261102160000_platform_tenancy.sql).
"Entitled" means inside the trial window or paid up — organisations are billed
per trainee seat at $15/month, invoiced by hand for now.

---

## How the coaching works

![Novice CPR AI feedback pipeline](docs/novice_cpr_ai_pipeline.svg)

```
Camera (25 fps)
    │
    ▼
MediaPipe Pose  →  33 body landmarks per frame
    │
    ▼
Feature extraction  →  12 values per frame
    │                   (elbow angles, spine lean, wrist position,
    │                    compression velocity, depth estimate…)
    │
    ▼
60-frame buffer  →  POST every 600 ms
    │                https://jeanrobert-novice.hf.space/predict
    │
    ▼
TCN model  →  Rate:   Correct / Too Fast / Too Slow
    │         Depth:  Correct / Too Shallow / Too Deep
    │         Recoil: Complete / Incomplete
    │
    ▼
FeedbackEngine  →  picks the one correction that matters most
    │
    ▼
Spoken cue + on-screen banner, labelled with the movement it corrects
```

Hand placement and posture are **not** model outputs — the TCN was never
trained on either. They are derived geometrically every frame in
[`lib/core/utils/landmark_math.dart`](lib/core/utils/landmark_math.dart) and
checked first, because badly placed hands also make the model's depth reading
meaningless.

**There is no offline classifier.** If the hosted model is unreachable, pose
tracking and the skeleton overlay keep running but no new assessment is
produced; the app says it is reconnecting rather than freezing. An on-device
fallback is a known gap.

The model is a Temporal Convolutional Network trained on the
[CPR-Coach dataset](https://huggingface.co/datasets/ShunliWang/CPR-Coach)
(Wang et al., 2023) and served from Hugging Face Spaces.
`ml_pipeline/setup/stage0_get_data.py` re-downloads the training data;
`ml_pipeline/FINDINGS.md` has the evaluation.

### Targets it coaches toward

ERC Guidelines 2021 (Perkins et al., DOI: 10.1016/j.resuscitation.2021.02.009)

| What | Target |
|---|---|
| Compression rate | 100–120 per minute |
| Compression depth | 5.0–6.0 cm |
| Elbow posture | Arms straight (≥ 160°) |
| Body position | Shoulders directly above hands |
| Chest recoil | Full release between compressions |

---

## Spoken coaching: English and Kinyarwanda

21 cues, each tied to the movement it corrects — placement, posture, depth,
recoil, tempo, continuity. That movement is what the live banner names and
what the results screen reports, so a trainee is told *where* to work, not
just that something was wrong.

**Both languages are pre-baked audio, not synthesis.** No browser ships a
Kinyarwanda voice, so there is nothing to synthesise with:
[`tools/prebake_cues.py`](tools/prebake_cues.py) reads the cue text out of the
Dart catalogue and writes `web/audio/<lang>/<key>.mp3`. English keeps the Web
Speech API as a fallback if a clip is missing. Kinyarwanda deliberately has
none — it stays silent and the UI says so, because silence beats confident
nonsense in an American accent.

A baked clip cannot say "you're at 138 bpm", so measured values stay on screen
and spoken cues are banded mild/severe. A test fails the build if any cue text
contains a digit.

> **The Kinyarwanda wording has not been signed off by a native speaker, and
> the audio is generated rather than recorded.** Both need a review pass before
> trainees hear it. [`docs/coaching_voice.md`](docs/coaching_voice.md) explains
> what that review is for and lists the defects found in the set it replaced.

There is also a metronome, scheduled on the Web Audio clock rather than a Dart
timer — at 110 bpm beats land every 545 ms, and timer jitter under a camera
stream and a pose graph is audible. It needs no language and is the only aid a
trainee can act on mid-compression.

---

## Repository layout

The Flutter project is the repository subdirectory `novice 4/`.

```
novice 4/
├── lib/                                  # Flutter: the session engine
│   ├── core/
│   │   ├── coaching/coaching_cues.dart   # Cue catalogue — EN + RW + movement
│   │   ├── constants/app_constants.dart  # CPR thresholds, inference params
│   │   ├── constants/env.dart            # Runtime config (dart:js_interop)
│   │   ├── router/app_router.dart         # 10 routes, all under /app/
│   │   ├── theme/app_theme.dart          # Shared with the site's tokens
│   │   └── utils/landmark_math.dart      # Pose geometry, hand placement
│   ├── providers/session_provider.dart   # Live session state (Riverpod)
│   ├── services/
│   │   ├── feedback_engine.dart          # Which correction, and when to speak
│   │   ├── tts_service.dart              # The spoken coach
│   │   ├── voice_clip_player.dart        # Baked clips over dart:js_interop
│   │   ├── metronome_service.dart        # Dart face of the Web Audio bridge
│   │   └── platform/                     # Pose, inference, storage, telemetry
│   └── features/                         # splash · home · demo · training
│                                         # results · history · settings · legal
├── website/                              # React: site + every dashboard
│   └── src/routes/                       # SignIn · AcceptInvite · TraineeHub
│                                         # TeamDashboard · OrgCourses
│                                         # OrgInsights · Billing · AdminConsole
│                                         # AdminPeople · AdminInvoices …
├── supabase/
│   ├── migrations/                       # Schema, RLS, SECURITY DEFINER gates
│   └── functions/notify-contact/         # Edge Function: contact → email
├── web/
│   ├── index.html                        # App shell, config, SW kill switch
│   ├── audio/{en,rw}/                    # 21 baked coaching clips per language
│   ├── flutter_metronome.js              # Web Audio scheduling
│   └── flutter_pose_bridge.js            # MediaPipe → Dart
├── tools/prebake_cues.py                 # Cue catalogue → audio clips
├── scripts/
│   ├── vercel_build.sh                   # Production build pipeline
│   └── strip_service_worker.py           # See "Why there is no service worker"
├── test/unit/                            # 54 Dart tests
├── test/web/app_smoke.mjs                # 8 browser tests over CDP
├── docs/coaching_voice.md
├── ml_pipeline/                          # Training notebooks, FINDINGS.md
└── vercel.json                           # Routing, headers, cache policy
```

---

## Run it locally

| Tool | Version |
|---|---|
| Flutter | **3.29.3** exactly — matches the deployment pin |
| Node | 20+ |
| pnpm | 9+ (`lockfileVersion: 9`) |
| Chrome | 90+ |

### The session engine

```bash
flutter pub get
flutter run -d chrome
```

Allow camera access and frame yourself so your upper body is visible.
Re-run `dart run build_runner build --delete-conflicting-outputs` only after
editing a `@freezed` or `@JsonSerializable` model.

### The site

```bash
cd website
pnpm install
pnpm dev
```

Needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `website/.env.local`
pointing at **your own** Supabase project. Without them the site still renders
— `isConfigured` in [`website/src/lib/supabase.ts`](website/src/lib/supabase.ts)
falls back to a placeholder client rather than throwing at module scope and
blanking the page — but nothing that touches data will work.

### Database

```bash
supabase link --project-ref <your-ref>
supabase db push
```

Migrations are ordered and expected to run in full on a fresh project. Each one
drops its own policies by enumerating `pg_policies` rather than by guessed
name, so re-running against a project with hand-made policies is safe.

---

## Build and deploy

```bash
bash scripts/vercel_build.sh     # what Vercel runs
```

To reproduce it by hand, the flags are not optional:

```bash
flutter build web --release --pwa-strategy=none --no-tree-shake-icons \
  --base-href /app/
python3 scripts/strip_service_worker.py build/web
```

The bundle is built with `--base-href /app/`, so it has to be **served** under
`/app/` or every relative URL in it 404s:

```bash
mkdir -p /tmp/novice-serve && ln -sfn "$PWD/build/web" /tmp/novice-serve/app
(cd /tmp/novice-serve && python3 -m http.server 8099)
# http://127.0.0.1:8099/app/
```

[`SETUP.md`](SETUP.md) covers Vercel, Supabase and the inference API in full,
including required environment variables.

### Two guards in the build, and why

**A stale-bundle sentinel.** Flutter copies `web/` over the compiled output
*after* dart2js runs, so a compiled `main.dart.js` left in `web/` silently
replaces the bundle just built. Production ran a bundle from the previous June
for months that way: every Dart change was discarded while the build still
reported success. `vercel_build.sh` deletes those paths and then asserts a
string that exists only in current source.

**Why there is no service worker.** The generated worker cached
`main.dart.js` and went on serving it after every later deploy, so anyone who
had visited before kept running a months-old bundle while the origin served
the current one. Pose inference is a hosted call, so there was no useful
offline mode to cache for. `--pwa-strategy=none` does **not** remove it on
Flutter 3.29.3 — the generated `flutter_bootstrap.js` still registers one — so
[`scripts/strip_service_worker.py`](scripts/strip_service_worker.py) strips the
registration and asserts the result, and `web/index.html` carries a kill switch
that evicts workers already installed in people's browsers. Nothing in a build
can reach those.

---

## Tests

```bash
flutter analyze                  # 0 errors
flutter test test/unit           # 54 tests

node test/web/app_smoke.mjs      # 8 tests — needs the server above
BASE=https://novice-lyart.vercel.app/app node test/web/app_smoke.mjs

cd website && pnpm smoke         # 22 tests against the site
```

The browser suites exist because every bug that reached production passed
`flutter test` first. `test/web/app_smoke.mjs` checks that no service worker
registers, that all 42 coaching clips are reachable *and* decode to plausible
durations, that the metronome bridge is live, and that the shell paints the
product's background. It blocks the Dart bundle and CanvasKit on purpose:
nothing it asserts needs the engine, and CanvasKit under headless software
rasterisation takes minutes.

---

## Procedure library

| Procedure | Mode | Source |
|---|---|---|
| CPR | Live camera assessment | Rwanda Manual — Module 5 |
| Choking | Animated guide, no camera | Rwanda Manual — Module 6 |
| Stroke — FAST | Animated guide, no camera | Rwanda Manual — Module 9 |
| Recovery position | Animated guide, no camera | Rwanda Manual — Module 3/4 |

Content from the
**[Rwanda First Aid Training Manual](https://drive.google.com/file/d/16h55TzFDJVPjsVaBVnEnhBy7eAor9KZc/view?usp=sharing)**
(Emergency Safety and Health Services / Belgian Red Cross, Flanders).

Beyond CPR, courses are defined by an organisation from one of three templates
— continuous technique, ordered sequence, guided checklist — and released when
the organisation chooses. Only CPR has a live assessment engine today; the rest
appear to trainees as announced and not yet open.

---

## Known gaps

Honest list, in the order they block things.

**`training_sessions` has no writer.** A finished session posts to
`product_sessions` using the anonymous key, keyed by a device id. Nothing
writes `training_sessions`, which is the table the trainee's record, the
competence view, expiry tracking and the whole organisation insights panel read
from. Those screens are finished and display zeros. The fix: both halves are
same-origin, so the Flutter app can read the Supabase session out of
`localStorage` and post as the signed-in user, letting RLS file the row under
the right person and employer.

**No on-device fallback classifier.** Covered above — a connectivity gap means
no assessment, not a degraded one.

**Kinyarwanda needs sign-off.** Wording and audio both.

**Awaiting Supabase project configuration**, not code: an SMS provider (phone
sign-in sends nothing without one), custom SMTP (invitations hit the built-in
rate limit), a redirect allow-list that includes `/accept`, and
`supabase functions deploy notify-contact` with `RESEND_API_KEY` before contact
enquiries reach anyone.

---

## License

**GNU General Public License v3.0** — Jean Robert Gatwaza, African Leadership
University, 2024–2026. See [LICENSE](LICENSE).
