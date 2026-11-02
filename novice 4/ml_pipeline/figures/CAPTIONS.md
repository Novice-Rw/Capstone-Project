# Figure captions — CVC 2027 manuscript (v7)

`make_figures.py` and `make_figures2.py` emit fourteen figures. **Five go in the
manuscript**; the rest are working figures kept for the record and are NOT
kept in step with the paper. Each is emitted as `.pdf` (vector, for LaTeX) and
`.png` (Word), sized to 4.6 in — Springer LNNS single-column text width — so
nothing is rescaled and label sizes stay honest.

## In the manuscript

| v7 figure | File | Source |
|---|---|---|
| Fig. 1 | *(diagram, drawn separately)* | TCN architecture |
| Fig. 2 | *(diagram, drawn separately)* | deployed pipeline |
| Fig. 3 | `fig_models` | three-run means + ranges, Table 1 |
| Fig. 4 | `fig_observability` | Table 3 |
| Fig. 5 | `fig_field` | 13 field sessions |
| Fig. 6 | `fig_invariance` | 300 px translation measurement |
| Fig. 7 | `fig_geometry` | cos(elevation) geometry |

> **Fig. 3.** Macro F1 per architecture, mean and run-to-run range over three
> runs. The top four ranges overlap; the bottom three sit clear of them.

Dot-and-whisker, not bars: the claim is whether intervals overlap, and bars
encode magnitude from zero. The x-axis is zoomed to the data — drawing the
0.217 baseline stretches x until the top-four overlap becomes invisible, so the
baseline lives in the caption and Table 1 instead.

> **Fig. 4.** Macro F1 grouped by what the feature representation can observe,
> mean and range over three runs. Depth is the only group below the all-class
> mean.

**The figure that carries the paper's argument.** Depth 0.446 ± 0.026 against
an all-class mean of 0.746 ± 0.008. Colour is reinforcing only — every bar is
directly labelled and the depth bar is annotated, so identity never rests on
hue alone.

> **Fig. 5.** Field deployment: per-session compression rate, chest compression
> fraction and reported depth against their guideline targets, 13 sessions.

In-target colouring sits at CVD ΔE 6.9 (deutan), which is legal only with
secondary encoding. Two are present: position inside the shaded target band,
and the direct "N of 13 in target" count on each panel. Do not remove either.

> **Fig. 6.** Feature response to a 300-pixel camera translation with technique
> unchanged. The replacement term is invariant by construction.

> **Fig. 7.** Why depth is unrecoverable: observed displacement scales with the
> cosine of camera elevation above the chest plane. Typical handheld framing
> costs half the movement.

## Working figures — not in the manuscript, not kept current

`fig_leakage`, `fig_ranking`, `fig_curves`, `fig_stroke`, `fig_crosssubject`,
`fig_perclass`, `fig_pr`, `fig_sessions`, `fig_cooccurrence`.

**`fig_crosssubject` carries run-1 values (0.772 / 0.604).** The manuscript
reports the three-run figures in Table 5 (0.775 ± 0.007 / 0.606 ± 0.007).
Regenerate it before using it anywhere.
