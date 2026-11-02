# CVC2027_v5 → v6: revisions from the three-run record

Source draft: `CVC2027_v5_changes_highlighted.pdf` (19 pp).
Evidence: `ml_pipeline/FINDINGS.md` §3, and `CPR_Coach_Training_v3 (3).ipynb`
(run 3, RUN_SEED=1337). Split seed frozen at 42 for all three runs, so every
run is scored on the identical 10,847-window / 213-performance test set.

**Read §0 first.** The three runs vary seed *and* environment, not seed alone,
and the manuscript must say so in those words.

**What v5 already got right — do not touch.** The depth reframe, the honest
field section (§4.7) with the instrumentation defect stated openly, the
sensitivity analysis to six participants, the four depth routes (§5.3), the
Declaration on Generative AI, the double-blind deletion block, and the removal
of the old 82.1 / 92.7 / 32.9 field accuracies and the 93.7 figure. Those close
FINDINGS §10 items 3, 4, 6, 7 and 9.

**What is left.** One thing, mostly: v5 is written as a single-run paper. It
is not one any more. Three independent training runs exist, and they change the
paper's strongest defensive position from *"we could not separate the top
models"* to *"we repeated the comparison three times and measured that the top
models cannot be separated."* That is a contribution, not a limitation.
Everything below follows from it.

---

## 0. What the three runs actually vary — read before writing "seeds"

The runs are **three, but the seeds are two**:

| Run | Environment | SPLIT_SEED | RUN_SEED | Selected |
|---|---|---|---|---|
| 1 | local, TF 2.19.1 / Keras 3.15.1, CPU | 42 | 42 | TCN |
| 2 | Colab, TF 2.20.0 / Keras 3.13.2, CPU | 42 | 42 | ST-Transformer |
| 3 | Colab, TF 2.20.0 / Keras 3.13.2, CPU | 42 | 1337 | ST-Transformer |

So run 1 → run 2 holds the seed fixed and changes the software version and the
hardware. Run 2 → run 3 holds the environment fixed and changes the seed. **Do
not write "three seeds" in the manuscript.** Write "three independent training
runs." A reviewer who asks for the configurations will get them, and the
mismatch would cost more than the phrase is worth.

This is not a weakness to be managed. It is a better experiment than three
seeds in one environment would have been, and it yields a result worth
reporting on its own.

### The finding: environment moves the score more than the seed does

| Model | run 1 → 2 (seed fixed, environment changed) | run 2 → 3 (environment fixed, seed changed) |
|---|---|---|
| ST-Transformer | **+0.0219** | +0.0120 |
| TCN | +0.0021 | −0.0076 |
| CNN-BiLSTM | −0.0049 | +0.0034 |
| Conv1D | +0.0047 | −0.0018 |
| CNN-LSTM | +0.0060 | −0.0082 |
| BiLSTM | −0.0149 | +0.0008 |
| GRU | +0.0096 | +0.0027 |
| **mean \|Δ\|** | **0.0092** | **0.0052** |

Changing TensorFlow version and machine, with every seed identical, moves macro
F1 **1.76× as much as reseeding does**. For the ST-Transformer it moves it
0.022 — larger than the entire spread between the top four architectures.

**Suggested addition to §3.4 or §4.1**, which turns the awkward fact into the
paper's sharpest methodological point:

> Our three runs vary two things. Runs 1 and 2 use identical seeds and differ
> only in TensorFlow version and host machine; runs 2 and 3 share an
> environment and differ only in the run seed. The comparison is informative.
> Holding the seed fixed and changing the environment moved macro F1 by 0.009
> on average across the seven models, against 0.005 for reseeding within a
> fixed environment — and for the ST-Transformer it moved the score by 0.022,
> more than the entire spread separating the top four architectures. Fixing a
> random seed is therefore not sufficient for reproducibility on this task, and
> a reported architecture ranking that does not state its software version and
> hardware is under-specified. We report both, and treat the union of the two
> effects as the variance a practitioner re-running this pipeline would meet.

*Why this is worth the paragraph:* it is a concrete, measured reproducibility
result, it explains why your selected model changed between runs without
appealing to luck, and it pre-empts the reviewer question "why does run 2
differ from run 1 if the seed is the same?" — which is otherwise the most
dangerous question in the paper.

### If you want the clean version as well

One further Colab run at `RUN_SEED = 2026` would give three distinct seeds in a
**matched** environment (Colab already holds seed 42 as run 2 and seed 1337 as
run 3). That converts the seed-variance estimate from n=2 to n=3 and lets you
report both effects cleanly and separately. Cost is one training sweep — the
measured full-sweep time is 93 min on CPU — and the deadline is 01 October.
It is optional: the paper is defensible without it, provided the wording in
this section is used. If you do run it, run 1 stays in as the cross-environment
arm rather than being discarded.

---

## 0b. The one number to decide first

Two defensible headline figures exist and they are not interchangeable:

| Basis | Per window | Per video |
|---|---|---|
| **Selected model each run** (TCN, ST-T, ST-T) | **0.746 ± 0.008** | **0.756 ± 0.017** |
| **TCN specifically**, all three runs | 0.739 ± 0.004 | 0.754 ± 0.008 |

Use the **selected-model row for the abstract, Table 5 and the conclusion**,
because Tables 4 and 5 are computed from the selected model in each run and the
numbers must agree across the paper. Use the **TCN row only in §4.1/§4.2**,
where the deployment choice is argued. Label both. Mixing them silently is the
one inconsistency a careful reviewer will find.

Note that 0.756 per video is the figure already in v5 — it survives the move to
three runs unchanged, now with a range attached.

---

## 1. Abstract

**Replace:**

> The best models reach 0.740 macro F1 per window and 0.756 per video, against
> 0.217 for an always-positive baseline, and fall to 0.604 on volunteers the
> model has not seen.

**With:**

> Across three training runs on a frozen split, the leading architectures reach
> 0.746 ± 0.008 macro F1 per window and 0.756 ± 0.017 per video, against 0.217
> for an always-positive baseline, and fall to 0.606 ± 0.007 on volunteers the
> model has not seen.

**Replace:**

> body posture reaches 0.869, compression rate 0.748 and hand position 0.742,
> but compression depth reaches only 0.471, and one depth class fires 3.4 false
> positives for every true positive.

**With:**

> body posture reaches 0.874 ± 0.005, hand position 0.767 ± 0.022 and
> compression rate 0.736 ± 0.013, but compression depth reaches only
> 0.446 ± 0.026, and one depth class fires between 1.8 and 3.4 false positives
> for every true positive.

Note the reordering: across three runs hand position (0.767) sits above rate
(0.736), reversing the single-run order. The v5 sentence lists them in the old
order.

**Replace:**

> returning depth estimates spanning 0.30 to 7.26 cm where a physiological
> range is 3 to 7.

**With:**

> returning depth estimates spanning 0.30 to 7.26 cm against a guideline target
> of 5 to 6 cm [15], a span no real compression can produce.

*Why:* "a physiological range is 3 to 7" is not a quantity anyone has defined
and it invites a reviewer to ask for the source. The guideline target is
citable, and the argument you actually need — that 0.30 cm is impossible — is
made better by the second clause.

**Add one sentence**, after the baseline sentence:

> The comparison is repeated over three independent training runs on a frozen
> split; the top four architectures are statistically indistinguishable, and
> the selected model changes between runs while none of the conclusions do.

---

## 2. Section 4.1 — Table 2 and the paragraph under it

This is the substantive restructure. v5's Table 2 is a seven-metric table from
one run. Split it in two.

### Table 2 (new) — variance is the result, so lead with it

> **Table 2.** Macro F1 across three independent training runs on the frozen
> split (SPLIT_SEED 42 throughout). Runs 1 and 2 share RUN_SEED 42 and differ
> in software and hardware environment; run 3 uses RUN_SEED 1337. 10,847 test
> windows from 213 held-out performances; 852 videos. All runs on CPU.

| Model | Per window, mean ± sd | range | Per video, mean ± sd |
|---|---|---|---|
| ST-Transformer | 0.739 ± 0.017 | 0.034 | 0.749 ± 0.024 |
| TCN | 0.739 ± 0.004 | 0.008 | 0.754 ± 0.008 |
| CNN-BiLSTM | 0.737 ± 0.003 | 0.005 | 0.745 ± 0.010 |
| Conv1D | 0.725 ± 0.002 | 0.005 | 0.745 ± 0.006 |
| CNN-LSTM | 0.694 ± 0.004 | 0.008 | 0.708 ± 0.005 |
| BiLSTM | 0.504 ± 0.008 | 0.015 | 0.513 ± 0.010 |
| GRU | 0.430 ± 0.007 | 0.012 | 0.431 ± 0.008 |

> Baselines on the same split: always-negative 0.000, always-positive 0.217,
> random at the training prior 0.129.

(Correct the random-prior baseline: v5 says 0.122, the measured value is 0.129.)

### Table 3 (new) — keep v5's full metric suite, relabel it

Keep v5's existing seven-metric table verbatim, retitled:

> **Table 3.** Full metric suite, run 1 of 3. Macro F1 in this run is within
> one standard deviation of the three-run mean for every model (Table 2); the
> remaining columns were not recomputed per run and are reported from this run
> only.

Then renumber v5's Tables 3–7 → 4–8 throughout.

### Replace the paragraph under the table

**Delete:**

> The TCN and CNN-BiLSTM are tied. They differ by 0.001 macro F1 on a single
> seed, and CNN-BiLSTM wins on exact-match accuracy (0.500 against 0.483), on
> Hamming loss, and on per-video macro F1. We report them as indistinguishable.
> Claiming either is best would need repeated seeds, which we have not run.

**With:**

> The top four models cannot be separated, and we can now say that with a
> measurement rather than a caveat. Across three runs the top four span 0.721 to
> 0.755 macro F1 — and both ends of that band are the same model, the
> ST-Transformer on its worst and best seed. The entire spread of four
> architectures is therefore no wider than the spread of one of them across
> seeds. A single run cannot order them, and in practice does not: run 1
> selected the TCN, runs 2 and 3 selected the ST-Transformer, on the identical
> test set. Any paper reporting one seed on this benchmark is reporting which
> seed it drew.
>
> The gap that is real survives the variance. The bottom three models —
> CNN-LSTM, BiLSTM and GRU — hold positions 5, 6 and 7 in every run, more than
> 0.19 macro F1 below the leaders, with no overlap between the groups in any
> run. The benchmark discriminates where the difference is genuine and fails to
> where it is not, which is the correct behaviour. The GRU barely clears the
> always-positive baseline on macro F1 and reaches exact-match accuracy of
> 0.021.

### Add a short paragraph — why the TCN is nonetheless deployed

The paper deploys a TCN (Fig. 1, §3.6) and a reviewer will ask why, given the
tie. Answer it here rather than leaving it to be found:

> We deploy the TCN. It is tied with the ST-Transformer on the per-window mean
> to four decimal places (0.7393 both), leads on the per-video mean that
> matches the assessment-level task (0.754 against 0.749), and is three to four
> times more stable across seeds (sd 0.004 against 0.017). Stability is the
> deciding property for a deployed model, because a training provider
> retraining on their own data should get the model they were shown. We do not
> claim it is the more accurate architecture; on this evidence no such claim is
> available.

*This also lets you keep exporting the top two models (`DEPLOY_TOP_K = 2`) and
say so — a second export at negligible cost is a defensible hedge against the
tie, not an admission of indecision.*

---

## 3. Section 4.3 — Table 4 (per-class)

Retitle and add a column. The per-class table gains most from three runs
because the depth class is where the variance argument lands.

> **Table 4.** Per-class F1 for the selected model in each run, on the held-out
> split. Precision and recall are from run 1.

Add a final column `F1 mean ± sd (n=3)` with:

| # | Class | F1 mean ± sd |
|---|---|---|
| 8 | Standing | 0.961 ± 0.005 |
| 5 | Tilting Arms | 0.946 ± 0.005 |
| 4 | Bending Arms | 0.944 ± 0.005 |
| 3 | Single Hand | 0.935 ± 0.009 |
| 11 | Slow Frequency | 0.816 ± 0.033 |
| 2 | Clenching Hands | 0.740 ± 0.025 |
| 1 | Overlap Hands | 0.739 ± 0.012 |
| 13 | Random Position | 0.731 ± 0.049 |
| 9 | Wrong Position | 0.693 ± 0.032 |
| 6 | Jump Pressing | 0.655 ± 0.011 |
| 7 | Squatting | 0.646 ± 0.012 |
| 12 | Excessive Pressing | 0.533 ± 0.070 |
| 10 | **Insufficient Pressing** | **0.359 ± 0.034** |

**Replace** "The table spans a factor of three, from 0.956 down to 0.328"
**with** "The table spans a factor of nearly three, from 0.961 down to 0.359,
and the ordering is stable across runs — the four posture and hand classes at
the top and Insufficient Pressing at the bottom hold their positions in every
run."

*That last clause is worth the sentence: it says the central finding is not a
seed artefact, which is precisely the objection the depth argument invites.*

---

## 4. Section 4.4 — Table 5 (the central result)

**Replace the table body** with three-run means:

> **Table 5.** Macro F1 grouped by the quantity each class depends on, mean ± sd
> over three runs.

| Group | Macro F1 | Classes |
|---|---|---|
| Posture (body configuration) | **0.874 ± 0.005** | Bending/Tilting Arms, Squatting, Standing |
| Hand position | 0.767 ± 0.022 | Overlap, Clenching, Single Hand, Wrong/Random Position |
| Rate (temporal) | 0.736 ± 0.013 | Jump Pressing, Slow Frequency |
| **Depth** | **0.446 ± 0.026** | Insufficient, Excessive Pressing |
| All 13 classes | 0.746 ± 0.008 | |
| **Excluding depth** | **0.800 ± 0.010** | what 2-D pose can observe |

Rows reordered by mean: hand position now sits above rate.

**Add after the table:**

> The gap between depth and the next-worst group is 0.354 ± 0.033 over three
> runs and depth is the worst group in every run. This is not a seed effect.

**Then edit the prose.** In the paragraph beginning "The pattern is clean",
v5 orders the explanation posture → rate → hand position. Swap rate and hand
position to match the new table order.

**In §5.2 and §4.4, replace every occurrence:**

- `0.471` → `0.446 ± 0.026` (appears in §4.4, §5.2, abstract, conclusion)
- `0.740 to 0.789` → `0.746 to 0.800`
- `raises overall macro F1 from 0.740 to 0.789` → `raises overall macro F1 from
  0.746 ± 0.008 to 0.800 ± 0.010`

**Replace** (§4.4, end):

> Insufficient Pressing reaches 0.328 with a precision of 0.225, which is 3.4
> false positives for every true positive

**With:**

> Insufficient Pressing reaches 0.359 ± 0.034 across three runs, its precision
> ranging from 0.225 to 0.358 — between 1.8 and 3.4 false positives for every
> true positive, in every run

*Do not keep the bare 3.4: it is the worst of three runs and a reviewer who
recomputes from Table 4 will get a different figure. The range is both honest
and still decisive, because even the best run is unusable.*

**Strengthen the model-independence claim**, which three runs now support
properly. Replace:

> No architecture in Table 2 does appreciably better on the depth classes than
> any other

**With:**

> No architecture does appreciably better on the depth classes than any other,
> and no run does appreciably better than any other run of the same
> architecture: depth is the worst group in all three runs, and its
> run-to-run spread (0.026) is smaller than its distance from every other group
> (0.354 ± 0.033).

---

## 5. Section 4.5 — cross-subject transfer

**Replace Table 6 values and the sentence following:**

| Cohort | Windows | Macro F1 (n=3) |
|---|---|---|
| Original subject | 9,219 | 0.775 ± 0.007 |
| Other volunteers | 1,628 | **0.606 ± 0.007** |
| Gap | — | **0.169 ± 0.002** |

**Replace:**

> The 0.168 drop is measured on a small sample and should be read as an early
> estimate, not a settled figure.

**With:**

> The drop is 0.169 ± 0.002 across three runs — a spread of 0.002, which makes
> it the most stable quantity in the paper. It is still measured on a small
> sample of volunteers and the *level* should be read as an early estimate, but
> the *existence* and *size* of the gap are not seed-dependent.

*This is a genuine upgrade. A 0.169 drop that reproduces to within 0.002 across
three runs — across a seed change *and* a change of TF version and hardware —
is a much stronger statement than a single-run 0.168, and it costs you nothing
to say.*

---

## 6. Section 5.4 — Limitations

**Delete limitation 2 entirely:**

> 2. **Single seed.** Every benchmark figure comes from one training run. The
> TCN and CNN-BiLSTM differ by 0.001 macro F1 and cannot be separated without
> three to five seeds, which we have not run.

**Replace with:**

> 2. **Three runs, two seeds.** Benchmark figures are means over three
> independent training runs on a frozen split. Two runs share a run seed and
> differ in software version and hardware; the third varies the seed. The
> spread therefore mixes seed variance with implementation variance and does
> not separate them. Three runs are enough to establish that the top four
> architectures are indistinguishable and that the grouped pattern in Table 5
> is stable across both sources of variation; they are not enough to place
> tight confidence intervals on any single model, and standard deviations over
> n=3 are themselves imprecise.

**Amend limitation 3:**

> 3. **Corpus diversity.** 95.2% of the single-error corpus is one person, and
> the 0.606 ± 0.007 cross-subject figure rests on 1,628 windows from a small
> number of volunteers. The stability of the figure across runs bounds training
> variance, not sampling variance in the volunteer cohort.

*That last sentence pre-empts the obvious misreading of §4.5 — that ±0.007
means the 0.606 is precise. It does not, and saying so first is cheaper than
being told.*

**Amend limitation 1** to carry the new number:

> ...the depth classes reach 0.446 ± 0.026 and the system reports a ratio in
> centimetre units without a scale reference.

---

## 7. Section 6 — Conclusion

**Replace:**

> the best models reach 0.740 macro F1 per window and 0.756 per video across
> thirteen error classes, against 0.217 for an always-positive baseline,
> falling to 0.604 on volunteers the model has not seen.
>
> The result that matters is not which architecture wins — the top two are tied
> within 0.001 — but what the grouped results show. Body posture reaches 0.869,
> compression rate 0.748 and hand position 0.742, because each is a
> configuration or a timing that a skeleton represents directly. Compression
> depth reaches 0.471, with one class firing 3.4 false positives per true
> positive, because depth is a physical displacement in centimetres and a
> single uncalibrated camera does not produce centimetres.

**With:**

> over three training runs on a frozen split the leading models reach
> 0.746 ± 0.008 macro F1 per window and 0.756 ± 0.017 per video across thirteen
> error classes, against 0.217 for an always-positive baseline, falling to
> 0.606 ± 0.007 on volunteers the model has not seen.
>
> The result that matters is not which architecture wins. Three runs show the
> top four cannot be separated — the whole band they occupy is no wider than
> one of them is across seeds, and the selected model changes between runs. What survives that variance is the
> grouped pattern. Body posture reaches 0.874 ± 0.005, hand position
> 0.767 ± 0.022 and compression rate 0.736 ± 0.013, because each is a
> configuration or a timing that a skeleton represents directly. Compression
> depth reaches 0.446 ± 0.026 — worst in every run — with one class firing
> between 1.8 and 3.4 false positives per true positive, because depth is a
> physical displacement in centimetres and a single uncalibrated camera does
> not produce centimetres.

**Replace** `Removing the two depth classes raises overall macro F1 to 0.789`
**with** `Removing the two depth classes raises overall macro F1 to
0.800 ± 0.010`.

**Replace** the "physiological range is 3 to 7" clause as in §1 above.

---

## 8. Section 3 and elsewhere — small corrections

| Location | v5 | Correct to |
|---|---|---|
| §4.1 baselines | random at training prior 0.122 | 0.129 |
| §3.1 | "13 single-error action classes" | consistent; but §3.1 also says "projecting the 14 actions" — reconcile 13 vs 14 (13 error classes + 1 correct action = 14; state it) |
| §3.4 | split figures 49,341 / 10,559 / 10,847 | confirmed against run 3 — no change |
| §4.6 | "INT8 quantisation costs 0.003 macro F1 on the TCN" | confirm against run 3's quantisation audit before submission; it was measured on run 1 |

**§3.1, the 13-vs-14 wobble.** The sentence "projecting the 14 actions onto
clinical triples" arrives without warning after two mentions of 13 classes. Add
five words: "projecting the 14 actions — the 13 errors plus correct
compression — onto clinical triples". A reviewer who stops to work this out has
stopped reading your argument.

---

## 9. Figures to regenerate

Six figures carry run-1 numbers. Regenerate from
`figures/make_figures.py` and `figures/make_figures2.py`, both already updated
with three-run means and error bars:

| Figure | Change |
|---|---|
| Grouped macro F1 by dependency | Bars become means with error bars; hand position moves above rate; baseline line at 0.746 |
| Per-class F1 | Error bars from the sd column in §3 above |
| Model comparison | Now mean ± range per model — this is the figure that *shows* the tie |
| Cross-subject transfer | 0.775 / 0.606 with error bars |
| Depth-vs-rest gap | 0.354 ± 0.033 |
| Quantisation audit | Re-export from run 3 |

**Add the variance figure** (FINDINGS §10 item 10): seven models on the y-axis,
macro F1 on the x-axis, mean as a point and the three-run range as a whisker.
It makes the central methodological claim visible in one glance — the top four
whiskers overlap, the bottom three sit clear — and it is the figure most likely
to be reproduced in a review summary.

---

## 10. Two things to consider, not required

**The seed protocol deserves a sentence in §3.4.** You separate SPLIT_SEED from
RUN_SEED so that varying one does not vary both, which is the reason the
three-run spread is interpretable as training variance alone. That is a
methodological point most papers get wrong silently, and it costs two
sentences:

> Two seeds are kept separate. The split seed is frozen at 42 across all runs,
> so every run is scored on the identical test set; the run seed controls weight
> initialisation, shuffling and dropout and is varied. The spread across runs is
> therefore an estimate of training variance alone, uncontaminated by
> resampling the split.

**Double-blind: "a Kigali training provider" (§4.7) and the Kinyarwanda
language name.** The deletion block on page 1 already instructs their removal
and the note is thorough. Check that §4.7's body text is actually neutralised
at export, not just the title and author block — "Kigali" appears in §1
(citation context, defensible as related work) and in §4.7 (deployment site,
identifying). Replace the latter with "an urban training provider in a
low-resource setting" and the language with "a second national language" for
the initial submission.
