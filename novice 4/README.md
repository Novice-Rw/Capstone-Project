# Novice — CPR and first-aid training for organisations

> Camera-based CPR assessment an employer can act on. A trainee practises on a
> phone or laptop; the organisation that invited them sees the score the moment
> it is recorded.

[![Flutter](https://img.shields.io/badge/Flutter-3.29.3-02569B?logo=flutter)](https://flutter.dev)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://react.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3FCF8E?logo=supabase)](https://supabase.com)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

**[novice-lyart.vercel.app](https://novice-lyart.vercel.app/)** — live. Chrome 90+; the CPR module needs camera permission.

## What this is

Two applications on one origin, so a trainee moves between the hub and the
camera session without leaving the product.

| | Stack | Serves | At |
|---|---|---|---|
| Site and product | React 19 · Vite 8 · TS | Marketing, sign-in, every dashboard | [`website/`](website/) → `/` |
| Session engine | Flutter 3.29.3 web | The CPR session and its results | [`lib/`](lib/) → `/app/` |

Access control is Postgres, not client code: Supabase with row-level security.
Novice is multi-tenant — a trainee reaches a session only through an
organisation that invited them, and a **trainer can invite and review but not
train**. Competence is owned twice, by the trainee and by the employer they
held it under, so changing employer keeps each organisation's history
separately. Scores are visible to the employer immediately; the lawful basis is
the contract with them, not the trainee's consent, which is why the app says so
rather than asking. One SQL function gates a session:

```
verified email ∧ member ∧ organisation entitled ∧ course released ∧ role = trainee
```

Billing is per trainee seat at $15/month, invoiced by hand for now.

Coaching: MediaPipe pose → 12 features/frame → a hosted TCN classifying rate,
depth and recoil, plus hand placement and posture derived geometrically because
the model was never trained on either. **If the model is unreachable there is
no offline classifier** — the app says it is reconnecting rather than scoring.
21 spoken cues in English and Kinyarwanda, pre-baked as audio because no
browser ships a Kinyarwanda voice. Targets are ERC 2021: 100–120/min, 5–6 cm.

> **The Kinyarwanda wording has not been reviewed by a native speaker and the
> audio is generated, not recorded.** Both need a pass before trainees hear it
> — [`docs/coaching_voice.md`](docs/coaching_voice.md).

## Run it locally

Flutter **3.29.3** exactly (matches the deployment pin), Node 20+, pnpm 9+.

```bash
flutter pub get && flutter run -d chrome     # session engine
cd website && pnpm install && pnpm dev       # site
supabase link --project-ref <ref> && supabase db push
```

The site needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in
`website/.env.local` pointing at **your own** Supabase project.

## Build

```bash
bash scripts/vercel_build.sh    # what Vercel runs
```

By hand, none of these flags are optional:

```bash
flutter build web --release --pwa-strategy=none --no-tree-shake-icons --base-href /app/
python3 scripts/strip_service_worker.py build/web
```

`--base-href /app/` means the bundle must also be **served** under `/app/` or
every relative URL in it 404s:

```bash
mkdir -p /tmp/novice-serve && ln -sfn "$PWD/build/web" /tmp/novice-serve/app
(cd /tmp/novice-serve && python3 -m http.server 8099)   # → /app/
```

Two guards worth knowing before you fight them: the build asserts a sentinel
string, because Flutter copies `web/` over the compiled output *after* dart2js
and a stale `main.dart.js` there silently replaced the bundle for months; and
the service-worker registration is stripped, because the generated worker
cached `main.dart.js` and kept serving it past every later deploy.
`--pwa-strategy=none` does not remove it on 3.29.3. Detail in
[`docs/architecture.md`](docs/architecture.md).

## Tests

```bash
flutter analyze                                              # 0 errors
flutter test test/unit                                       # 54
node test/web/app_smoke.mjs                                  # 8, needs the server above
BASE=https://novice-lyart.vercel.app/app node test/web/app_smoke.mjs
cd website && pnpm smoke                                     # 22
```

The browser suites exist because every bug that reached production passed
`flutter test` first.

## Known gaps

- **`training_sessions` has no writer.** Finished sessions post to
  `product_sessions` under an anonymous device id. The trainee record,
  competence view, expiry tracking and organisation insights all read
  `training_sessions`, so those screens are complete and showing zeros.
- No on-device fallback classifier.
- Kinyarwanda wording and audio need sign-off.
- Supabase project settings still unconfigured: SMS provider, custom SMTP, a
  redirect allow-list including `/accept`, and `notify-contact` with
  `RESEND_API_KEY`.

## More

[`docs/architecture.md`](docs/architecture.md) — roles, the coaching pipeline,
repository layout, build guards.
[`docs/coaching_voice.md`](docs/coaching_voice.md) — the bilingual cue system.
[`SETUP.md`](SETUP.md) — full setup, Supabase and inference API.
[`ml_pipeline/FINDINGS.md`](ml_pipeline/FINDINGS.md) — model evaluation.

**GPL v3** — Jean Robert Gatwaza, African Leadership University, 2024–2026. See [LICENSE](LICENSE).
