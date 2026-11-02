# Novice V2 — first-aid training platform

The multi-technique, multi-role web platform described in the pitch deck. It sits
**alongside** the Flutter V1 app in this repository — `lib/`, `web/` and
`ml_pipeline/` are untouched. V1 remains the deployed CPR prototype at
novice-lyart.vercel.app; V2 is where the three-technique, trainer-facing product
is built.

## Run

```bash
cd novice_v2
pnpm install
pnpm dev        # or: pnpm build && pnpm preview
```

React 19 · Vite 8 · Tailwind v4 · TypeScript. No backend yet — cohort, roster and
retention figures are illustrative fixtures.

## Layout

```
src/data/curriculum.ts   ESHS manual → protocols, rubrics, guideline divergences
src/data/evidence.ts     model performance, retention, disclaimers
src/components/          GuidelineNote · ModelTransparency · RwDraftBadge · Nav
src/pages/               Landing · Auth · dashboards · Courses · Consent ·
                         LiveCPR · LiveSession · SessionResult · Retention
```

Two things are worth knowing before editing:

**`src/data/` is the source of truth for claims.** Any number the UI states about
the model's accuracy, retention, or what is and isn't measured comes from there,
with its caveat attached. Adding a claim means adding it to the data layer first.
That is deliberate: the positioning depends on the limits being stated as plainly
as the results, and that only holds if there is one place to state them.

**Every protocol step and rubric item is traceable to a manual reference.** The
`source` field on each rubric item names the module it comes from. Where Novice
scores against a threshold the manual does not print, the divergence goes in
`GUIDELINE_DIVERGENCES` rather than being applied silently.

## Assessment modes

- **`continuous`** — CPR. Rate, recoil and posture judged over a rolling window
  (`LiveCPR.tsx`).
- **`sequence`** — recovery position and severe bleeding control. An ordered set
  of positions, each reached or not (`LiveSession.tsx`).
- **`guidance`** — the other 18 modules of the manual. Taught, not camera-assessed.

Steps the camera cannot see — gloves on, asking a conscious victim to press,
checking for loss of sensation — are shown and taught, confirmed by the trainee,
and **excluded from the score**.

## Still to land

- Pose model wired in. `LiveSession` currently resolves camera-checked steps on a
  timer so the flow can be walked end to end; `LiveCPR` simulates its rate signal
  the same way. Both are the seams where the V2 models attach.
- Kinyarwanda copy is draft, pending native-speaker and clinical review. The UI
  says so via `RwDraftBadge` rather than presenting drafts as finished.
- Clinical advisor countersignature on the guideline record
  (`GUIDELINE_SIGNOFF.signedOff`).
- Persistence. Consent, competence and retest state are per-session only.
