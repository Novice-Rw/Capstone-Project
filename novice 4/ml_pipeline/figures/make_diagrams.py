#!/usr/bin/env python3
"""Schematic diagrams for the CVC 2027 manuscript: Fig. 1 and Fig. 2.

These are the two figures that are drawn rather than measured. Every label is
read off build/cells/08_stage7.py (architecture) or the deployed client
(pipeline) -- nothing here is decorative.

Run:  python3 figures/make_diagrams.py
"""
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

OUT = Path(__file__).resolve().parent
COL = 4.6                      # Springer LNNS single-column text width, inches

plt.rcParams.update({
    'font.family': 'sans-serif', 'font.size': 8,
    'figure.dpi': 300, 'savefig.dpi': 300,
    'savefig.bbox': 'tight', 'savefig.pad_inches': 0.02,
})

# Same validated categorical palette as the measured figures, so the figure set
# reads as one system.
C = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#4a3aa7', '#e34948']
INK, INK2, MUTED = '#1a1a19', '#52514e', '#8a8a85'
SURF = '#fcfcfb'


def box(ax, x, y, w, h, label, sub=None, fc='#ffffff', ec=INK2, lw=0.8,
        fs=7.0, subfs=6.2, bold=False, tc=INK):
    ax.add_patch(FancyBboxPatch(
        (x, y), w, h, boxstyle='round,pad=0.008,rounding_size=0.018',
        fc=fc, ec=ec, lw=lw, zorder=2))
    cy = y + h / 2 + (0.028 if sub else 0)
    ax.text(x + w / 2, cy, label, ha='center', va='center', fontsize=fs,
            color=tc, zorder=3, fontweight='bold' if bold else 'normal',
            linespacing=1.25)
    if sub:
        ax.text(x + w / 2, y + h / 2 - 0.040, sub, ha='center', va='center',
                fontsize=subfs, color=INK2, zorder=3, linespacing=1.25)


def arrow(ax, x0, y0, x1, y1, color=MUTED, lw=0.9, style='-|>', rad=0.0):
    ax.add_patch(FancyArrowPatch(
        (x0, y0), (x1, y1), arrowstyle=style, mutation_scale=7,
        color=color, lw=lw, zorder=1,
        connectionstyle='arc3,rad={}'.format(rad),
        shrinkA=1.5, shrinkB=1.5))


# ═══════════════════════════════════════════════════════════════════════════
def fig_arch():
    """Fig. 1 -- the deployed TCN.

    Values from build/cells/08_stage7.py: Input(60, 19); four residual blocks
    at dilation 1, 2, 4, 8, each two causal Conv1D(64, k=3) + BN +
    SpatialDropout(0.2) then a residual add; GAP; Dense(64, relu);
    Dropout(0.3); Dense(13, sigmoid). Receptive field
    1 + sum(2*(k-1)*d) = 61 frames, which is why the text can say the schedule
    covers the whole 60-frame window.
    """
    fig, ax = plt.subplots(figsize=(COL, 3.05))
    ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off')

    # Vertical bands, kept disjoint on purpose:
    #   0.86-1.00 bracket text | 0.66-0.84 row A | 0.47-0.58 block callout
    #   0.20-0.38 row B (head) | 0.00-0.16 output note
    yA, hA = 0.660, 0.180
    box(ax, 0.006, yA, 0.150, hA, 'Input', '60 × 19', fc='#f2f4f7',
        fs=6.8, subfs=6.0)
    xs = [0.198, 0.362, 0.526, 0.690]
    for x, d in zip(xs, [1, 2, 4, 8]):
        box(ax, x, yA, 0.136, hA, 'Residual\nblock', 'dilation {}'.format(d),
            fc='#eaf2fd', ec=C[0], lw=0.9, fs=6.6, subfs=5.9)
    arrow(ax, 0.156, yA + hA / 2, 0.198, yA + hA / 2)
    for x in xs[:-1]:
        arrow(ax, x + 0.136, yA + hA / 2, x + 0.164, yA + hA / 2)

    ybr = yA + hA + 0.030
    ax.plot([0.198, 0.826], [ybr, ybr], color=MUTED, lw=0.7)
    for xv in (0.198, 0.826):
        ax.plot([xv, xv], [ybr - 0.020, ybr], color=MUTED, lw=0.7)
    ax.text(0.512, ybr + 0.016,
            'dilations 1·2·4·8 → receptive field 61 frames, so every prediction\n'
            'sees the whole 60-frame window without recurrence',
            ha='center', va='bottom', fontsize=5.9, color=INK2, linespacing=1.3)

    # ── block internals: its own band, full width, nothing else in it ─────
    yC, hC = 0.452, 0.132
    ax.add_patch(FancyBboxPatch(
        (0.006, yC), 0.988, hC,
        boxstyle='round,pad=0.005,rounding_size=0.012',
        fc='#fafaf8', ec='#d8d7d0', lw=0.7, zorder=2))
    ax.text(0.500, yC + hC - 0.026, 'inside one block', ha='center',
            va='center', fontsize=5.8, color=MUTED, style='italic', zorder=3)
    ax.text(0.500, yC + 0.058,
            '2 × [ causal Conv1D(64, k=3, dilated) → BatchNorm → SpatialDropout 0.2 ]   ⊕ skip',
            ha='center', va='center', fontsize=5.8, color=INK2, zorder=3)
    ax.text(0.500, yC + 0.022,
            'the skip is a 1×1 convolution on block 1 only, where 19 channels must meet 64',
            ha='center', va='center', fontsize=5.3, color=MUTED, zorder=3)

    # elbow: last block -> down the right margin -> into the head band
    ax.plot([0.826, 0.940, 0.940], [yA + hA / 2, yA + hA / 2, 0.392],
            color=MUTED, lw=0.9, solid_capstyle='round', zorder=1)
    arrow(ax, 0.940, 0.392, 0.940, 0.362)

    # ── row B: the head, running right to left ────────────────────────────
    yB, hB = 0.196, 0.166
    for (lab, sub, fc, ec, fs), x, w in zip(
            [('Global average\npool', '60 × 64  →  64', '#ffffff', INK2, 6.6),
             ('Dense 64\nReLU', 'dropout 0.3', '#ffffff', INK2, 6.6),
             ('Dense 13\nsigmoid', 'one unit per error class', '#eafaf3', C[2], 6.6)],
            [0.690, 0.416, 0.086], [0.262, 0.226, 0.276]):
        box(ax, x, yB, w, hB, lab, sub, fc=fc, ec=ec,
            lw=0.9 if ec != INK2 else 0.8, fs=fs, subfs=5.8)
    arrow(ax, 0.690, yB + hB / 2, 0.642, yB + hB / 2)
    arrow(ax, 0.416, yB + hB / 2, 0.362, yB + hB / 2)

    ax.text(0.224, yB - 0.030,
            'multi-label: the thirteen units fire independently,\n'
            'and all thirteen zero means a correct compression',
            ha='center', va='top', fontsize=5.9, color=C[2], linespacing=1.35)
    ax.text(0.994, yB - 0.030, '98,509 parameters\n0.132 MB as INT8',
            ha='right', va='top', fontsize=5.9, color=MUTED, linespacing=1.35)

    for ext in ('pdf', 'png'):
        fig.savefig(OUT / 'fig_arch.{}'.format(ext))
    plt.close(fig)
    print('  wrote fig_arch.pdf / .png   (Fig. 1)')


# ═══════════════════════════════════════════════════════════════════════════
def fig_pipeline():
    """Fig. 2 -- the deployed pipeline.

    Replaces docs/novice_cpr_ai_pipeline.svg, which describes the v2 service
    (12 features, three softmax heads) and contradicts Sections 3.1-3.2.
    Stage labels follow Section 3.6 of the manuscript.
    """
    fig, ax = plt.subplots(figsize=(COL, 2.46))
    ax.set_xlim(0, 1); ax.set_ylim(0, 1); ax.axis('off')

    # ── device boundary: everything above it needs no network ─────────────
    ybound = 0.452
    ax.plot([0.0, 1.0], [ybound, ybound], color='#c9c8c0', lw=0.8,
            ls=(0, (4, 3)), zorder=0)
    ax.text(0.004, 0.962, 'in the browser — runs with no network',
            ha='left', va='top', fontsize=5.8, color=MUTED, style='italic')
    ax.text(0.996, ybound - 0.016, 'hosted endpoint',
            ha='right', va='top', fontsize=5.8, color=MUTED, style='italic')

    # ── browser lane ──────────────────────────────────────────────────────
    yT, hT = 0.700, 0.185
    lane = [('Camera', '25 fps', 0.004, 0.170),
            ('Pose\nestimation', 'in browser', 0.204, 0.190),
            ('Feature\nextraction', '19 scalars / frame', 0.428, 0.240),
            ('60-frame\nbuffer', '2.4 s', 0.702, 0.180)]
    for lab, sub, x, w in lane:
        box(ax, x, yT, w, hT, lab, sub, fc='#eaf2fd', ec=C[0], lw=0.9,
            fs=6.5, subfs=5.8)
    for (l1, s1, x1, w1), (l2, s2, x2, w2) in zip(lane, lane[1:]):
        arrow(ax, x1 + w1, yT + hT / 2, x2, yT + hT / 2)

    # ── down: the POST, and what does NOT go with it ──────────────────────
    ax.plot([0.882, 0.952, 0.952], [yT, yT - 0.045, 0.342],
            color=MUTED, lw=0.9, solid_capstyle='round', zorder=1)
    arrow(ax, 0.952, 0.342, 0.952, 0.316)
    ax.text(0.938, ybound + 0.105,
            'POST every ~600 ms\nfeatures only — no video\nleaves the device',
            ha='right', va='center', fontsize=5.8, color=C[1], linespacing=1.35)

    # ── hosted lane, right to left ────────────────────────────────────────
    yH, hH = 0.150, 0.170
    host = [('Saved feature scaler', 'asserted before every pass',
             0.690, 0.258),
            ('TCN', '13-unit sigmoid', 0.452, 0.200),
            ('Per-class labels\n+ confidences', 'returned to the client',
             0.152, 0.272)]
    for lab, sub, x, w in host:
        box(ax, x, yH, w, hH, lab, sub, fc='#fdf1ea', ec=C[1], lw=0.9,
            fs=6.5, subfs=5.5)
    arrow(ax, 0.690, yH + hH / 2, 0.652, yH + hH / 2)
    arrow(ax, 0.452, yH + hH / 2, 0.424, yH + hH / 2)

    # ── back up to the trainee ────────────────────────────────────────────
    ax.plot([0.152, 0.062, 0.062], [yH + hH / 2, yH + hH / 2, yT - 0.040],
            color=MUTED, lw=0.9, solid_capstyle='round', zorder=1)
    arrow(ax, 0.062, yT - 0.040, 0.062, yT - 0.008)
    ax.text(0.086, ybound + 0.105,
            'skeletal overlay, running readouts,\nand an English / Kinyarwanda\nspoken cue',
            ha='left', va='center', fontsize=5.8, color=C[2], linespacing=1.35)

    ax.text(0.5, 0.020,
            'Session metrics and landmark coordinates are stored for consenting '
            'participants. No video is recorded or sent.',
            ha='center', va='bottom', fontsize=5.6, color=MUTED)

    for ext in ('pdf', 'png'):
        fig.savefig(OUT / 'fig_pipeline.{}'.format(ext))
    plt.close(fig)
    print('  wrote fig_pipeline.pdf / .png   (Fig. 2)')


if __name__ == '__main__':
    print('Generating diagrams into {}'.format(OUT))
    fig_arch()
    fig_pipeline()
    print('done')
