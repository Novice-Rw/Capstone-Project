#!/usr/bin/env python3
"""Generate publication figures for the CVC 2027 manuscript from the v3 run.

Every number here is read from the v3 artefacts in cpr_coach_checkpoints_v3/ or
from measurements recorded in the audit. Nothing is illustrative.

Output: figures/fig*.pdf (vector, for LaTeX) and figures/fig*.png (for Word).

Run:  python3 figures/make_figures.py
"""
import csv
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

HERE = Path(__file__).resolve().parent
CKPT = Path('/Users/kigali/Desktop/Capstone-Project/cpr_coach_checkpoints_v3')
OUT = HERE
OUT.mkdir(parents=True, exist_ok=True)

# ── Print style ────────────────────────────────────────────────────────────
# Springer LNNS is single-column, text width ~117 mm (4.6 in). Figures are
# sized to that so nothing is rescaled in the final PDF, which is what keeps
# label sizes honest.
COL = 4.6
plt.rcParams.update({
    'font.family': 'sans-serif',
    'font.size': 8,
    'axes.titlesize': 8.5,
    'axes.labelsize': 8,
    'xtick.labelsize': 7.5,
    'ytick.labelsize': 7.5,
    'legend.fontsize': 7.5,
    'axes.spines.top': False,
    'axes.spines.right': False,
    'axes.linewidth': 0.6,
    'xtick.major.width': 0.6,
    'ytick.major.width': 0.6,
    'grid.linewidth': 0.4,
    'grid.alpha': 0.35,
    'lines.linewidth': 1.6,
    'figure.dpi': 300,
    'savefig.dpi': 300,
    'savefig.bbox': 'tight',
    'savefig.pad_inches': 0.02,
})

# Validated categorical palette (dataviz reference instance, light mode).
# Assigned in fixed order, never cycled. All checks PASS; the contrast WARN is
# relieved by direct value labels on every mark.
C = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#4a3aa7', '#e34948']
INK, INK2, MUTED = '#1a1a19', '#52514e', '#8a8a85'


def save(fig, name):
    for ext in ('pdf', 'png'):
        fig.savefig(OUT / '{}.{}'.format(name, ext))
    plt.close(fig)
    print('  wrote {}.pdf / .png'.format(name))


# ═══════════════════════════════════════════════════════════════════════════
def fig_leakage():
    """Test-set contamination under the two grouping keys."""
    fig, ax = plt.subplots(figsize=(COL, 1.9))
    labels = ['Grouped by camera view\n(.../rNN/chK)', 'Grouped by performance\n(.../rNN)']
    vals = [98.4, 0.0]
    bars = ax.barh(labels, vals, height=0.5, color=[C[6], C[2]])
    for b, v, cnt in zip(bars, vals, ['670 / 681', '0 / 213']):
        ax.text(v + 2.5, b.get_y() + b.get_height() / 2,
                '{:.1f}%   ({})'.format(v, cnt), va='center', fontsize=8.5,
                fontweight='bold', color=INK)
    ax.set_xlim(0, 112)
    ax.set_xlabel('Test performances also present in training (%)')
    ax.xaxis.grid(True)
    ax.set_axisbelow(True)
    ax.invert_yaxis()
    save(fig, 'fig_leakage')


# ═══════════════════════════════════════════════════════════════════════════
def fig_models():
    """Macro F1 per architecture: three-run mean with the run-to-run range.

    Rebuilt for the three-run record. The earlier version plotted one run's
    bars with no spread, which cannot support the claim the caption makes --
    that the top four ranges overlap. Dot-and-whisker is the form that answers
    "do these intervals overlap?"; bars are for magnitude from zero.

    Values are the three-run means and observed min/max from the frozen-split
    record (manuscript Table 1). Hardcoded rather than read from
    benchmark_test_window.csv because that file holds a single run.
    """
    # (name, win_mean, win_min, win_max, vid_mean, vid_min, vid_max)
    ROWS = [
        ('ST-Transformer', 0.7393, 0.7207, 0.7546, 0.7487, 0.7279, 0.7756),
        ('TCN',            0.7393, 0.7349, 0.7425, 0.7538, 0.7493, 0.7626),
        ('CNN-BiLSTM',     0.7371, 0.7343, 0.7392, 0.7450, 0.7366, 0.7562),
        ('Conv1D',         0.7251, 0.7226, 0.7273, 0.7449, 0.7398, 0.7519),
        ('CNN-LSTM',       0.6938, 0.6903, 0.6985, 0.7081, 0.7043, 0.7138),
        ('BiLSTM',         0.5044, 0.4992, 0.5141, 0.5130, 0.5057, 0.5247),
        ('GRU',            0.4299, 0.4226, 0.4349, 0.4309, 0.4218, 0.4366),
    ]
    fig, ax = plt.subplots(figsize=(COL, 2.75))
    y = np.arange(len(ROWS))[::-1]          # best at the top
    off = 0.18

    # The axis is zoomed to where the data is. The always-positive baseline
    # (0.217) is deliberately NOT drawn: including it stretches x so far that
    # the overlapping top-four ranges -- the whole claim of the figure --
    # collapse to invisible ticks. It is in the caption and in Table 1.
    for series, (mi, me, ma), col, lab in (
            (0, (2, 1, 3), C[0], 'per window'),
            (1, (5, 4, 6), C[1], 'per video')):
        yy = y + (off if series == 0 else -off)
        lo = [r[mi] for r in ROWS]
        mu = [r[me] for r in ROWS]
        hi = [r[ma] for r in ROWS]
        ax.hlines(yy, lo, hi, color=col, lw=2.6, alpha=0.5, zorder=2)
        # 2px surface ring keeps the mean legible where whiskers overlap
        ax.plot(mu, yy, 'o', ms=5.0, color=col, mec='#fcfcfb', mew=1.2,
                zorder=3, label=lab, linestyle='none')

    # The band the top four occupy, and that one model spans it unaided.
    ax.axvspan(0.7207, 0.7546, color=MUTED, alpha=0.13, zorder=0, lw=0)
    # No leader line: any arrow into the band lands on a model's marker and
    # reads as a label for that model. The text sits in open space instead.
    ax.text(0.555, y[1] + 0.05,
            'shaded band = the span of all four\n'
            'top models, 0.721\u20130.755 \u2014 which is\n'
            'the ST-Transformer\u2019s own range\n'
            'across the three runs',
            ha='center', va='center', fontsize=6.5, color=INK2,
            linespacing=1.45)

    ax.set_yticks(y)
    ax.set_yticklabels([r[0] for r in ROWS])
    ax.set_xlabel('Macro F1   (point = mean of 3 runs, bar = observed range)')
    ax.set_xlim(0.40, 0.79)
    ax.set_ylim(-0.7, len(ROWS) - 0.35)
    ax.xaxis.grid(True)
    ax.set_axisbelow(True)
    ax.legend(frameon=False, loc='lower center', ncol=2,
              bbox_to_anchor=(0.5, -0.40), columnspacing=1.6,
              handlelength=1.2, fontsize=7.2)
    save(fig, 'fig_models')


def fig_observability():
    """Per-class F1 grouped by what 2-D pose can observe. Carries the argument."""
    # Three-run means with run-to-run range as the error bar (see FINDINGS.md).
    groups = [
        ('Posture',       0.874, 0.005),
        ('Hand position', 0.767, 0.022),
        ('Rate',          0.736, 0.013),
        ('Depth',         0.446, 0.026),
    ]
    fig, ax = plt.subplots(figsize=(COL, 2.2))
    names = [g[0] for g in groups]
    vals = [g[1] for g in groups]
    errs = [g[2] for g in groups]
    cols = [C[0], C[0], C[0], C[6]]
    bars = ax.bar(names, vals, width=0.52, color=cols,
                  yerr=errs, capsize=3,
                  error_kw=dict(ecolor=INK2, elinewidth=0.9, capthick=0.9))
    for b, v, e in zip(bars, vals, errs):
        ax.text(b.get_x() + b.get_width() / 2, v + e + 0.022,
                '{:.3f}'.format(v), ha='center', fontsize=8,
                fontweight='bold', color=INK)
    ax.axhline(0.746, color=MUTED, ls='--', lw=1.0)
    ax.text(-0.5, 0.945, 'all 13 classes  0.746 \u00b1 0.008   (n=3 runs)',
            ha='left', fontsize=6.8, color=MUTED)
    ax.set_ylabel('Macro F1')
    ax.set_ylim(0, 1.0)
    ax.yaxis.grid(True)
    ax.set_axisbelow(True)
    ax.set_xlim(-0.55, 4.35)
    ax.annotate('not recoverable\nfrom monocular\n2-D pose',
                xy=(3.3, 0.44), xytext=(3.62, 0.30), fontsize=6.8, color=INK2,
                ha='left', va='center', linespacing=1.35,
                arrowprops=dict(arrowstyle='->', color=INK2, lw=0.7))
    save(fig, 'fig_observability')


# ═══════════════════════════════════════════════════════════════════════════
def fig_ranking():
    """Architecture rank under the defective and corrected pipelines."""
    data = [('TCN', 1, 1), ('Conv1D', 2, 3), ('CNN-BiLSTM', 3, 2),
            ('CNN-LSTM', 4, 5), ('BiLSTM', 5, 6), ('ST-Transformer', 6, 4),
            ('GRU', 7, 7)]
    fig, ax = plt.subplots(figsize=(COL, 2.8))
    for i, (n, a, b) in enumerate(data):
        col = C[2] if a == b else (C[0] if b < a else C[1])
        ax.plot([0, 1], [a, b], '-o', color=col, markersize=4.5, lw=1.5)
        ax.text(-0.045, a, '{}  {}'.format(a, n), ha='right', va='center', fontsize=7.2)
        ax.text(1.045, b, '{}'.format(b), ha='left', va='center', fontsize=7.2)
    ax.set_xlim(-0.75, 1.18)
    ax.set_ylim(7.6, 0.4)
    ax.set_xticks([0, 1])
    ax.set_xticklabels(['Defective pipeline\n(leaked, mislabelled)',
                        'Corrected pipeline\n(v3)'])
    ax.set_yticks([])
    ax.spines['left'].set_visible(False)
    ax.set_title(r'Spearman $\rho$ = 0.857   ·   Kendall $\tau$ = 0.714',
                 fontsize=8, color=INK2, pad=8)
    save(fig, 'fig_ranking')


# ═══════════════════════════════════════════════════════════════════════════
def fig_invariance():
    """Feature response to a 300 px camera translation, technique unchanged."""
    fig, ax = plt.subplots(figsize=(COL, 1.9))
    labels = ['Original recoil term\n(absolute wrist height)',
              'Replacement\n(stroke-shape ratios)']
    vals = [43.8, 0.0]
    bars = ax.barh(labels, vals, height=0.5, color=[C[6], C[2]])
    for b, v in zip(bars, vals):
        ax.text(v + 1.3, b.get_y() + b.get_height() / 2, '{:+.1f}%'.format(v),
                va='center', fontsize=9, fontweight='bold', color=INK)
    ax.set_xlim(0, 52)
    ax.set_xlabel('Feature shift under a 300 px camera translation (%)')
    ax.xaxis.grid(True)
    ax.set_axisbelow(True)
    ax.invert_yaxis()
    save(fig, 'fig_invariance')


# ═══════════════════════════════════════════════════════════════════════════
def fig_curves():
    """Validation loss per architecture, from the recorded training logs."""
    order = ['TCN', 'CNN_BiLSTM', 'Conv1D', 'ST_Transformer',
             'CNN_LSTM', 'BiLSTM', 'GRU']
    fig, ax = plt.subplots(figsize=(COL, 2.4))
    for i, m in enumerate(order):
        p = CKPT / '{}_log.csv'.format(m)
        if not p.exists():
            continue
        rows = list(csv.DictReader(open(p)))
        vl = [float(r['val_loss']) for r in rows]
        ax.plot(range(1, len(vl) + 1), vl, color=C[i],
                label=m.replace('_', '-'))
        ax.plot(len(vl), vl[-1], 'o', color=C[i], markersize=3.5)
    ax.set_xlabel('Epoch')
    ax.set_ylabel('Validation loss')
    ax.yaxis.grid(True)
    ax.set_axisbelow(True)
    ax.legend(frameon=False, ncol=2, loc='upper right')
    save(fig, 'fig_curves')


# ═══════════════════════════════════════════════════════════════════════════
def fig_stroke():
    """Stroke-detector calibration: smoothing and hysteresis vs implied rate."""
    sweep = [(1, 0.00, 442, 0), (3, 0.04, 154, 57), (5, 0.04, 118, 77),
             (7, 0.02, 119, 78)]
    fig, ax = plt.subplots(figsize=(COL, 2.1))
    labels = ['no smoothing\nno hysteresis', 'smooth 3\nhyst 0.04',
              'smooth 5\nhyst 0.04', 'smooth 7\nhyst 0.02']
    cpm = [s[2] for s in sweep]
    cols = [C[6], C[3], C[2], C[2]]
    bars = ax.bar(labels, cpm, width=0.5, color=cols)
    for b, v in zip(bars, cpm):
        ax.text(b.get_x() + b.get_width() / 2, v + 9, '{}'.format(v),
                ha='center', fontsize=8, fontweight='bold', color=INK)
    ax.axhspan(100, 120, color=C[2], alpha=0.13, zorder=0)
    ax.set_xlim(-0.55, 4.5)
    ax.text(3.62, 110, 'guideline\nband\n100\u2013120', ha='left', va='center',
            fontsize=6.8, color=INK2, linespacing=1.35)
    ax.set_ylabel('Implied rate (compressions/min)')
    ax.set_ylim(0, 500)
    ax.yaxis.grid(True)
    ax.set_axisbelow(True)
    save(fig, 'fig_stroke')


# ═══════════════════════════════════════════════════════════════════════════
def fig_crosssubject():
    """In-domain vs unseen-volunteer performance."""
    fig, ax = plt.subplots(figsize=(COL * 0.62, 2.1))
    labels = ['Original\nsubject\n(n=9,219)', 'Unseen\nvolunteers\n(n=1,628)']
    vals = [0.772, 0.604]
    bars = ax.bar(labels, vals, width=0.45, color=[C[0], C[1]])
    for b, v in zip(bars, vals):
        ax.text(b.get_x() + b.get_width() / 2, v + 0.02, '{:.3f}'.format(v),
                ha='center', fontsize=9, fontweight='bold', color=INK)
    ax.annotate('', xy=(1.34, 0.604), xytext=(1.34, 0.772),
                arrowprops=dict(arrowstyle='<->', color=INK2, lw=0.8))
    ax.plot([0, 1.34], [0.772, 0.772], color=INK2, lw=0.5, ls=':')
    ax.plot([1, 1.34], [0.604, 0.604], color=INK2, lw=0.5, ls=':')
    ax.text(1.42, 0.688, '\u22120.168', fontsize=7.5, color=INK2, va='center')
    ax.set_xlim(-0.6, 1.95)
    ax.set_ylabel('Macro F1')
    ax.set_ylim(0, 0.95)
    ax.yaxis.grid(True)
    ax.set_axisbelow(True)
    save(fig, 'fig_crosssubject')


if __name__ == '__main__':
    print('Generating figures into {}'.format(OUT))
    fig_leakage()
    fig_models()
    fig_observability()
    fig_ranking()
    fig_invariance()
    fig_curves()
    fig_stroke()
    fig_crosssubject()
    print('done')
