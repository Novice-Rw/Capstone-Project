# CPR-Coach ML pipeline — v3

Multi-label CPR error recognition from AlphaPose skeletons, with clinical
assessment dimensions derived post-hoc.

```
CPR_Coach_Training_v3.ipynb     <- generated; run this
build/cells/*.py                <- SOURCE OF TRUTH, one file per stage
build/assemble.py               <- cells -> notebook, syntax-checks on the way
tests/                          <- run these before trusting a result
setup/stage0_get_data.py        <- standalone data acquisition (also Stage 0)
requirements.txt
```

Edit `build/cells/`, then `python3 build/assemble.py`. Editing the `.ipynb`
directly will be overwritten on the next assemble.

## Quick start

All commands below run from `ml_pipeline/`, not the repo root:

```bash
cd ml_pipeline
pip install -r requirements.txt
python3 build/assemble.py            # regenerate the notebook
python3 tests/test_notebook_order.py
```

The three synthetic test suites need only numpy. `benchmark_training.py`
additionally needs TensorFlow, which `requirements.txt` installs.

Then open `CPR_Coach_Training_v3.ipynb` in Colab and run top to bottom. Stage 0
downloads the data (2.6 GB); set `SKIP_DOWNLOAD = True` once it is on Drive.

## Tests

| Test | Checks | Needs |
|---|---|---|
| `tests/test_annotations.py` | the three index-base guards, against the real `ann/` files | `ann/` extracted |
| `tests/test_features.py` | compression rate recovers a known cadence; scale/framing invariance; strict causality | nothing |
| `tests/test_recoil.py` | recoil separates full recoil from leaning **and** survives a camera move | nothing |
| `tests/test_notebook_order.py` | every name is bound before use, i.e. the notebook runs top to bottom | nothing |
| `tests/benchmark_training.py` | measures the real sweep time on this machine | TensorFlow |

`test_notebook_order.py` run against the v2 notebook reports its two real
defects (`WEB_DIR` used 20 cells before definition; a Python 3.12-only f-string),
which is how the checker itself was validated.

## Why v2's numbers should not be cited

v2 reported 93.7 mean weighted-F1. Five defects, each verified against the
released annotation files:

1. **`ActionList.txt` is 0-indexed; v2 read it as 1-indexed.** Every non-`Correct`
   label was shifted one class. `Too_Fast` was trained on *Squatting*, `Too_Deep`
   on *Random Position Pressing*. Corroborated by v2's own data: its
   "Too_Shallow" class had 2.7x longer clips than "Too_Deep" from equal video
   counts — exactly what *Slow Frequency* looks like, and inexplicable under
   v2's labelling.
2. **Composite columns misread.** v2 treated `parts[3]` as a key into
   `doubleClsList`. It is not a key — `parts[2:]` are the error ids themselves.
   The 59 distinct pairs in the file reproduce `doubleClsList` exactly, and the
   `DCnn` path token matches its key for all 2,832 rows.
3. **97.2% test-set leakage.** The split grouped on `.../rNN/chK`, but `ch0..ch3`
   are four cameras filming one performance. 275 of 283 test performances were
   also in train; only 8 were genuinely unseen. v2's assertion checked camera
   overlap and passed at 0/0/0.
4. **Half the data discarded.** Only two of the four shipped `.pkl` files were
   opened, so 3,312 composite annotations "failed to match" and were dropped
   silently.
5. **Three heads that were one label.** rate/depth/recoil were a deterministic
   function of the action class and could emit only 6 distinct triples across
   14 classes. The `recoil` head had no biomechanical referent (LDA 56.3% ≈
   chance).

Stage 6 prints the leakage under both keying schemes so the difference is
measured, not asserted.

**Expect substantially lower numbers than v2.** That drop is the difference
between recalling seen performances and generalising to unseen ones.

## What changed

**Data.** All four `.pkl` files loaded; explicit `_BIG` directory alias instead
of a silent exact → 3-suffix → 2-suffix fallback chain; hard assert on match
rate. 5,664 videos usable, against v2's 2,352.

**Labels.** 0-based throughout, with three independent guards that fail loudly.
Multi-label over 13 error classes (3,312 videos carry 2–4 simultaneous errors);
all-zero means `Correct`.

**Clinical dimensions.** Derived after the fact through a short table read
directly off the action names — `rate`, `depth`, `hand_position`, `posture`.
Contradictory composites (48 rate, 48 depth) are labelled `Conflict` and
excluded rather than silently resolved.

## Recoil — the field failure and the fix

Six field sessions put rate at 82.1% and depth at 92.7% but recoil at **32.9%**.
The cause: rate and depth are built from *differences* and *rolling-mean
deviations*, which cancel wherever the trainee stands in frame, while v2's
recoil rested on **absolute wrist height** —

```
wrist_torso_ratio = ((lw.y + rw.y) / 2) / shoulder_width
```

an absolute image Y coordinate over a width. Raise the camera and it moves
even though nothing about the technique changed. Rate and depth survived
because they consumed the *derivative* of that signal; recoil consumed the
level itself and absorbed the full framing error.

`tests/test_recoil.py` measures it — identical technique, camera raised 300 px:

| | v2 `wrist_torso_ratio` | v3 `recoil_top_dwell` |
|---|---|---|
| shift | **+43.8%** | **0.0%** |

**Two changes.** Every level-valued feature is now anatomically referenced —
`wrist_depth` is measured from the shoulder line, in shoulder-widths. And
recoil gets four features (15–18) that are ratios *within* a compression
stroke, so they are invariant to position, distance and body size by
construction rather than by luck:

| feature | what it catches |
|---|---|
| `recoil_release_ratio` | top of stroke drifting downward over recent cycles |
| `recoil_top_dwell` | loss of the release plateau — leaning gives continuous motion |
| `stroke_symmetry` | shortened release phase |
| `stroke_amplitude` | chest not re-expanding |

**Recoil is computed, not predicted** — and, as of the real-data run, **not
yet calibrated**. No CPR-Coach action describes chest recoil, so there is no
ground truth to train a head on *or* to fit a threshold against. An earlier
revision shipped thresholds derived from synthetic waveforms; the real archive
showed that model was wrong about the shape of a compression:

| | synthetic "full recoil" | real data (70,747 windows) |
|---|---|---|
| `recoil_top_dwell` | 0.467 | p25 0.062 · **p50 0.083** · p75 0.136 |
| `stroke_symmetry` | 1.600 | p25 0.562 · **p50 0.875** · p75 1.200 |

The synthetic waveform was a half-wave-rectified sine, which parks the hands at
the top for half of each cycle. Real compressions are much closer to continuous
sinusoidal motion, so a 0.35 dwell threshold fired on 98.6% of real windows and
returned 0.4% "Complete".

So `RECOIL_THRESHOLDS = None` and `assess_recoil()` returns **`Uncalibrated`**
by default. Picking a cut point now would mean fitting to an expectation of what
the distribution ought to look like rather than to evidence — a quieter version
of what made v2's recoil head meaningless. The continuous scores are always
produced and written to `recoil_scores.csv`. Run
`calibrate_recoil(field_windows_raw, field_labels)` on the six labelled field
sessions, set `RECOIL_THRESHOLDS`, and verdicts switch on.

Callers must handle four states: `Complete`, `Incomplete`, `Unknown`,
`Uncalibrated`.

**Bounded limitation, stated up front:** a lean that preserves *both* the
release plateau and the stroke amplitude is a pure DC offset in wrist depth,
and every position-invariant feature cancels DC offsets by definition. That
case needs force or depth sensing. It is narrow — leaning that shortens the
plateau or reduces amplitude, which is what incomplete recoil does in
practice, is caught (`top_dwell` 0.500 → 0.286, `symmetry` 2.500 → 1.000).

**Features.** 15, all causal and scale-invariant:

- **Fixed** wrist depth — was an absolute image Y coordinate over a width, so it
  encoded where the subject sat in frame. Now measured relative to the shoulder
  line. Four of v2's twelve features derived from it.
- **Fixed** spine lean — `abs()` on both components had folded left and right
  lean together. Now signed.
- **Added** compression rate and time-since-compression. v2 predicted `rate`
  with no rate feature anywhere; its own EDA printed that advice and it was
  never acted on. Estimated from the *spacing* of velocity sign changes, not by
  counting them in a fixed window (counting quantises to 12.5 cpm steps, which
  straddles the 100/120 guideline boundaries).
- **Added** hand separation and lateral wrist offset — the only features that
  can separate the hand-position error family.
- **Dropped** `mean_elbow` (exactly the mean of two other features) and
  `L/R_elbow_low_c` (near-constant across every class in v2's own EDA).

**Training.** One imbalance correction — per-class positive weights in the BCE
loss. v2 stacked three, and its `RandomOverSampler` balanced the *combined*
triple rather than each task, inverting recoil from 44/56 to 67/33 while
tripling the training set. Resume actually resumes. Positional encoding added
to the transformer, without which self-attention is permutation-invariant over
time — fatal for a rhythm task.

**Evaluation.** Model selected on validation; test read once. Macro before
weighted. Per-video metrics alongside per-window, because ~12 windows from one
video are not 12 independent samples. Baselines printed. Per-class decision
thresholds tuned on validation.

**Export.** Every TFLite build is re-scored and the accuracy delta against the
float model is printed; regressions past 3% macro-F1 are flagged. v2 shipped
INT8 models without ever measuring what quantisation cost.

## Hardware — measured, not assumed

`tests/benchmark_training.py` on an M1 Max (32 GB, 32-core GPU), TF 2.19.1,
70,747 real windows, batch 64, 773 steps/epoch:

| model | CPU ms/step | Metal ms/step | |
|---|---|---|---|
| Conv1D | **8.0** | 20.5 | 2.6× slower on GPU |
| CNN_LSTM | **13.4** | 21.5 | 1.6× slower |
| TCN | **25.5** | 98.9 | 3.9× slower |
| CNN_BiLSTM | **27.8** | 181.1 | 6.5× slower |
| ST_Transformer | **31.5** | 83.5 | 2.7× slower |
| BiLSTM | **42.4** | 155.1 | 3.7× slower |
| GRU | 69.6 | **34.3** | 2.0× *faster* on GPU |
| **full sweep** | **93 min** | 243 min | **2.6× slower on GPU** |

**The GPU is slower.** These models are small (54k–173k params) on short
sequences (60×19), so Metal's per-kernel dispatch overhead dominates any
parallelism it buys. GRU — a 3-layer stack with enough work per step — is the
lone exception. Stage 1 therefore sets `USE_GPU = False` and hides the GPU.

Re-measure on other hardware: this is a property of this model size and this
backend, not a general rule.

Full sweep ≈ **1.5 h**, or **0.8–1.2 h** with early stopping. Memory: 0.30 GB
for the feature matrix, ~0.9 GB peak through split and scaling, 4.6 GB while
the PKLs are resident. Dropping GRU from `CONFIGS` cuts the sweep to ~40 min
for faster iteration.

## Limitations to state in the write-up

1. **95.2% of single-error videos are one person in two outfits.**
   Cross-subject generalisation is *not* established. Stage 9 reports an
   indicative score on the supplementary volunteers; the sample is small and
   they are not individually identifiable from the paths.
2. Labels record which error was *demonstrated*, not measured compression rate
   or depth. The clinical mapping is a documented assumption layer, not ground
   truth.
3. Recoil needs sensing this dataset does not provide.
4. Single split, single seed. Differences of a point or two between
   architectures are not resolvable — re-run across seeds before claiming one
   wins.
