// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University

/// Guards the coaching catalogue against the failure that produced it.
///
/// The Kinyarwanda prompt set drifted from the English one while both were
/// plain string maps with nothing tying them together: it named the jaw
/// instead of the chest, gave a depth range of five to nine centimetres
/// instead of five to six, and told a rescuer to lean forward where the
/// English told them to stay upright. Nothing failed, because nothing
/// checked. These tests check.
library;

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:novice/core/coaching/coaching_cues.dart';
import 'package:novice/models/session_model.dart';
import 'package:novice/services/feedback_engine.dart';

/// Every key FeedbackEngine.process() can put on a FeedbackPrompt.
const _engineKeys = {
  'hand_placement',
  'not_compressing',
  'no_compression_motion',
  'awaiting_compressions',
  'model_unavailable',
  'rate_too_slow',
  'rate_too_slow_severe',
  'rate_too_fast',
  'rate_too_fast_severe',
  'too_shallow',
  'too_shallow_severe',
  'too_deep',
  'too_deep_severe',
  'incomplete_decomp',
  'bent_elbows',
  'body_lean',
  'good',
};

void main() {
  group('coaching catalogue — coverage', () {
    test('every cue the feedback engine can emit has a catalogue entry', () {
      final missing = _engineKeys.difference(coachingCues.keys.toSet());
      expect(missing, isEmpty,
          reason: 'FeedbackEngine emits keys with no cue: $missing. '
              'cueFor() would silently substitute the praise cue, so a '
              'correction would be delivered as "good rhythm".');
    });

    test('both languages are present and non-empty for every cue', () {
      for (final cue in coachingCues.values) {
        expect(cue.en.trim(), isNotEmpty, reason: '${cue.key} has no English');
        expect(cue.rw.trim(), isNotEmpty,
            reason: '${cue.key} has no Kinyarwanda');
      }
    });

    test('no cue is assigned to a phase it does not belong to', () {
      // Spot-checks the attributions the results breakdown depends on. A
      // depth cue filed under tempo would send a trainee to work on the
      // wrong movement, and nothing downstream could detect it.
      expect(cueFor('too_shallow').phase, CoachingPhase.depth);
      expect(cueFor('too_deep_severe').phase, CoachingPhase.depth);
      expect(cueFor('rate_too_fast').phase, CoachingPhase.tempo);
      expect(cueFor('hand_placement').phase, CoachingPhase.placement);
      expect(cueFor('bent_elbows').phase, CoachingPhase.posture);
      expect(cueFor('body_lean').phase, CoachingPhase.posture);
      expect(cueFor('incomplete_decomp').phase, CoachingPhase.recoil);
      // 'good' and the coach's own status messages must not land in a
      // technique phase: the session counts every non-system phase as a
      // fault, so a 'good' frame filed under tempo would score a correct
      // compression as a rate error.
      expect(cueFor('good').phase, CoachingPhase.system);
      expect(cueFor('model_unavailable').phase, CoachingPhase.system);
      expect(cueFor('awaiting_compressions').phase, CoachingPhase.system);
    });
  });

  group('coaching catalogue — clinical content', () {
    // The depth target is 5–6 cm (ERC/AHA). Both languages have to say the
    // same range; the Kinyarwanda set said "kugeza cyenda" — up to nine.
    final depthCues = coachingCues.values
        .where((c) => c.phase == CoachingPhase.depth)
        .toList();

    test('no depth cue names a number outside the 5–6 cm target', () {
      const forbiddenRw = [
        'karindwi', // seven
        'umunani', // eight
        'cyenda', // nine
        'icumi', // ten
      ];
      for (final cue in depthCues) {
        for (final word in forbiddenRw) {
          expect(cue.rw.toLowerCase(), isNot(contains(word)),
              reason: '${cue.key} names $word centimetres in Kinyarwanda');
        }
        expect(cue.en.toLowerCase(), isNot(contains('seven')),
            reason: '${cue.key} names seven centimetres in English');
      }
    });

    test('chest cues name the chest, not the jaw', () {
      // "isaya" is the jaw. It was in every Kinyarwanda placement cue.
      for (final cue in coachingCues.values) {
        expect(cue.rw.toLowerCase(), isNot(contains('isaya')),
            reason: '${cue.key} tells a Kinyarwanda speaker to compress '
                'the jaw');
      }
      for (final cue in coachingCues.values
          .where((c) => c.phase == CoachingPhase.placement)) {
        expect(cue.rw.toLowerCase(), contains('gituza'),
            reason: '${cue.key} is a placement cue that never names the '
                'chest');
      }
    });

    test('cue text carries no live measured values', () {
      // A baked clip cannot say "138 bpm". Any digit in cue text is wording
      // that the audio will not match — numbers belong on screen, where
      // FeedbackPrompt.message puts them.
      for (final cue in coachingCues.values) {
        expect(cue.en, isNot(matches(RegExp(r'\d'))),
            reason: '${cue.key} English text contains a digit');
        expect(cue.rw, isNot(matches(RegExp(r'\d'))),
            reason: '${cue.key} Kinyarwanda text contains a digit');
      }
    });
  });

  group('coaching catalogue — baked clips', () {
    // VoiceClipPlayer fetches web/audio/<lang>/<key>.mp3. A cue added
    // without re-running tools/prebake_cues.py is a cue that is silent in
    // Kinyarwanda and falls back to synthesis in English, with nothing to
    // indicate either.
    for (final lang in ['en', 'rw']) {
      test('every cue has a baked $lang clip', () {
        final missing = <String>[];
        for (final key in coachingCues.keys) {
          if (!File('web/audio/$lang/$key.mp3').existsSync()) {
            missing.add(key);
          }
        }
        expect(missing, isEmpty,
            reason: 'no $lang clip for $missing — run '
                'tools/prebake_cues.py --lang $lang');
      });
    }
  });

  group('phase attribution matches what the engine actually chooses', () {
    // Ties the catalogue to the engine rather than to a hand-written list:
    // drives real InferenceResults through FeedbackEngine and checks the
    // phase the session would have counted.
    CoachingPhase phaseFor(InferenceResult r) =>
        cueFor(FeedbackEngine().process(r, 'en').key).phase;

    InferenceResult result({
      String label = 'correct_compression',
      double bpm = 110,
      double depth = 5.5,
    }) =>
        InferenceResult(
          timestamp: DateTime.now(),
          topClassIndex: 0,
          topClassLabel: label,
          topClassConfidence: 0.9,
          allClassScores: {label: 0.9},
          currentBpm: bpm,
          estimatedDepthCm: depth,
          elbowAngleMean: 170,
          spineVerticalityDeg: 5,
        );

    test('a slow rate is counted against tempo', () {
      expect(phaseFor(result(bpm: 70)), CoachingPhase.tempo);
    });

    test('a shallow compression is counted against depth', () {
      expect(phaseFor(result(depth: 3.0)), CoachingPhase.depth);
    });

    test('incomplete recoil is counted against recoil', () {
      expect(phaseFor(result(label: 'incomplete_decomp')),
          CoachingPhase.recoil);
    });

    test('a correct compression is counted against nothing', () {
      expect(phaseFor(result()), CoachingPhase.system);
    });
  });
}
