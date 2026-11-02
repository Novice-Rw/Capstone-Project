# CPR-Coach: consolidated findings

**Status:** current as of 2026-09-20. Supersedes the four working documents
(*Pipeline Audit v2→v3*, *Manuscript revision fact swap*, *CVC 2027 figure set*,
*Three-run synthesis*). Where those disagree with this file, this file is right —
they were written against a single training run.

**Evidence base.** Three independent training runs, all scored on one frozen
test split, plus the released dataset and the field-session export.

| Run | Source | Seeds | Selected on validation |
|---|---|---|---|
| 1 | local, TF 2.19.1 / Keras 3.15.1 | single seed 42 | TCN |
| 2 | Colab, TF 2.20.0 / Keras 3.13.2 | single seed 42 | ST_Transformer |
| 3 | Colab, TF 2.20.0 / Keras 3.13.2 | split 42, run 1337 | ST_Transformer |

All three use `SPLIT_SEED = 42`, so the test set is identical in every run and
the spread below is training variance alone. Run 3 spanned two Colab sessions
after a GPU quota expired; Stage 8's resume state carried six completed models
across the break and trained the seventh, with the seed marker confirming all
seven belong to run 1337.

No run used a GPU — every Colab session reported `GPUs found: 0`.

---

## 1. The v2 audit — five defects

Each is verifiable from the released annotation files without training
anything. The v2 pipeline reported 93.7 mean weighted F1; none of these defects
is visible in that number.

### 1.1 `ActionList.txt` is 0-indexed and was read as 1-indexed

Column 3 of the single-error lists is the 0-based action class. Verified against
the `Cxx` token in the path across all 2,352 rows: **0 mismatches**. Reading it
as 1-based shifts every one of the 13 non-`Correct` classes by one:

| col3 | true action | v2 assigned |
|---|---|---|
| 6 | **Jump Pressing** | no rate error *(should be Too_Fast)* |
| 7 | Squatting | **Too_Fast** |
| 10 | **Insufficient Pressing** | no depth error *(should be Too_Shallow)* |
| 11 | Slow Frequency | **Too_Shallow** |
| 12 | Excessive Pressing | **Too_Slow** |
| 13 | Random Position Pressing | **Too_Deep** |

The deployed "rate too fast" head was trained on *Squatting* demonstrations.

**Corroboration from v2's own data.** Its "Too_Shallow" class had 3,723 training
windows against "Too_Deep"'s 1,355, from equal source-video counts — a 2.7×
longer average clip. That is what *Slow Frequency* looks like (slower
compressions, longer takes) and is inexplicable under v2's labelling.

### 1.2 Composite-error columns misread

v2 treated `parts[3]` as a key into `doubleClsList`. It is not a key —
`parts[2:]` are the 0-based class ids themselves. Three checks:

- the 59 distinct `(parts[2], parts[3])` pairs reproduce `doubleClsList` exactly
- the `DCnn` path token equals the `doubleClsList` key for all 2,832 rows
- every observed id lies in 1–13; `0` never appears, because a composite error
  never contains `Correct`

So v2 read the wrong column *and* mapped it through a 1-based table.

### 1.3 Test set was not held out — 98.4% contamination

The split grouped on `.../rNN/chK`. But `ch0..ch3` are four cameras filming one
performance, verified: exactly **4.00 records per performance**, identical frame
counts in 300 of 336 performances, and shoulder widths of 369 / 547 / 437 / 79 px
for the same take.

| Grouping key | Train ∩ test performances |
|---|---|
| camera view (v2) | 670 / 681 — **98.4%** |
| performance (v3) | 0 / 213 — **0.0%** |

v2's sanity check asserted that no *camera view* spanned two splits — which
`GroupShuffleSplit` guarantees by contract. **The assertion could not fail on any
data.** It printed `0/0/0` and passed exactly as designed, while checking nothing.

### 1.4 Half the corpus discarded

Only `train_keypoints.pkl` and `test_keypoints.pkl` were opened.
`all_errors_keypoints.pkl` and `double_errors_keypoints.pkl` ship in the same
archive and were never touched, so 3,312 composite annotations "failed to match"
and were dropped without a warning.

### 1.5 Three heads that were one label

The clinical mapping projects 14 actions onto only **6 distinct triples**, with 9
of 14 producing the identical `(Correct, Correct, Incomplete)`. The `recoil` head
was a binary "is this a posture or hand error" detector under a clinical name;
its LDA separability was 56.3% — chance.

### 1.6 Two further methodological defects

**Selection on the test set.** `best_name = res_df['depth_f1_w'].idxmax()` where
`res_df` is computed on `X_test`. The winner was chosen on the set it was then
reported on.

**Weighted F1 as the headline** on a task with a 90% majority class. On the depth
dimension, weighted F1 reads 0.87 while macro reads 0.55 — a model that never
predicted a depth error would still post a strong weighted score.

---

## 2. What v3 changes

| Stage | v2 | v3 | Why |
|---|---|---|---|
| Labels | 1-based read of a 0-based file | 0-based, three guards that fail loudly | A silent off-by-one reached deployment because nothing checked |
| Data | 2,352 videos, 2 of 4 PKLs | **5,664 videos (100%)**, all 4 PKLs, assert ≥99% | Composite errors are half the corpus |
| Task | 3 softmax heads | **13-class multi-label**, sigmoid + BCE | 3,312 videos carry 2–4 simultaneous errors |
| Clinical output | predicted by the heads | derived post-hoc from a fixed table | No rate/depth/recoil ground truth exists |
| Split | per camera view | **per performance** | `ch0..ch3` are one event, four angles |
| Imbalance | oversampling + class weights + focal | **per-class positive weights only** | v2's sampler inverted recoil 44/56 → 67/33 |
| Selection | on the test set | **on validation**, test read once | Selecting and reporting on one set is not an estimate |
| Metrics | weighted F1 | macro first + micro, weighted, macro P/R, exact-match, Hamming, macro AUC, log loss | Weighted F1 mostly measures the majority class |
| Export | INT8 shipped unverified | **every build re-scored**, delta reported | A 15-point quantisation loss would have looked identical |

### 2.1 Path matching

Two directory aliases separate annotation paths from keypoint records:
a `_BIG` suffix on some keypoint directories, and the supplementary sets stored
without their `Sup*_Dataset/` wrapper. The second accounted for **1,064 unmatched
rows including every triple/quad-error sample**. Handling both explicitly gives
5,664 / 5,664.

### 2.2 Feature representation — 12 → 19

- **Fixed — wrist depth.** v2's `wrist_torso_ratio` was
  `((lw.y + rw.y)/2) / shoulder_width`: an absolute image Y coordinate over a
  width. Raise the camera and it moves with no change in technique. Now measured
  from the **shoulder line**, in shoulder-widths. Four of v2's twelve features
  derived from the broken one.
- **Fixed — spine lean.** `arctan2(|dx|,|dy|)` folded left and right lean onto
  one value. Now signed.
- **Added — compression rate and time-since-compression.** v2 predicted `rate`
  with no rate feature anywhere; its own EDA printed that advice and it was never
  acted on.
- **Added — hand separation, lateral wrist offset.** The only features that can
  separate the hand-position error family.
- **Added — four recoil features** (release ratio, top dwell, stroke symmetry,
  stroke amplitude), all ratios *within* a stroke.
- **Dropped —** `mean_elbow` (exactly the mean of two other features) and
  `L/R_elbow_low_c` (near-constant across every class in v2's own EDA).

### 2.3 Stroke detection — calibrated on real data

Raw velocity sign changes on real AlphaPose output imply a median **442
compressions/min**, where 60–150 is physiological. The detector was reading pose
jitter. Swept over 60 real videos:

| smoothing | hysteresis | median cpm | within 50–160 |
|---|---|---|---|
| 1 | 0.00 | 442 | 0% |
| 3 | 0.04 | 154 | 57% |
| **5** | **0.04** | **118** | **77%** |
| 7 | 0.02 | 119 | 78% |

v3 uses causal hysteresis turning-point detection at smoothing 5 / hysteresis
0.04. Corpus median **105 cpm**, inside the guideline band.

**This is a reusable negative result:** on clean synthetic sinusoids the naive
detector looks perfect. Only real pose data exposes it.

### 2.4 Degenerate-frame guard

Some camera angles collapse detected shoulder width toward zero, pushing
`wrist_depth` to a median of 8.3 shoulder-widths and stroke amplitude to an
anatomically impossible p90 of 7.96. An absolute floor cannot catch this (75 px
is legitimate for a distant subject), so the guard is relative to each video's
own running median width, plus an anatomical clamp.

| | before | after |
|---|---|---|
| `wrist_depth` std | 3.38 | **0.90** |
| `wrist_depth_accel` std | 7.67 | **0.62** |

---

## 3. Results — three runs, frozen test split

### 3.1 Test macro-F1, per window

| Model | run 1 | run 2 | run 3 | mean ± sd | range |
|---|---|---|---|---|---|
| ST_Transformer | 0.7207 | 0.7426 | 0.7546 | **0.7393 ± 0.0172** | 0.0339 |
| TCN | 0.7404 | 0.7425 | 0.7349 | **0.7393 ± 0.0039** | 0.0076 |
| CNN_BiLSTM | 0.7392 | 0.7343 | 0.7377 | 0.7371 ± 0.0025 | 0.0049 |
| Conv1D | 0.7226 | 0.7273 | 0.7255 | 0.7251 ± 0.0024 | 0.0047 |
| CNN_LSTM | 0.6925 | 0.6985 | 0.6903 | 0.6938 ± 0.0042 | 0.0082 |
| BiLSTM | 0.5141 | 0.4992 | 0.5000 | 0.5044 ± 0.0084 | 0.0149 |
| GRU | 0.4226 | 0.4322 | 0.4349 | 0.4299 ± 0.0065 | 0.0123 |

**Baselines (test):** always-negative 0.0000 · always-positive 0.2167 ·
random at train prior 0.1293.

### 3.2 Test macro-F1, per video — the assessment-level number

n = 852 independent samples, against ~10,847 correlated windows.

| Model | run 1 | run 2 | run 3 | mean ± sd | range |
|---|---|---|---|---|---|
| **TCN** | 0.7496 | 0.7626 | 0.7493 | **0.7538 ± 0.0076** | 0.0133 |
| ST_Transformer | 0.7279 | 0.7427 | 0.7756 | 0.7487 ± 0.0244 | 0.0477 |
| CNN_BiLSTM | 0.7562 | 0.7366 | 0.7421 | 0.7450 ± 0.0101 | 0.0196 |
| Conv1D | 0.7519 | 0.7430 | 0.7398 | 0.7449 ± 0.0063 | 0.0121 |
| CNN_LSTM | 0.7138 | 0.7062 | 0.7043 | 0.7081 ± 0.0050 | 0.0095 |
| BiLSTM | 0.5247 | 0.5057 | 0.5085 | 0.5130 ± 0.0103 | 0.0190 |
| GRU | 0.4218 | 0.4344 | 0.4366 | 0.4309 ± 0.0080 | 0.0148 |

### 3.3 Selection is noise — and it is now demonstrated

Runs selected **TCN, ST_Transformer, ST_Transformer**. The top four span
0.7207–0.7546 across all runs, a band of **0.034 — smaller than ST_Transformer's
own run-to-run range of 0.0339**. A single run cannot separate them.

The bottom three (CNN_LSTM, BiLSTM, GRU) hold positions 5, 6, 7 in every run,
more than 0.19 macro-F1 below the leaders. The benchmark discriminates where the
gap is real and fails to where it is not, which is correct behaviour.

**Report the top group as statistically indistinguishable. Do not name a winner.**

### 3.4 Per-class F1 (selected model each run)

| id | Class | run 1 | run 2 | run 3 | mean ± sd |
|---|---|---|---|---|---|
| 8 | Standing | 0.956 | 0.964 | 0.964 | **0.961 ± 0.005** |
| 5 | Tilting Arms | 0.940 | 0.949 | 0.948 | 0.946 ± 0.005 |
| 4 | Bending Arms | 0.938 | 0.947 | 0.947 | 0.944 ± 0.005 |
| 3 | Single Hand | 0.924 | 0.940 | 0.940 | 0.935 ± 0.009 |
| 11 | Slow Frequency | 0.852 | 0.788 | 0.808 | 0.816 ± 0.033 |
| 2 | Clenching Hands | 0.731 | 0.721 | 0.768 | 0.740 ± 0.025 |
| 1 | Overlap Hands | 0.725 | 0.744 | 0.747 | 0.739 ± 0.012 |
| 13 | Random Position Pressing | 0.675 | 0.766 | 0.752 | 0.731 ± 0.049 |
| 9 | Wrong Position | 0.656 | 0.708 | 0.714 | 0.693 ± 0.032 |
| 6 | Jump Pressing | 0.644 | 0.656 | 0.666 | 0.655 ± 0.011 |
| 7 | Squatting | 0.643 | 0.635 | 0.659 | 0.646 ± 0.012 |
| 12 | Excessive Pressing | 0.613 | 0.485 | 0.502 | 0.533 ± 0.070 |
| 10 | **Insufficient Pressing** | 0.328 | 0.352 | 0.396 | **0.359 ± 0.034** |

`Insufficient Pressing` is the worst class in all three runs.

### 3.5 Grouped by what the representation can observe

| Group | run 1 | run 2 | run 3 | mean ± sd | range |
|---|---|---|---|---|---|
| Posture | 0.869 | 0.874 | 0.880 | **0.874 ± 0.005** | 0.010 |
| Hand position | 0.742 | 0.776 | 0.784 | 0.767 ± 0.022 | 0.042 |
| Rate | 0.748 | 0.722 | 0.737 | 0.736 ± 0.013 | 0.026 |
| **Depth** | 0.471 | 0.418 | 0.449 | **0.446 ± 0.026** | 0.052 |
| All 13 classes | 0.740 | 0.743 | 0.755 | **0.746 ± 0.008** | 0.014 |
| **Excluding depth** | 0.789 | 0.802 | 0.810 | **0.800 ± 0.010** | 0.021 |
| Depth-to-rest gap | 0.319 | 0.383 | 0.361 | **0.354 ± 0.033** | 0.064 |

**Depth is the worst group in all three runs.** The paper's central sentence:
*macro-F1 is 0.800 ± 0.010 over the eleven classes monocular 2-D pose can
observe, and 0.446 ± 0.026 over the two it cannot.*

### 3.6 Derived clinical dimensions

Run 3, ST_Transformer, test set:

| Dimension | Accuracy | Macro F1 | Weighted F1 | Note |
|---|---|---|---|---|
| Posture | 0.89 | 0.89 | 0.89 | |
| Rate | 0.84 | **0.773 ± 0.012** (3 runs) | 0.84 | Too_Fast 0.63, Too_Slow 0.82 |
| Hand position | 0.85 | 0.85 | 0.85 | |
| **Depth** | 0.87 | **0.547 ± 0.031** (3 runs) | 0.87 | Too_Deep 0.48, Too_Shallow 0.32 |

Depth's 0.87 accuracy is carried entirely by a 90% majority class. **Macro 0.55
is barely above chance on three classes** — report both or the number misleads.

Conflicted rows (a composite carrying both Too_Fast and Too_Slow, or both depth
errors) are labelled `Conflict` and excluded: 285 rate, 504 depth in run 3.

### 3.7 Cross-subject generalisation

| | run 1 | run 2 | run 3 | mean ± sd |
|---|---|---|---|---|
| In-domain (original subject, n=9,219) | 0.7715 | 0.7715 | 0.7828 | 0.7753 ± 0.0065 |
| Unseen volunteers (n=1,628) | 0.6043 | 0.6003 | 0.6133 | **0.6060 ± 0.0067** |
| **Gap** | 0.1672 | 0.1712 | 0.1695 | **0.1693 ± 0.0020** |

The most stable finding in the study — a spread of 0.002 across three runs.
**0.606 is the honest deployment estimate, not 0.746.** It belongs in the
abstract, not only in limitations.

### 3.8 Invariant by construction

Identical in every run; verifiable without training:

```
annotated videos            5,664      matched 5,664 (100.0%)
feature matrix              (70,747, 60, 19)
source videos               5,662      extraction errors 2
distinct performances       1,416
leakage  camera key         670/681 (98.4%)
         performance key      0/213  (0.0%)
split                       49,341 / 10,559 / 10,847 windows
                            991 / 212 / 213 performances
parameters                  TCN 98,509 · ST_Transformer 73,229 · CNN_BiLSTM 173,453
recoil                      Uncalibrated 100.0%, camera-shift stable 100.0%
```

Two videos have empty keypoint arrays (`DC21_S0/r04/ch2`, `DC29_S0/r04/ch2`) and
are skipped cleanly.

---

## 4. Deployment

### 4.1 Export set — top two by validation

Run 3:

```
1. ST_Transformer   val 0.7540   test/window 0.7546   test/video 0.7756
2. TCN              val 0.7488   test/window 0.7349   test/video 0.7493
separation on validation: 0.0053  -> below 0.02: treat as tied
```

Both are exported with their own tuned thresholds and both are
quantisation-audited. `DEPLOY_TOP_K = 2`, ranked by validation macro-F1 with no
model name hardcoded — a pinned name would outlive the run that justified it.

### 4.2 The case for TCN as primary

Not "lightweight" — TCN is the **heavier** model (98,509 params vs 73,229; INT8
0.132 MB vs 0.122 MB) and was slower than ST_Transformer in the v2 latency
table. That claim is falsifiable from the paper's own tables.

The defensible case is variance:

| | TCN | ST_Transformer |
|---|---|---|
| mean macro-F1, per window | 0.7393 | 0.7393 (tied) |
| mean macro-F1, per video | **0.7538** | 0.7487 |
| sd, per window | **0.0039** | 0.0172 (4.4× higher) |
| sd, per video | **0.0076** | 0.0244 (3.2× higher) |
| INT8 macro-F1 drop | **0.0034** | 0.0054 |

Tied on the mean, ahead on the assessment-level metric, **3–4× more stable
across seeds.** For a tool a novice uses once, predictability is worth more than
a hundredth of a point that does not survive a reseed.

**State that the criterion was chosen after observing the tie.** It is
defensible; presenting it as pre-registered is not.

### 4.3 Quantisation

| Model | Keras macro-F1 | INT8 | drop | size |
|---|---|---|---|---|
| ST_Transformer | 0.7465 | 0.7411 | 0.0054 | 0.122 MB |
| TCN | 0.7339 | 0.7304 | **0.0034** | 0.132 MB |
| Conv1D | 0.7196 | 0.7163 | 0.0032 | 0.099 MB |

All well inside the 0.03 tolerance. v2 shipped INT8 models without ever
measuring this.

### 4.4 Breaking changes against the deployed v2 service

- Output is multi-label over 13 error classes, not 3 softmax heads
- `recoil` is not a model output; it is computed from stroke shape and can
  return `Unknown` or `Uncalibrated` — **four states, not two**
- Feature vector is 19 long with changed formulas. **A client still sending raw
  wrist Y will be silently wrong.** Regenerate the Flutter extractor from
  `feature_names` in `scaler.json`

### 4.5 Hardware

Full 7-model sweep, M1 Max: **93 min on CPU, 243 min on Metal GPU (2.6× slower)**.
The models are small (54k–173k params) on 60×19 sequences, so Metal's per-kernel
dispatch overhead dominates. GRU is the only architecture faster on GPU.
`USE_GPU = False` is the measured default.

---

## 5. Recoil

### 5.1 The field failure and its cause

Six field sessions put rate and depth near laboratory level while recoil
collapsed. Cause: rate and depth consume **differences** and **rolling-mean
deviations**, which cancel wherever the trainee stands in frame; v2's recoil
consumed **absolute wrist height** and absorbed the full framing error.

Measured — identical technique, camera raised 300 px:

| Feature | shift |
|---|---|
| v2 `wrist_torso_ratio` | **+43.8%** |
| v3 `recoil_top_dwell` | **0.0%** |

Across the full test split the recoil verdict is unchanged for **100.0%** of
windows under a simulated camera translation.

### 5.2 Why it is computed, not predicted

No CPR-Coach action describes chest recoil, so there is no ground truth to train
a head on. v2 manufactured one by declaring 10 unrelated posture/hand errors to
be "Incomplete recoil" — hence 56.3% LDA separability, i.e. chance.

`assess_recoil()` derives the verdict from stroke shape, the way a metronome
derives rate, with thresholds in one editable dict.

### 5.3 Uncalibrated by design

`RECOIL_THRESHOLDS = None`; the function returns **`Uncalibrated` for 100% of
windows**. An earlier revision shipped thresholds fitted to synthetic waveforms;
the real corpus showed that model was wrong about the shape of a compression:

| Score | synthetic "full recoil" | real data (70,747 windows) |
|---|---|---|
| `recoil_top_dwell` | 0.467 | p25 0.062 · **p50 0.083** · p75 0.136 |
| `stroke_symmetry` | 1.600 | p25 0.562 · **p50 0.875** · p75 1.200 |

The synthetic waveform was a half-wave-rectified sine that parks the hands at
the top for half of each cycle; real compressions are closer to continuous
sinusoidal motion. A 0.35 dwell threshold fired on 98.6% of real windows and
returned 0.4% "Complete".

Choosing a cut point now would fit an expectation rather than evidence — a
quieter version of what made v2's recoil head meaningless. The four continuous
scores are computed for every window and written to `recoil_scores.csv`.
`calibrate_recoil(field_windows_raw, field_labels)` fits them when labels exist.

### 5.4 Bounded limitation

A lean preserving **both** the release plateau and the stroke amplitude is a pure
DC offset in wrist depth, and every position-invariant feature cancels DC offsets
by definition. That case needs force or depth sensing. It is narrow: leaning that
shortens the plateau or reduces amplitude — what incomplete recoil does in
practice — is detected (`top_dwell` 0.500 → 0.286, `symmetry` 2.500 → 1.000 on
controlled signals).

---

## 6. Field study

Site visit 2026-07-04. Nine participants; three were recorded on 360 camera only
for later expert annotation and are not in the export. **The export holds 13
sessions across 8 participants** (P002–P012, P003 contributing four) — not the 6
expected. **Reconcile this before publishing any n.**

### 6.1 The six defensible measurements

**1 — Deployment feasibility.** 13 sessions, 8 participants, one field day,
8.0 min total compression contact, 489 compressions, model available in 13 of 14
attempted sessions (92.9%). *Operational viability; no accuracy claim.*

**2 — Sessions were short.** Median 40 s (IQR 17–52, range 13–77); median 25
compressions (range 4–90); 5 of 13 under 20 s. *At a 2.4 s window the shortest
session yields ~5 windows.*

**3 — Measured rate above guideline.** Median 122.8 cpm (IQR 106.1–136.2).
3 of 13 (23%) within AHA 100–120; 7 of 13 (54%) above 120. *A distribution of
model estimates, not trainee performance.*

**4 — Chest compression fraction borderline.** Median 0.596 (IQR 0.578–0.703,
range 0.318–0.818); 6 of 13 (46%) met the >0.60 target. *The strongest
quantitative field result — a time ratio, needing no calibration.*

**5 — Depth not recoverable in physical units.** Range 0.30–7.26 cm (median
3.20); 11 of 13 below 4 cm, 5 below 2 cm, 1 within 5–6 cm. Monocular 2-D pose
cannot recover absolute depth without a calibration reference. **This converges
with §3.5** — depth macro-F1 0.446 in the laboratory, depth unrecoverable in the
field, two independent routes to one conclusion.

**6 — The instrumentation did not record what its column names imply.**
`rate_accuracy` and `depth_accuracy` were **constant at 1.0** in all 13 sessions,
including one at 50.8 cpm and 0.30 cm. `recoil_accuracy` was exactly 0.0 in 10 of
13. Every precision, recall, F1 and AUC column was zero in every row. **The export
carries no ground-truth column**, so per-dimension field accuracy is undefined.

### 6.2 The previously reported field figures

| Manuscript figure | What the export gives |
|---|---|
| rate 82.1% | `rate_accuracy` constant 1.0 → mean 100% |
| depth 92.7% | `depth_accuracy` constant 1.0 → mean 100% |
| recoil 32.9% | mean over all 13 sessions **7.5%**; over the 3 non-zero **32.6%** |

The 32.6% match indicates the ten zero-valued sessions were excluded from that
average. **Cite another source for these or remove them.**

### 6.3 Sensitivity to participant selection

Restricting to six participants (excluding P002, P005) changes no conclusion:
rate-in-band 23% → 18%, compression fraction ≥0.60 46% → 45%, rate and depth
medians identical to three significant figures. **Report that robustness.**

### 6.4 A signal to trace

`quality_score` correlates **+0.752** with `recoil_accuracy`, **+0.579** with
compression fraction, but only **+0.112** with measured rate. Six of 13 sessions
sit at exactly 62. The composite is dominated by the term that fired in 3 of 13
sessions.

### 6.5 How the field connects to the benchmark

The July deployment ran the **v2 TCN** — 12 features, shifted labels, three
softmax heads. It shares a name with the v3 TCN and nothing else. The field data
**motivated the audit; it does not validate v3.** The chain is:

> field failure → diagnosis (feature non-invariance) → pipeline audit → five
> defects → v3 built and benchmarked → **not yet redeployed**

Do not present the field results as an evaluation of the benchmarked model.

---

## 7. Assumptions

### 7.1 Removed

| Was assumed | Now |
|---|---|
| "TCN is the best architecture" | Measured: tied on mean, selected in 1 of 3 runs |
| "Results are stable" | Quantified: sd 0.0024–0.0172 by model |
| "Depth is hard" | Measured: 0.446 ± 0.026, worst group in all runs |
| "The model generalises" | Measured: 0.606 ± 0.007 unseen, gap 0.169 ± 0.002 |
| "Quantisation is safe" | Measured: 0.0034 macro-F1 cost |
| "The split is clean" | Measured both ways: 98.4% vs 0.0% |
| "The labels are right" | Three guards, 0 mismatches over 5,184 rows |

### 7.2 Remaining — structural, not removable by computation

**1. The clinical mapping is an interpretation.** CPR-Coach labels which error was
demonstrated, not measured rate or depth. `Jump Pressing → Too_Fast` is read off
the class name but is still an interpretive step. *Mitigation:* a short table a
clinician can review. Never describe outputs as measurements of rate or depth.

**2. Cross-subject generalisation is not established.** 95.2% of the single-error
corpus is one person in two outfits (`CPR_Dataset_S0` 1,120 + `S1` 1,120 vs
`SupC14_Dataset` 112). The 0.606 figure rests on 1,628 windows from volunteers
not individually identifiable from the paths. *Mitigation:* report as indicative
and state the composition.

**3. Recoil has no ground truth.** Handled correctly — scores published, cut point
withheld. Never quote a recoil accuracy.

**4. The field study has no reference standard.** Report the six descriptive
measurements and the instrumentation finding. Never the three accuracy figures.

**5. Camera angle was not recorded per session.** The geometry argument explains
why depth is unrecoverable; it does not evidence a particular angle on 4 July.
Keep them as two separate claims.

**6. n = 3 runs.** Enough to show the top group is tied and the findings
invariant; not enough for a confidence interval. Report ranges, never
significance tests.

---

## 8. Anticipated reviewer questions

**"Your selected model changes between runs. Are these results reliable?"**
Yes, and the paper says so first. Selection changes because the top four are tied
within 0.034 macro-F1, smaller than one model's own range. Everything else is
stable to within 0.03; the cross-subject gap to within 0.002.

**"Why deploy TCN when validation selected ST_Transformer twice?"**
Tied on mean per-window (0.7393 both), ahead per-video (0.7538 vs 0.7487), 3–4×
lower variance. Both exported; the primary is a stated convention. Selection is
reported unmodified.

**"You report 0.746. What does that mean for a new user?"**
0.606. The in-domain figure is measured with the same person in train and test.
Both are in the abstract.

**"Depth performs poorly. Model or method?"**
Neither — the input. Supported from two independent directions: lab macro-F1
0.446 ± 0.026, and a field deployment reporting 0.30–7.26 cm with 1 of 13
sessions in band.

**"Your earlier work reported 93.7. Why is this lower?"**
Because the earlier figure was not a generalisation estimate: 670 of 681 test
performances were in training, every non-`Correct` label was shifted one class,
and the winner was selected on the test set it was reported on.

**"Weighted F1 is 0.780 but macro is 0.755. Which?"**
Macro. On the depth dimension weighted reads 0.87 and macro 0.55. Both reported
so the gap is visible.

**"The field study has no ground truth. What does it show?"**
Feasibility, four descriptive distributions, and a methodological finding about
the evaluation instrumentation. Not an accuracy evaluation.

**"Only n=3 runs."**
Correct and stated. Enough to show the tie and the invariance; reported as a
range, never as significance.

**"Why 19 hand-crafted features rather than a skeleton GCN?"**
Hand-crafted features let each feature's invariance group be written down and
checked before deployment — which is what produced the recoil finding. A GCN
would likely score higher and is named as future work. Do not claim optimality.

**"Is this a medical device?"**
No. The disclaimer is in the interface and the consent form. Keep it in the
abstract.

---

## 9. Figures

Fourteen generated in `figures/`, PDF (LaTeX) + PNG (Word), sized 4.6 in for
Springer LNNS single-column so nothing is rescaled.

| Figure | Section | Carries |
|---|---|---|
| `fig_geometry` | §5.2 | Why depth is unrecoverable — the best explanatory figure |
| `fig_observability` | §4.4 | Macro-F1 by observable quantity; the central claim |
| `fig_field` | §4.5 | Three field panels in one slot |
| `fig_leakage` | §3.5 | 98.4% vs 0.0% |
| `fig_models` | §4.1 | Benchmark, window vs video |
| `fig_cooccurrence` | §3.4 | Justifies multi-label; replaces the old confusion figure |
| `fig_perclass` | §4.1 | 13 classes ranked, coloured by family |
| `fig_pr` | §4.1 | Precision–recall with iso-F1 contours |
| `fig_ranking` | §4.2 | Rank under defective vs corrected pipeline |
| `fig_invariance` | §5.1 | +43.8% vs 0.0% |
| `fig_crosssubject` | §4.5 | 0.775 vs 0.606 |
| `fig_stroke` | §3.3 | 442 → 118 cpm |
| `fig_sessions` | §4.5 | Duration vs compressions, windows on the upper axis |
| `fig_curves` | §4.1 | Validation loss, optional |

**Recommended set at 18 pages:** `fig_geometry`, `fig_observability`,
`fig_field`, `fig_leakage`, `fig_models`, `fig_cooccurrence` — six, one per major
claim, plus the two existing schematics.

**Retire from the current draft:** Fig. 5 (weighted F1 vs threshold — the
acceptance-gate contribution is withdrawn), Fig. 7 (temporal profiles, stale at
12 features). **Update** Figs. 1–2 for 19 inputs and 13 sigmoid outputs.
**Replace** Fig. 6 with `fig_cooccurrence`.

⚠ **The figure scripts still carry run-1 single-run numbers.** Regenerate against
the three-run means in §3 before anything goes into the manuscript.

Palette is colourblind-validated (worst adjacent ΔE 9.1 protan, 19.6 normal).
Identity is never colour-alone. Red marks only the quantity argued to be
defective.

---

## 10. Before submission — 01 October

### Must do

| # | Item | Why |
|---|---|---|
| 1 | Replace every single-run number with mean ± range | Three runs exist |
| 2 | Put **0.606** in the abstract beside 0.746 | Buried, it destroys trust |
| 3 | Remove field 82.1 / 92.7 / 32.9, or cite the source | Not reproducible |
| 4 | Restate 93.7 as the corrected prior result | Not a baseline |
| 5 | Drop "the TCN is strongest on all three tasks" | Superseded by the tie |
| 6 | **Add the Declaration on Generative AI** | Required; absence = misconduct |
| 7 | Strip identity for double-blind | Names, ORCIDs, affiliations, country in title, 2 URLs, language name |
| 8 | Regenerate the six affected figures | They carry run-1 numbers |
| 9 | Reconcile participant count: 8 in export vs 6 described | Determines published n |

### Should do

| # | Item | Effort |
|---|---|---|
| 10 | Add a variance figure — per-model mean with range | ~20 min; answers Q1 visually |
| 11 | Re-measure inference latency at 19 features | ~30 min; current table is 12-feature |
| 12 | Re-run the ordered notebook top to bottom | Keep execution counts sequential |

### Not needed

More seeds. Three shows the tie and the invariance. A fourth narrows the range
and changes no conclusion.

---

## 11. Reproducibility

```
ml_pipeline/
  CPR_Coach_Training_v3.ipynb        generated; run this
  build/cells/*.py                   SOURCE OF TRUTH, one file per stage
  build/assemble.py                  cells → notebook, syntax-checks on the way
  figures/make_figures.py            8 figures
  figures/make_figures2.py           6 figures
  figures/CAPTIONS.md                captions + placement
  tests/                             four suites
  FINDINGS.md                        this file
```

Edit `build/cells/`, then `python3 build/assemble.py`. Editing the `.ipynb`
directly is overwritten on the next assemble. **All commands run from
`ml_pipeline/`.**

| Test | Checks | Needs |
|---|---|---|
| `test_annotations.py` | the three index-base guards against the real files | `ann/` |
| `test_features.py` | compression rate recovers a known cadence; scale/framing invariance; strict causality | nothing |
| `test_recoil.py` | recoil separates leaning **and** survives a camera move | nothing |
| `test_notebook_order.py` | every name bound before use | nothing |
| `benchmark_training.py` | real sweep time on this machine | TensorFlow |

`test_notebook_order.py` run against the v2 notebook reports its two real defects
(`WEB_DIR` used 20 cells before definition; a Python 3.12-only f-string), which
is how the checker itself was validated.

**Seeds.** `SPLIT_SEED = 42` is frozen — do not change it, or runs stop being
comparable. `RUN_SEED` varies per run. The checkpoint directory is per-seed and
Stage 8 forces a retrain on a seed mismatch, so a new seed cannot silently
reload another seed's weights.
