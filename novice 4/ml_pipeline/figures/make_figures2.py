#!/usr/bin/env python3
"""Second figure set for the CVC 2027 manuscript.

Covers the proposed figures that are computable from data already in hand:
per-class ranking, precision-recall scatter, the camera-geometry schematic,
the field-session composite, session sizes, label co-occurrence, and the
invariance traces.

Run:  python3 figures/make_figures2.py
"""
import csv
import re
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

HERE = Path(__file__).resolve().parent
ANN = Path('/Users/kigali/Desktop/Capstone-Project/cpr_coach_data/ann')
OUT = HERE

COL = 4.6
plt.rcParams.update({
    'font.family': 'sans-serif', 'font.size': 8, 'axes.titlesize': 8.5,
    'axes.labelsize': 8, 'xtick.labelsize': 7.5, 'ytick.labelsize': 7.5,
    'legend.fontsize': 7.5, 'axes.spines.top': False, 'axes.spines.right': False,
    'axes.linewidth': 0.6, 'xtick.major.width': 0.6, 'ytick.major.width': 0.6,
    'grid.linewidth': 0.4, 'grid.alpha': 0.35, 'lines.linewidth': 1.6,
    'figure.dpi': 300, 'savefig.dpi': 300, 'savefig.bbox': 'tight',
    'savefig.pad_inches': 0.02,
})
C = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#4a3aa7', '#e34948']
INK, INK2, MUTED = '#1a1a19', '#52514e', '#8a8a85'

# Per-class results. F1 is the MEAN over the three runs (FINDINGS.md 3.4);
# precision and recall are from run 3, the most recent, because a mean of
# ratios across runs that selected different models would not correspond to
# any single confusion matrix. The PR scatter is labelled accordingly.
# (id, name, precision_r3, recall_r3, f1_mean3, f1_sd3, group)
PERCLASS = [
    (8,  'Standing',              0.975, 0.953, 0.961, 0.005, 'posture'),
    (5,  'Tilting Arms',          0.970, 0.928, 0.946, 0.005, 'posture'),
    (4,  'Bending Arms',          0.948, 0.946, 0.944, 0.005, 'posture'),
    (3,  'Single Hand',           0.980, 0.902, 0.935, 0.009, 'hand'),
    (11, 'Slow Frequency',        0.796, 0.820, 0.816, 0.033, 'rate'),
    (2,  'Clenching Hands',       0.761, 0.775, 0.740, 0.025, 'hand'),
    (1,  'Overlap Hands',         0.748, 0.746, 0.739, 0.012, 'hand'),
    (13, 'Random Position',       0.768, 0.737, 0.731, 0.049, 'hand'),
    (9,  'Wrong Position',        0.743, 0.687, 0.693, 0.032, 'hand'),
    (6,  'Jump Pressing',         0.678, 0.654, 0.655, 0.011, 'rate'),
    (7,  'Squatting',             0.666, 0.651, 0.646, 0.012, 'posture'),
    (12, 'Excessive Pressing',    0.401, 0.669, 0.533, 0.070, 'depth'),
    (10, 'Insufficient Pressing', 0.358, 0.444, 0.359, 0.034, 'depth'),
]
GC = {'posture': C[0], 'rate': C[2], 'hand': C[3], 'depth': C[6]}

# The 13 field sessions, verbatim from the export.
FIELD = [
    (67, 'P003', 40, 61, 119.8, 5.2456, 0.7034), (68, 'P003', 15, 5, 93.8, 7.2614, 0.318),
    (69, 'P003', 17, 4, 50.8, 0.2983, 0.5877), (71, 'P003', 22, 19, 140.6, 3.797, 0.6061),
    (72, 'P002', 14, 10, 106.1, 3.5789, 0.729), (73, 'P004', 66, 71, 123.0, 1.0497, 0.6816),
    (74, 'P007', 13, 13, 136.2, 1.628, 0.7321), (75, 'P007', 52, 60, 115.0, 1.1454, 0.5298),
    (76, 'P009', 17, 25, 138.4, 3.1983, 0.578), (77, 'P009', 46, 19, 76.4, 2.5236, 0.5877),
    (78, 'P011', 56, 61, 158.8, 3.2434, 0.8178), (79, 'P012', 77, 90, 122.8, 3.4808, 0.4503),
    (80, 'P005', 42, 51, 134.1, 0.7408, 0.5959),
]


def save(fig, name):
    for ext in ('pdf', 'png'):
        fig.savefig(OUT / '{}.{}'.format(name, ext))
    plt.close(fig)
    print('  wrote {}'.format(name))


# ═══════════════════════════════════════════════════════════════════════════
def fig_perclass():
    """13 per-class F1 bars in rank order, coloured by group."""
    fig, ax = plt.subplots(figsize=(COL, 3.1))
    rows = sorted(PERCLASS, key=lambda r: r[4])
    y = np.arange(len(rows))
    ax.barh(y, [r[4] for r in rows], height=0.62,
            color=[GC[r[6]] for r in rows],
            xerr=[r[5] for r in rows], capsize=2,
            error_kw=dict(ecolor=INK2, elinewidth=0.8, capthick=0.8))
    for i, r in enumerate(rows):
        ax.text(r[4] + r[5] + 0.016, i, '{:.2f}'.format(r[4]), va='center',
                fontsize=6.8, color=INK2)
    ax.set_yticks(y)
    ax.set_yticklabels([r[1] for r in rows])
    ax.set_xlabel('F1  (mean of 3 runs, bars show run-to-run range)')
    ax.set_xlim(0, 1.06)
    ax.xaxis.grid(True)
    ax.set_axisbelow(True)
    handles = [plt.Rectangle((0, 0), 1, 1, color=GC[k])
               for k in ['posture', 'rate', 'hand', 'depth']]
    ax.legend(handles, ['posture', 'rate', 'hand position', 'depth'],
              frameon=False, loc='lower right', fontsize=7)
    save(fig, 'fig_perclass')


# ═══════════════════════════════════════════════════════════════════════════
def fig_pr():
    """Precision-recall scatter with iso-F1 contours."""
    fig, ax = plt.subplots(figsize=(COL, 3.0))
    gp, gr = np.meshgrid(np.linspace(0.02, 1, 260), np.linspace(0.02, 1, 260))
    f1 = 2 * gp * gr / (gp + gr)
    cs = ax.contour(gp, gr, f1, levels=[0.3, 0.5, 0.7, 0.9],
                    colors=MUTED, linewidths=0.5, linestyles=':')
    ax.clabel(cs, fmt='F1=%.1f', fontsize=6, inline=True)
    for _, name, p, r, f, sd, g in PERCLASS:
        ax.plot(p, r, 'o', color=GC[g], markersize=5.5,
                markeredgecolor='white', markeredgewidth=0.7)
    # label only the extremes; the rest are identified by the table
    for _, name, p, r, f, sd, g in PERCLASS:
        if name in ('Insufficient Pressing', 'Squatting', 'Standing'):
            ax.annotate(name, (p, r), textcoords='offset points',
                        xytext=(8, -3), fontsize=6.8, color=INK2)
    ax.set_xlabel('Precision  (run 3)')
    ax.set_ylabel('Recall  (run 3)')
    ax.set_xlim(0.30, 1.02)
    ax.set_ylim(0.40, 1.02)
    ax.grid(True)
    ax.set_axisbelow(True)
    save(fig, 'fig_pr')


# ═══════════════════════════════════════════════════════════════════════════
def fig_geometry():
    """Why a camera near the compression axis cannot see compression depth."""
    fig = plt.figure(figsize=(COL, 3.4))
    gs = fig.add_gridspec(2, 1, height_ratios=[1.05, 1], hspace=0.55)
    axl, axr = fig.add_subplot(gs[0]), fig.add_subplot(gs[1])

    # ── top: the geometry, side view ──────────────────────────────────────
    axl.plot([0.10, 0.62], [0.30, 0.30], color=INK, lw=2.4)
    axl.text(0.36, 0.20, 'chest', ha='center', fontsize=7, color=INK2)
    axl.annotate('', xy=(0.36, 0.30), xytext=(0.36, 0.60),
                 arrowprops=dict(arrowstyle='<->', color=C[6], lw=1.8))
    axl.text(0.315, 0.45, '5 cm', fontsize=7, color=C[6], ha='right')

    # side-on camera: sees the full excursion
    axl.plot([0.36, 0.95], [0.45, 0.45], color=C[2], lw=1.1, ls='--')
    axl.plot(0.97, 0.45, 's', color=C[2], markersize=7)
    axl.text(0.97, 0.30, 'side-on\n100% visible', ha='center', va='top',
             fontsize=6.6, color=C[2], linespacing=1.3)

    # overhead camera: sees almost none of it
    axl.plot([0.36, 0.52], [0.45, 0.93], color=C[6], lw=1.1, ls='--')
    axl.plot(0.535, 0.96, 's', color=C[6], markersize=7)
    axl.text(0.60, 0.90, 'overhead\n17% visible', ha='left', fontsize=6.6,
             color=C[6], linespacing=1.3)

    # arc from the chest plane up to the overhead sight line
    _a = np.radians(np.linspace(0, 71.6, 60))
    axl.plot(0.36 + 0.13 * np.cos(_a), 0.45 + 0.13 * np.sin(_a) * 0.62,
             color=INK2, lw=0.7)
    axl.text(0.515, 0.50, r'$\theta$', fontsize=8.5, color=INK2)

    axl.set_xlim(0.02, 1.30)
    axl.set_ylim(0.10, 1.06)
    axl.axis('off')
    axl.set_title(r'observed displacement $\propto$ true depth $\times\ \cos\theta$',
                  fontsize=7.5, color=INK, pad=2)

    # ── bottom: the attenuation ───────────────────────────────────────────
    th = np.linspace(0, 90, 300)
    axr.plot(th, np.cos(np.radians(th)) * 100, color=C[0])
    axr.axvspan(55, 80, color=C[6], alpha=0.13)
    axr.text(67.5, 74, 'typical handheld\nframing', ha='center', fontsize=6.4,
             color=INK2, linespacing=1.3)
    for a in (0, 60, 80):
        v = np.cos(np.radians(a)) * 100
        axr.plot(a, v, 'o', color=C[0], markersize=4.5, zorder=4)
        axr.annotate('{:.0f}%'.format(v), (a, v), textcoords='offset points',
                     xytext=(5, 6), fontsize=6.8, color=INK, fontweight='bold')
    axr.set_xlabel(r'Camera elevation above the chest plane, $\theta$ (deg)')
    axr.set_ylabel('Compression\nvisible (%)', linespacing=1.3)
    axr.set_xlim(-2, 92)
    axr.set_ylim(0, 118)
    axr.grid(True)
    axr.set_axisbelow(True)
    save(fig, 'fig_geometry')


# ═══════════════════════════════════════════════════════════════════════════
def fig_field():
    """Per-session depth, rate and compression fraction against their targets."""
    fig, axes = plt.subplots(3, 1, figsize=(COL, 3.5), sharex=False)
    rng = np.random.default_rng(3)

    specs = [
        (5, 'Depth (cm)', (5.0, 6.0), 0, 8, 'depth'),
        (4, 'Rate (cpm)', (100, 120), 40, 170, 'rate'),
        (6, 'Compression fraction', (0.60, 0.92), 0.25, 0.92, 'frac'),
    ]
    for ax, (idx, lbl, band, lo, hi, kind) in zip(axes, specs):
        vals = [s[idx] for s in FIELD]
        inb = [(band[0] <= v <= band[1]) for v in vals]
        ax.axvspan(band[0], band[1], color=C[2], alpha=0.16, zorder=0)
        jit = rng.uniform(-0.16, 0.16, len(vals))
        ax.scatter([v for v, k in zip(vals, inb) if k],
                   [j for j, k in zip(jit, inb) if k],
                   s=26, color=C[2], zorder=3, edgecolor='white', linewidth=0.6)
        ax.scatter([v for v, k in zip(vals, inb) if not k],
                   [j for j, k in zip(jit, inb) if not k],
                   s=26, color=C[6], zorder=3, edgecolor='white', linewidth=0.6)
        ax.set_xlim(lo, hi)
        ax.set_ylim(-0.42, 0.42)
        ax.set_yticks([])
        ax.set_ylabel(lbl, rotation=0, ha='right', va='center', labelpad=6)
        ax.spines['left'].set_visible(False)
        ax.xaxis.grid(True)
        ax.set_axisbelow(True)
        ax.text(0.995, 0.80, '{} of {} in target'.format(sum(inb), len(vals)),
                transform=ax.transAxes, ha='right', fontsize=6.8, color=INK2)
    axes[0].set_title('Each point is one of 13 field sessions; band = guideline target',
                      fontsize=7, color=INK2, pad=5)
    save(fig, 'fig_field')


# ═══════════════════════════════════════════════════════════════════════════
def fig_sessions():
    """Session duration against compressions delivered."""
    fig, ax = plt.subplots(figsize=(COL, 2.3))
    dur = [s[2] for s in FIELD]
    cnt = [s[3] for s in FIELD]
    short = [d < 20 for d in dur]
    ax.axvspan(0, 20, color=C[6], alpha=0.11)
    ax.scatter([d for d, s in zip(dur, short) if not s],
               [c for c, s in zip(cnt, short) if not s],
               s=34, color=C[0], edgecolor='white', linewidth=0.7, zorder=3)
    ax.scatter([d for d, s in zip(dur, short) if s],
               [c for c, s in zip(cnt, short) if s],
               s=34, color=C[6], edgecolor='white', linewidth=0.7, zorder=3)
    ax.text(10, 86, '5 sessions\nunder 20 s', ha='center', fontsize=6.8,
            color=C[6], linespacing=1.3)
    ax.set_xlabel('Session duration (s)')
    ax.set_ylabel('Compressions delivered')
    ax.set_xlim(0, 85)
    ax.set_ylim(0, 100)
    ax.grid(True)
    ax.set_axisbelow(True)
    sec = ax.secondary_xaxis('top', functions=(lambda x: x / 2.4, lambda x: x * 2.4))
    sec.set_xlabel('Inference windows at 2.4 s', fontsize=7.5)
    save(fig, 'fig_sessions')


# ═══════════════════════════════════════════════════════════════════════════
def fig_cooccurrence():
    """How often each pair of error classes is demonstrated together."""
    names = [None, 'Overlap Hands', 'Clenching', 'Single Hand', 'Bending Arms',
             'Tilting Arms', 'Jump Press', 'Squatting', 'Standing',
             'Wrong Pos.', 'Insufficient', 'Slow Freq.', 'Excessive',
             'Random Pos.']
    M = np.zeros((13, 13), dtype=int)
    for fn in ['double_errors_testlist.txt', 'triquad_errors_testlist.txt']:
        for line in (ANN / fn).read_text().splitlines():
            p = line.split()
            if len(p) < 4:
                continue
            ids = sorted({int(x) for x in p[2:] if 1 <= int(x) <= 13})
            for a in range(len(ids)):
                for b in range(len(ids)):
                    M[ids[a] - 1, ids[b] - 1] += 1
    np.fill_diagonal(M, 0)

    fig, ax = plt.subplots(figsize=(COL, 4.0))
    im = ax.imshow(M, cmap='Blues', aspect='equal')
    ax.set_xticks(range(13))
    ax.set_yticks(range(13))
    ax.set_xticklabels(names[1:], rotation=55, ha='right', fontsize=6.4)
    ax.set_yticklabels(names[1:], fontsize=6.4)
    for i in range(13):
        for j in range(13):
            if M[i, j]:
                ax.text(j, i, M[i, j], ha='center', va='center', fontsize=5.0,
                        color='white' if M[i, j] > M.max() * 0.55 else INK2)
    cb = fig.colorbar(im, ax=ax, fraction=0.045, pad=0.03)
    cb.set_label('videos demonstrating both', fontsize=7)
    cb.ax.tick_params(labelsize=6.5)
    ax.set_title('3,312 of 5,664 videos carry 2-4 simultaneous errors',
                 fontsize=7.5, color=INK2, pad=6)
    for s in ax.spines.values():
        s.set_visible(False)
    save(fig, 'fig_cooccurrence')


if __name__ == '__main__':
    print('Generating second figure set into {}'.format(OUT))
    fig_perclass()
    fig_pr()
    fig_geometry()
    fig_field()
    fig_sessions()
    fig_cooccurrence()
    print('done')
