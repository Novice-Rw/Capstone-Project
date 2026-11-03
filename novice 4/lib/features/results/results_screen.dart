// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/coaching/coaching_cues.dart';
import '../../core/router/app_router.dart';
import '../../core/theme/app_theme.dart';
import '../../core/di/injection.dart';
import '../../models/session_model.dart';
import '../../services/platform/storage_service.dart';

class ResultsScreen extends ConsumerWidget {
  const ResultsScreen({super.key, required this.sessionId});
  final String sessionId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return FutureBuilder<SessionModel?>(
      future: getIt<StorageService>().loadSession(sessionId),
      builder: (context, snap) {
        if (snap.connectionState == ConnectionState.waiting) {
          return const Scaffold(
            body: Center(child: CircularProgressIndicator()),
          );
        }
        final session = snap.data;
        if (session == null) {
          return Scaffold(
            body: Center(
              child: Text('Session not found',
                  style: Theme.of(context).textTheme.bodyLarge),
            ),
          );
        }
        return _ResultsContent(session: session);
      },
    );
  }
}

class _ResultsContent extends StatefulWidget {
  const _ResultsContent({required this.session});
  final SessionModel session;

  @override
  State<_ResultsContent> createState() => _ResultsContentState();
}

class _ResultsContentState extends State<_ResultsContent> {
  @override
  Widget build(BuildContext context) {
    final duration =
        widget.session.endedAt.difference(widget.session.startedAt);

    return Scaffold(
      backgroundColor: AppTheme.bg,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // ── Header ──────────────────────────────────────
              Row(
                children: [
                  Text('Session Results',
                      style: Theme.of(context).textTheme.headlineMedium),
                  const Spacer(),
                  IconButton(
                    icon: const Icon(Icons.close_rounded),
                    color: AppTheme.textSecondary,
                    onPressed: () => context.go(AppRoutes.home),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                _formatDateTime(widget.session.startedAt),
                style: Theme.of(context).textTheme.bodyMedium,
              ),

              const SizedBox(height: 28),

              // ── Quality score ────────────────────────────────
              if (widget.session.totalCompressions == 0)
                const _NothingRecordedCard()
              else
                _ScoreCard(score: widget.session.qualityScore),

              const SizedBox(height: 24),

              // ── CPR session metrics ──────────────────────────
              Text('Session Metrics',
                  style: Theme.of(context).textTheme.labelSmall),
              const SizedBox(height: 12),
              _MetricGrid(
                tiles: [
                  _MetricTile(
                    label: 'COMPRESSIONS',
                    value: '${widget.session.totalCompressions}',
                  ),
                  _MetricTile(
                    label: 'DURATION',
                    value: _formatDuration(duration),
                  ),
                  _MetricTile(
                    label: 'MEAN RATE',
                    value: '${widget.session.meanBpm.round()} bpm',
                    valueColor: _bpmColor(widget.session.meanBpm),
                  ),
                  _MetricTile(
                    label: 'MEAN DEPTH',
                    value: '${widget.session.meanDepthCm.toStringAsFixed(1)} cm',
                    valueColor: _depthColor(widget.session.meanDepthCm),
                  ),
                  _MetricTile(
                    label: 'CPR FRACTION',
                    value: '${(widget.session.cprFraction * 100).round()}%',
                  ),
                  _MetricTile(
                    label: 'COACHING',
                    value: widget.session.modelWasAvailable
                        ? 'Live'
                        : 'Offline',
                    valueColor: widget.session.modelWasAvailable
                        ? AppTheme.accent
                        : AppTheme.accentWarn,
                  ),
                ],
              ),

              const SizedBox(height: 32),

              // ── What to fix, then where the time went ────────
              if (widget.session.totalCompressions > 0 &&
                  widget.session.errorRates.isNotEmpty) ...[
                _NextThingCard(
                  errorRates: widget.session.errorRates,
                  language: widget.session.language,
                ),
                const SizedBox(height: 16),
                _MovementBreakdown(
                  errorRates: widget.session.errorRates,
                  language: widget.session.language,
                ),
                const SizedBox(height: 32),
              ],


              // ── Actions ──────────────────────────────────────
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  // A plain go() to the same '/training'
                  // location doesn't count as a navigation change to
                  // GoRouter/Flutter — same path, same widget position in
                  // the tree — so TrainingScreen's State (and everything
                  // in it: elapsed timer, rep buffers, session logs) just
                  // carried over from the finished session instead of
                  // resetting. Appending a fresh timestamp query param
                  // makes each tap a genuinely new location, forcing a
                  // real unmount/remount so a new session starts clean.
                  onPressed: () => context.go(
                    '/training'
                    '?ts=${DateTime.now().millisecondsSinceEpoch}',
                  ),
                  child: const Text('Practice Again'),
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => context.go(AppRoutes.home),
                  child: Text(
                    'Back to Home',
                    style: TextStyle(color: AppTheme.textSecondary),
                  ),
                ),
              ),

              const SizedBox(height: 24),

              // ── Disclaimer ───────────────────────────────────
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppTheme.card,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppTheme.border),
                ),
                child: Text(
                  'Medical Disclaimer: Novice is a first-aid training simulation. '
                  'It does not replace formal CPR certification or professional '
                  'medical advice. Always call emergency services first.',
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        fontSize: 11,
                        height: 1.5,
                      ),
                ),
              ),

              const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }

  Color _bpmColor(double bpm) {
    if (bpm < 100 || bpm > 120) return AppTheme.accentWarn;
    return AppTheme.accent;
  }

  Color _depthColor(double cm) {
    if (cm < 5.0 || cm > 6.0) return AppTheme.accentWarn;
    return AppTheme.accent;
  }

  String _formatDateTime(DateTime dt) => '${dt.day}/${dt.month}/${dt.year}  '
      '${dt.hour}:${dt.minute.toString().padLeft(2, '0')}';

  String _formatDuration(Duration d) {
    final m = d.inMinutes;
    final s = d.inSeconds % 60;
    return m > 0 ? '${m}m ${s}s' : '${s}s';
  }
}

// ── TCN Research Metrics Panel ──────────────────────────────────────────
// Shows per-task ACCURACY only — the one metric legitimately computable
// live, since it's just "did the model say Correct" tallied frame-by-frame,
// no ground truth required.
//
// Precision/Recall/F1/AUC are offline test-set evaluation metrics (see
// ml_pipeline/CPR_Coach_Training.ipynb, Stage 9 — evaluate(), cell 27/35):
// they require comparing predictions against ground-truth labels across a
// full class distribution, which only exists in the held-out test split.
// There is no ground truth during a live session, so these can't be
// recomputed per-session — the fixed test-set numbers are shown in the
// baseline box below instead.

class _MetricGrid extends StatelessWidget {
  const _MetricGrid({required this.tiles});
  final List<Widget> tiles;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (int i = 0; i < tiles.length; i += 2) {
      final left = tiles[i];
      final right = i + 1 < tiles.length ? tiles[i + 1] : const SizedBox();
      rows.add(
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(child: left),
              const SizedBox(width: 12),
              Expanded(child: right),
            ],
          ),
        ),
      );
      if (i + 2 < tiles.length) rows.add(const SizedBox(height: 12));
    }
    return Column(children: rows);
  }
}

// ── Review panel ───────────────────────────────────────────────────────────────


/// Where the session went wrong, by movement.
///
/// WHAT THIS REPLACED:
///   A card headed "Per-Frame Classification Breakdown — distribution of TCN
///   classifications across session frames", keyed on the model's internal
///   class names. Two problems. It was written for whoever was evaluating
///   the model, not for the person who had just done CPR; and it read
///   SessionModel.errorRates, which the session recorder has always written
///   as an empty map — so the card never rendered at all. Nobody noticed,
///   because nobody it was written for was reading it.
///
///   The session now attributes every fault to the movement it belongs to
///   (CoachingPhase), counted off the cue the trainee actually heard. Hand
///   placement and posture appear here for the first time: the model has no
///   task for either, so the three task accuracies could never show them,
///   and placement is the correction an instructor gives first.
class _MovementBreakdown extends StatelessWidget {
  const _MovementBreakdown({required this.errorRates, required this.language});

  /// CoachingPhase.name → fraction of assessed frames faulting there.
  final Map<String, double> errorRates;
  final String language;

  @override
  Widget build(BuildContext context) {
    final rows = _orderedPhases(errorRates);
    if (rows.isEmpty) return const SizedBox.shrink();

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppTheme.card,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('WHERE THE TIME WENT',
              style: Theme.of(context).textTheme.labelSmall),
          const SizedBox(height: 6),
          Text(
            'Share of the session each part of your technique needed '
            'correcting. Lower is better.',
            style: Theme.of(context)
                .textTheme
                .bodySmall
                ?.copyWith(color: AppTheme.textSecondary, height: 1.4),
          ),
          const SizedBox(height: 18),
          for (final row in rows)
            Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: _BreakdownRow(
                label: language == 'rw' ? row.phase.labelRw : row.phase.label,
                fraction: row.fraction,
                // Setup is time before compressions began, not a fault in
                // how they were performed. Colouring it like an error would
                // tell someone who took three seconds to kneel down that
                // they did something wrong.
                color: row.phase == CoachingPhase.setup
                    ? AppTheme.textSecondary
                    : _severityColor(row.fraction),
              ),
            ),
        ],
      ),
    );
  }

  /// Phases in the order a rescuer performs them, not by size.
  ///
  /// Sorting by magnitude would put the worst first, which reads as a
  /// ranking of blame. Technique order is how it gets taught and how it has
  /// to be fixed: placement before depth, because depth measured off
  /// badly-placed hands is not a depth reading at all.
  static List<_PhaseRow> _orderedPhases(Map<String, double> rates) {
    final rows = <_PhaseRow>[];
    for (final phase in CoachingPhase.values) {
      if (phase == CoachingPhase.system) continue;
      final value = rates[phase.name];
      // Below 1% of frames is noise from a single transient frame, not
      // something to put in front of someone as a finding.
      if (value == null || value < 0.01) continue;
      rows.add(_PhaseRow(phase, value));
    }
    return rows;
  }

  static Color _severityColor(double fraction) {
    if (fraction >= 0.35) return AppTheme.accentWarn;
    if (fraction >= 0.12) return AppTheme.accentAmber;
    return AppTheme.accent;
  }
}

class _BreakdownRow extends StatelessWidget {
  const _BreakdownRow({
    required this.label,
    required this.fraction,
    required this.color,
  });
  final String label;
  final double fraction;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final pct = (fraction * 100).clamp(0, 100);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(label,
                  style: TextStyle(
                      color: AppTheme.textPrimary,
                      fontSize: 13,
                      fontWeight: FontWeight.w600)),
            ),
            Text('${pct.round()}%',
                style: TextStyle(
                    color: color,
                    fontSize: 13,
                    fontWeight: FontWeight.w700)),
          ],
        ),
        const SizedBox(height: 6),
        ClipRRect(
          borderRadius: BorderRadius.circular(3),
          child: LinearProgressIndicator(
            value: pct / 100,
            minHeight: 6,
            backgroundColor: AppTheme.borderMid,
            valueColor: AlwaysStoppedAnimation<Color>(color),
          ),
        ),
      ],
    );
  }
}

class _PhaseRow {
  const _PhaseRow(this.phase, this.fraction);
  final CoachingPhase phase;
  final double fraction;
}

/// The one thing to work on next, in a sentence.
///
/// A score on its own is not actionable — 61 out of 100 does not tell anyone
/// what to do differently. The largest non-setup fault share is the single
/// most useful sentence this screen can open with, and it is the same
/// judgement the live coach was making, so the two cannot contradict each
/// other.
class _NextThingCard extends StatelessWidget {
  const _NextThingCard({required this.errorRates, required this.language});

  final Map<String, double> errorRates;
  final String language;

  static const Map<CoachingPhase, String> _advice = {
    CoachingPhase.placement:
        'Both palms stacked at the centre of the chest, on the lower half of '
        'the breastbone, before you push at all.',
    CoachingPhase.posture:
        'Elbows locked and shoulders stacked straight over your hands. Hinge '
        'from the hips, not the arms — arms tire in under a minute.',
    CoachingPhase.depth:
        'Five to six centimetres, every compression. Shallow compressions '
        'move almost no blood.',
    CoachingPhase.recoil:
        'Come all the way off between compressions without lifting your '
        'hands. Leaning on the chest stops it refilling.',
    CoachingPhase.tempo:
        'A hundred to a hundred and twenty a minute. Turn the metronome on '
        'and match it.',
    CoachingPhase.continuity:
        'Once you start, keep going. Every pause drops the pressure you '
        'built back to nothing.',
  };

  @override
  Widget build(BuildContext context) {
    final worst = _worst();
    if (worst == null) return const SizedBox.shrink();

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppTheme.accent.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.accent.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('WORK ON THIS NEXT',
              style: Theme.of(context).textTheme.labelSmall),
          const SizedBox(height: 8),
          Text(
            language == 'rw' ? worst.phase.labelRw : worst.phase.label,
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
          ),
          const SizedBox(height: 6),
          Text(
            _advice[worst.phase] ?? '',
            style: Theme.of(context)
                .textTheme
                .bodyMedium
                ?.copyWith(height: 1.55),
          ),
        ],
      ),
    );
  }

  _PhaseRow? _worst() {
    _PhaseRow? worst;
    for (final entry in errorRates.entries) {
      final phase = CoachingPhase.values
          .where((p) => p.name == entry.key)
          .firstOrNull;
      // Setup is excluded: "you took a moment to start" is never the most
      // useful thing to tell someone about their compressions.
      if (phase == null ||
          phase == CoachingPhase.setup ||
          phase == CoachingPhase.system) {
        continue;
      }
      if (entry.value < 0.05) continue;
      if (worst == null || entry.value > worst.fraction) {
        worst = _PhaseRow(phase, entry.value);
      }
    }
    return worst;
  }
}

// ── Score card ─────────────────────────────────────────────────────────────────

/// Shown when the camera ran but nothing was compressed.
///
/// The old screen rendered a red 0 out of 100, which reads as "you did this
/// badly" rather than "you did not do this". Most often the person framed
/// themselves wrongly or stopped early, and both have an answer.
class _NothingRecordedCard extends StatelessWidget {
  const _NothingRecordedCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppTheme.card,
        border: Border.all(color: AppTheme.borderMid),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('No compressions recorded',
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          Text(
            'The session ran but no chest compressions were detected, so '
            'there is nothing to score. Stand back far enough that your '
            'head, shoulders and hands are all in frame, then compress for '
            'at least thirty seconds.',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ],
      ),
    );
  }
}

class _ScoreCard extends StatelessWidget {
  const _ScoreCard({required this.score});
  final int score;

  @override
  Widget build(BuildContext context) {
    final color = score >= 80
        ? AppTheme.accent
        : score >= 60
            ? AppTheme.accentAmber
            : AppTheme.accentWarn;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: AppTheme.card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Quality Score', style: Theme.of(context).textTheme.bodyMedium),
          const SizedBox(height: 4),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Text(
                '$score',
                style: TextStyle(
                  color: color,
                  fontSize: 48,
                  fontWeight: FontWeight.w800,
                  height: 1,
                ),
              ),
              const SizedBox(width: 12),
              Text(
                'out of 100',
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: AppTheme.textSecondary,
                    ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            score >= 80
                ? 'Excellent technique'
                : score >= 60
                    ? 'Good — keep practising'
                    : score == 0
                        ? 'Model was not available this session'
                        : 'Needs improvement',
            style: Theme.of(context)
                .textTheme
                .bodyMedium
                ?.copyWith(color: score == 0 ? AppTheme.textSecondary : color),
          ),
        ],
      ),
    );
  }
}

// ── Metric tile ────────────────────────────────────────────────────────────────

class _MetricTile extends StatelessWidget {
  const _MetricTile({
    required this.label,
    required this.value,
    this.valueColor,
  });
  final String label;
  final String value;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
      decoration: BoxDecoration(
        color: AppTheme.card,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            label,
            style: Theme.of(context)
                .textTheme
                .labelSmall
                ?.copyWith(fontSize: 9, letterSpacing: 0.8),
          ),
          const SizedBox(height: 6),
          Text(
            value,
            style: TextStyle(
              color: valueColor ?? AppTheme.textPrimary,
              fontSize: 20,
              fontWeight: FontWeight.w700,
              height: 1.1,
            ),
          ),
        ],
      ),
    );
  }
}
// ── Per-task accuracy chart (Rate / Depth / Recoil) ─────────────────────────
//
// Supervisor feedback: results need real data visualization for reports and
// the capstone defense, not just number tiles. Built as a plain
// CustomPainter bar chart (no chart package dependency) so it stays
// self-contained. Recoil gets a distinct "low confidence" treatment
// (hatched/dimmed bar + note) instead of being plotted with the same
// visual certainty as rate/depth, reflecting the documented recoil-label
// noise — see core/utils/landmark_math.dart.