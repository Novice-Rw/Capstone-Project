# Novice — architecture and operational notes

Long-form detail moved out of the README to keep that to one page. Everything
here was verified against the code it describes.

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
[`lib/features/legal/privacy_policy_screen.dart`](../lib/features/legal/privacy_policy_screen.dart).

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
[`supabase/migrations/20261102160000_platform_tenancy.sql`](../supabase/migrations/20261102160000_platform_tenancy.sql).
"Entitled" means inside the trial window or paid up — organisations are billed
per trainee seat at $15/month, invoiced by hand for now.

---

## How the coaching works

![Novice CPR AI feedback pipeline](novice_cpr_ai_pipeline.svg)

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
[`lib/core/utils/landmark_math.dart`](../lib/core/utils/landmark_math.dart) and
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
[`tools/prebake_cues.py`](../tools/prebake_cues.py) reads the cue text out of the
Dart catalogue and writes `web/audio/<lang>/<key>.mp3`. English keeps the Web
Speech API as a fallback if a clip is missing. Kinyarwanda deliberately has
none — it stays silent and the UI says so, because silence beats confident
nonsense in an American accent.

A baked clip cannot say "you're at 138 bpm", so measured values stay on screen
and spoken cues are banded mild/severe. A test fails the build if any cue text
contains a digit.

> **The Kinyarwanda wording has not been signed off by a native speaker, and
> the audio is generated rather than recorded.** Both need a review pass before
> trainees hear it. [`docs/coaching_voice.md`](coaching_voice.md) explains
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

[`SETUP.md`](../SETUP.md) covers Vercel, Supabase and the inference API in full,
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
[`scripts/strip_service_worker.py`](../scripts/strip_service_worker.py) strips the
registration and asserts the result, and `web/index.html` carries a kill switch
that evicts workers already installed in people's browsers. Nothing in a build
can reach those.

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
