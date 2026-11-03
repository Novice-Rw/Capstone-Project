// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University
//
// Riverpod providers for the live training session and saved-session
// history. This is the single source of truth that training_screen,
// home_screen, history_screen, and settings_screen all read from.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/constants/app_constants.dart';
import '../core/di/injection.dart';
import '../core/utils/landmark_math.dart';
import '../core/utils/landmark_smoother.dart';
import '../models/landmark_frame.dart';
import '../models/session_model.dart';
import '../services/feedback_engine.dart';
import '../services/platform/inference_service_web.dart';
import '../services/platform/storage_service.dart';
import '../services/platform/telemetry_service.dart';
import '../core/coaching/coaching_cues.dart';
import '../services/metronome_service.dart';
import '../services/tts_service.dart';

/// Immutable snapshot of an in-progress (or not-yet-started) training
/// session. Consumed directly by TrainingScreen's HUD and by
/// settings_screen for the language toggle.
class LiveSessionState {
  const LiveSessionState({
    this.isActive = false,
    this.participantId,
    this.compressions = 0,
    this.bpm = 0,
    this.depthCm = 0,
    this.cprFraction = 0,
    this.modelUptimeFraction = 0,
    this.language = 'en',
    this.modelAvailable = false,
    this.currentPrompt,
    this.lastInference,
    this.lastFrame,
    this.smoothedFrame,
    this.handPlacement,
    this.taskAccuracies = const {},
    this.phaseFaults = const {},
    this.voiceAvailable = true,
    this.metronomeOn = false,
    this.metronomeBpm = 110,
    this.elapsed = Duration.zero,
  });

  final bool isActive;
  final String? participantId;
  final int compressions;
  final double bpm;
  final double depthCm;

  /// The clinical Chest Compression Fraction (ERC/AHA target ≥60%): frames
  /// where real compression motion was detected (wrist velocity crossed the
  /// compression threshold, or a down-cycle was in progress) divided by
  /// assessed frames.
  final double cprFraction;

  /// Fraction of assessed frames where the inference API actually responded
  /// (i.e. was not in isSimulated/fallback mode). A distinct diagnostic
  /// signal from [cprFraction] above — useful for spotting connectivity
  /// issues, since a low value here means the score is based on only a
  /// partial sample of frames even when the model shows as available.
  final double modelUptimeFraction;
  final String language;
  final bool modelAvailable;
  final FeedbackPrompt? currentPrompt;
  final InferenceResult? lastInference;
  final LandmarkFrame? lastFrame;

  /// Display-only, one-euro-filtered copy of [lastFrame] (see
  /// landmark_smoother.dart), recomputed once per onFrame(). Consumed ONLY
  /// by PoseOverlayPainter — inference, compression counting, and hand
  /// placement all keep reading the raw [lastFrame] so the ML feature path
  /// stays untouched. Null until the first assessed frame of a session.
  final LandmarkFrame? smoothedFrame;

  /// Latest geometric hand-placement read for this frame, drives both the
  /// on-screen chest-guide overlay (pose_overlay.dart) and the coaching
  /// cue. Null before the first assessed frame, or when landmark
  /// confidence was too low to trust for that frame.
  final HandPlacementResult? handPlacement;

  /// Live per-task accuracy snapshot ('rate'/'depth'/'recoil' → 0.0–1.0),
  /// updated every assessed frame so _TaskIndicators in training_screen can
  /// show a running readout during the session.
  final Map<String, double> taskAccuracies;

  /// How many assessed frames carried a fault in each movement of the
  /// technique, keyed by CoachingPhase.name.
  ///
  /// This is the session's answer to "which part of this did I get wrong",
  /// which the three task accuracies could never give: they report how often
  /// the model called rate/depth/recoil correct, not where a trainee's
  /// attention should go next. Hand placement and posture have no model task
  /// at all and were invisible in the results until now. Also what finally
  /// fills SessionModel.errorRates — it was shipping as an empty map, so the
  /// error_rates column the organisation insights read has been null for
  /// every session ever recorded.
  final Map<String, int> phaseFaults;

  /// False when the selected language has no voice available — Kinyarwanda
  /// with no clips loaded. The training UI says so rather than leaving a
  /// trainee waiting for coaching that is never coming.
  final bool voiceAvailable;

  final bool metronomeOn;
  final int metronomeBpm;

  final Duration elapsed;

  String get elapsedFormatted {
    final m = elapsed.inMinutes.remainder(60).toString().padLeft(2, '0');
    final s = elapsed.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  LiveSessionState copyWith({
    bool? isActive,
    String? participantId,
    int? compressions,
    double? bpm,
    double? depthCm,
    double? cprFraction,
    double? modelUptimeFraction,
    String? language,
    bool? modelAvailable,
    FeedbackPrompt? currentPrompt,
    InferenceResult? lastInference,
    LandmarkFrame? lastFrame,
    LandmarkFrame? smoothedFrame,
    HandPlacementResult? handPlacement,
    Map<String, double>? taskAccuracies,
    Map<String, int>? phaseFaults,
    bool? voiceAvailable,
    bool? metronomeOn,
    int? metronomeBpm,
    Duration? elapsed,
  }) {
    return LiveSessionState(
      isActive: isActive ?? this.isActive,
      participantId: participantId ?? this.participantId,
      compressions: compressions ?? this.compressions,
      bpm: bpm ?? this.bpm,
      depthCm: depthCm ?? this.depthCm,
      cprFraction: cprFraction ?? this.cprFraction,
      modelUptimeFraction: modelUptimeFraction ?? this.modelUptimeFraction,
      language: language ?? this.language,
      modelAvailable: modelAvailable ?? this.modelAvailable,
      currentPrompt: currentPrompt ?? this.currentPrompt,
      lastInference: lastInference ?? this.lastInference,
      lastFrame: lastFrame ?? this.lastFrame,
      smoothedFrame: smoothedFrame ?? this.smoothedFrame,
      handPlacement: handPlacement ?? this.handPlacement,
      taskAccuracies: taskAccuracies ?? this.taskAccuracies,
      phaseFaults: phaseFaults ?? this.phaseFaults,
      voiceAvailable: voiceAvailable ?? this.voiceAvailable,
      metronomeOn: metronomeOn ?? this.metronomeOn,
      metronomeBpm: metronomeBpm ?? this.metronomeBpm,
      elapsed: elapsed ?? this.elapsed,
    );
  }
}

/// Coarse per-frame activity classification produced by
/// LiveSessionNotifier._classifyActivity(). See that method's doc for the
/// full explanation of each value and the placement-violation tolerance
/// behind [compressionMotion] vs [nonCompressionMotion].
enum PoseActivity { idle, compressionMotion, nonCompressionMotion }

class LiveSessionNotifier extends StateNotifier<LiveSessionState> {
  LiveSessionNotifier() : super(const LiveSessionState()) {
    _feedback = FeedbackEngine();
    _tts = getIt<TtsService>();
    _metronome = getIt<MetronomeService>();
    _storage = getIt<StorageService>();
    _telemetry = getIt<TelemetryService>();
  }

  late final FeedbackEngine _feedback;
  late final TtsService _tts;
  late final MetronomeService _metronome;
  late final StorageService _storage;
  late final TelemetryService _telemetry;

  DateTime? _sessionStart;
  Timer? _ticker;

  final List<double> _bpmHistory = [];
  final List<double> _depthHistory = [];
  final List<LandmarkFrame> _frameBuffer = [];

  /// Assessed frames carrying a fault, per CoachingPhase.name. Counted
  /// off the cue the FeedbackEngine chose for the frame, so it reflects
  /// exactly what the trainee was told, not a second parallel judgement
  /// that could disagree with the coaching they actually heard.
  final Map<String, int> _phaseFaults = {};

  int _assessedFrameCount = 0;
  int _activeFrameCount = 0;      // model-uptime counter (renamed meaning, see modelUptimeFraction)
  int _compressionMotionFrameCount = 0; // real compression-activity counter, see cprFraction

  // Per-task accuracy histories, used both for the live taskAccuracies
  // readout and for the final SessionModel research metrics at stopSession.
  final List<double> _rateAccuracies = [];
  final List<double> _depthAccuracies = [];
  final List<double> _recoilAccuracies = [];
  final Map<String, double> _taskConfidences = {
    'rate': 0.0,
    'depth': 0.0,
    'recoil': 0.0,
  };

  // Simple compression counter: a "compression" is counted on each downward
  // → upward direction change of wristVelocityY (i.e. each completed press
  // cycle).
  //
  // The threshold and debounce below keep MediaPipe landmark jitter from
  // registering as compressions:
  //   1. Threshold set to 0.012 — well above jitter, comfortably below
  //      real compression velocity (~0.03-0.08 normalized units/frame at
  //      25fps for a 5-6cm press).
  //   2. Minimum 300ms between counted compressions (hard caps the counter
  //      at 200bpm even in pathological noise — real CPR tops out ~120bpm
  //      per ERC guidelines, so this is a generous physical ceiling, not a
  //      tight clamp).
  double? _lastVelocityY;
  bool _wasDescending = false;
  DateTime? _lastCompressionAt;
  static const double _compressionVelocityThreshold = 0.012;
  static const Duration _minCompressionInterval = Duration(milliseconds: 300);

  // FIX (compression count still unstable after the amplitude +
  // confidence-gate fixes): those two fixes stop jitter from being counted
  // as a compression FROM RESET (idle), but they don't stop jitter from
  // flipping the direction sign back and forth WHILE a real descent is
  // already in progress. A genuine descent lasts ~6-8 frames at 25fps —
  // plenty of room for one noisy frame mid-descent to momentarily read
  // v < -threshold (looks like a tiny ascend) and flip right back.
  // Previously a single such frame was enough to either complete a cycle
  // early (if amplitude-so-far happened to clear the bar) or drop the
  // in-progress descent outright — either way, one real compression could
  // register as zero, one, or two counted cycles depending on exactly
  // where the jitter landed.
  // Fix: require the OPPOSITE direction to hold for
  // _directionConfirmFrames consecutive frames before acting on it,
  // instead of reacting to the first frame that crosses the threshold.
  // At 25fps, 2 frames = 80ms — far shorter than a real ~250-300ms
  // descent or the ascent that follows it, so genuine cycles are
  // unaffected; a single noisy frame flipping back is absorbed instead of
  // acted on.
  int _descendStreak = 0;
  int _ascendStreak = 0;
  static const int _directionConfirmFrames = 2;

  // FIX (false compressions counted from landmark jitter at rest): the
  // original state machine only required a velocity sign flip past
  // _compressionVelocityThreshold — one noisy frame descending, one noisy
  // frame ascending — to count a completed cycle, with no requirement that
  // any real vertical displacement happened in between. Ordinary MediaPipe
  // frame-to-frame jitter (sub-pixel wobble, breathing, tiny hand tremor)
  // is enough to flip that sign back and forth continuously even with the
  // person sitting still, which was pinning the counter at the 200bpm
  // ceiling (_minCompressionInterval's floor) with zero real compressions.
  // _descentStartY records wristMidY at the moment a descent begins;
  // completing a cycle now also requires the wrist to have actually moved
  // at least _minCompressionAmplitude (normalized, torso-relative units)
  // from that point — real compressions have real amplitude by
  // definition, pure velocity-sign jitter doesn't.
  double? _descentStartY;
  // FIX (jitter still counting compressions during low-confidence tracking
  // — confirmed live: meanConf sitting ~0.75-0.80 with the hip fallback
  // firing on nearly every frame produced enough wrist-landmark noise to
  // repeatedly clear the OLD 0.02 amplitude bar with zero real motion).
  // Raised from 0.02 -> 0.035 for headroom above that observed noise
  // floor; a real ~5cm compression is still an order of magnitude larger
  // than this in normalized/torso-relative terms, so genuine compressions
  // aren't at risk of being filtered out.
  static const double _minCompressionAmplitude = 0.035;

  // FIX (jitter-driven false compressions during low-confidence tracking):
  // refuse to advance the descent/ascent state machine at all on frames
  // where tracking itself is untrustworthy — a direct fix (skip
  // unreliable input) rather than an indirect one (hoping a bigger
  // amplitude threshold outguesses however noisy a given session's
  // tracking turns out to be).
  //
  // FIX (0.60 wasn't high enough): live evidence from a session with the
  // person NOT compressing showed meanConf sitting at 0.635-0.685 the
  // entire time (worse tracking than the 0.75-0.80 session this gate was
  // originally tuned against) — the wrist landmark was flickering between
  // two candidate positions by up to 0.28 (28% of frame height) within
  // ~400ms, producing a periodic signal that looked exactly like real
  // compression motion to the amplitude/velocity checks. 0.60 sat BELOW
  // that session's confidence the whole time, so the gate never engaged.
  // Raised to 0.72 — above the observed 0.635-0.685 flicker ceiling,
  // still below known-good sessions' 0.75-0.99 range.
  static const double _minTrackingConfidence = 0.72;

  // Display-only smoother for the overlay skeleton (landmark_smoother.dart).
  // One instance per session, mirroring CprCausalFeatureExtractor's
  // lifecycle — filter history from a previous participant/session is
  // meaningless carried into a new one, so startSession() replaces this
  // rather than calling reset() on it.
  LandmarkSmoother _smoother = LandmarkSmoother();

  // FIX (real compressions undercounted/never counted): the hand-placement
  // gate on _updateCompressionCount() used to require handPlacement ==
  // correct on every single frame, with zero tolerance. A genuine
  // compression's own downward wrist motion can transiently push normPosY
  // outside the "correct" band for a frame or two — misclassifying a real,
  // technically-correct compression as a placement fault purely as a side
  // effect of doing the compression correctly. _placementViolationStreak
  // now has to exceed _placementViolationTolerance consecutive bad frames
  // before a motion stops counting as compression-related, instead of one
  // bad frame killing the in-progress cycle outright.
  //
  // FIX (tolerance of 2 frames was still far too short, and was the actual
  // cause of "the model never predicts during compressions"): a real
  // descent phase alone — at typical guideline-compliant rates of
  // 100-120/min, so a full down+up cycle of ~500-600ms — lasts roughly
  // 250-300ms, i.e. ~6-8 frames at poseEstimationTargetFps (25fps). A
  // 2-frame tolerance is shorter than the descent itself, so normPosY
  // drifting out of the "correct" band partway down a real compression
  // (expected, not a fault) would exceed the streak and flip
  // _classifyActivity() to nonCompressionMotion mid-descent —
  // _updateCompressionCount() then treats that the same as "hands came off
  // to answer the phone" and abandons the in-progress cycle
  // (_wasDescending = false), so it never reaches the ascending half that
  // would complete it. That silently starved
  // InferenceServiceWeb._confirmedCycleCount (see notifyCompressionCompleted
  // call site below) — the API gate in inference_service_web.dart requires
  // 2 confirmed cycles per window, which could never accumulate if no
  // cycle ever finished. Tolerance is now sized to cover a full descent
  // phase with margin, not just ordinary single-frame jitter.
  int _placementViolationStreak = 0;
  static const int _placementViolationTolerance = 8;

  // FIX (quality score looks like a real 0% after only a couple of
  // frames): _computeQualityScore() previously scored as soon as
  // _assessedFrameCount > 0, so a session with e.g. 1 confirmed
  // compression could report a definitive-looking percentage. Below this
  // many CONFIRMED (debounced, real-cycle) compressions, results_screen.dart
  // should read "not enough data" rather than a real score — it already
  // has state.compressions (SessionModel.totalCompressions) to make that
  // distinction without any schema change.
  static const int _minConfirmedCompressionsForScore = 5;

  void startSession(String participantId) {
    _sessionStart = DateTime.now();
    _frameBuffer.clear();
    _bpmHistory.clear();
    _depthHistory.clear();
    _rateAccuracies.clear();
    _depthAccuracies.clear();
    _recoilAccuracies.clear();
    _taskConfidences['rate'] = 0.0;
    _taskConfidences['depth'] = 0.0;
    _taskConfidences['recoil'] = 0.0;
    _phaseFaults.clear();
    _assessedFrameCount = 0;
    _activeFrameCount = 0;
    _compressionMotionFrameCount = 0;
    _lastVelocityY = null;
    _wasDescending = false;
    _lastCompressionAt = null;
    _descentStartY = null;
    _descendStreak = 0;
    _ascendStreak = 0;
    _placementViolationStreak = 0;
    _smoother = LandmarkSmoother();
    _feedback.reset();

    // InferenceServiceWeb is a DI singleton whose causal feature extractor,
    // 60-frame model buffer, BPM history, depth calibration, and cached API
    // result all persist across sessions unless explicitly cleared here —
    // otherwise a second session run in the same browser tab (no page
    // reload) would leak the previous participant's in-flight
    // rolling-window/derivative state into the first ~2.4s of the new
    // session. Must run before the first onFrame() call for this session.
    getIt<InferenceServiceWeb>().resetSession();

    state = state.copyWith(
      isActive: true,
      participantId: participantId,
      compressions: 0,
      bpm: 0,
      depthCm: 0,
      cprFraction: 0,
      currentPrompt: null,
      taskAccuracies: const {},
      elapsed: Duration.zero,
    );

    _tts.speakKey('start');

    _ticker?.cancel();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_sessionStart == null) return;
      state = state.copyWith(
        elapsed: DateTime.now().difference(_sessionStart!),
      );
    });
  }

  void setLanguage(String lang) {
    _tts.setLanguage(lang);
    // Clips for the new language are still being fetched at this point, so
    // voiceAvailable is re-read on the next assessed frame too (see
    // onFrame). Reporting it here as well means the settings screen reflects
    // the choice immediately rather than only once a session is running.
    state = state.copyWith(
      language: lang,
      voiceAvailable: _tts.voiceAvailable,
    );
  }

  /// The metronome runs independently of the spoken coach: it is the one
  /// cue that needs no language, and a trainee who has turned the voice off
  /// still benefits from a tempo to compress to.
  void toggleMetronome({bool? on, int? bpm}) {
    final want = on ?? !state.metronomeOn;
    if (want) {
      final started = _metronome.start(bpm: bpm ?? state.metronomeBpm);
      state = state.copyWith(
        metronomeOn: started,
        metronomeBpm: _metronome.bpm,
      );
    } else {
      _metronome.stop();
      state = state.copyWith(metronomeOn: false);
    }
  }

  void setMetronomeBpm(int bpm) {
    _metronome.setBpm(bpm);
    state = state.copyWith(metronomeBpm: bpm);
  }

  /// Called once per assessed pose frame from the camera/web pose loop.
  ///
  /// Hand placement, activity classification, and compression counting run
  /// BEFORE inference (this was reordered — they used to run after). That
  /// way, when this frame completes a compression cycle,
  /// InferenceServiceWeb.notifyCompressionCompleted() below lands before
  /// _runInference() buffers this frame, so its confirmed-cycle window
  /// (inference_service_web.dart's _maybeCallApi gate) reflects this
  /// frame's completion immediately rather than one frame late.
  void onFrame(LandmarkFrame frame) {
    if (!state.isActive) return;

    _frameBuffer.add(frame);

    final handPlacement = _assessHandPlacement(frame);

    // REVERT (confirmed via `git log -S"_placementViolationTolerance"` +
    // `git show 7ab8037`): before commit 7ab8037 ("inference triggers
    // updated"), compression counting was based purely on wristVelocityY
    // crossing the descend/ascend thresholds — hand placement was computed
    // for the coaching banner/overlay only, and never gated whether motion
    // counted as a compression. 7ab8037 introduced _classifyActivity()'s
    // placement-violation-streak gate to stop false compressions from
    // being counted during genuinely unrelated motion (answering a phone,
    // adjusting clothing). That fix assumed handPlacement's geometry model
    // (assessHandPlacement2D's torso-height normalization) reliably reads
    // "correct" for real compressions — live [PlacementDebug] sessions
    // showed that assumption doesn't hold for this camera framing:
    // normPosY consistently landed in tooHigh/tooLow territory even for
    // genuine, correctly-placed compressions, so the streak permanently
    // exceeded tolerance and starved compression counting entirely (1
    // compression per session, 0 BPM, 0 depth, model never called).
    //
    // Fix: stop gating isCompressionMotion on handPlacement. Compression
    // counting is purely velocity/amplitude-based again (matching
    // pre-7ab8037 behavior) via _updateCompressionCount() below.
    // handPlacement is still computed and still drives the on-screen
    // coaching cue (_feedback.process() below) — it's just no longer able
    // to silently zero out real compressions when the geometry model and
    // the camera framing disagree. If jitter-triggered false compressions
    // (7ab8037's original motivating bug) resurface, that's a narrower,
    // separately-diagnosable problem — not a reason to let a currently-
    // unreliable geometry check gate everything else.
    final v = frame.wristVelocityY;
    final isCompressionMotion = v.abs() > _compressionVelocityThreshold || _wasDescending;
    final activity = isCompressionMotion
        ? PoseActivity.compressionMotion
        : PoseActivity.idle;

    // TEMP DEBUG (remove once hand-placement calibration is confirmed):
    // prints the geometry behind handPlacement every ~10 frames (~2-3x/sec
    // at 25fps) so we can see actual normPosY/torsoHeight values live in the
    // browser console instead of guessing why the "place your hands" banner
    // stays up. Safe to leave running briefly — throttled, not per-frame.
    if (_assessedFrameCount % 10 == 0) {
      final shoulderMidY = (frame.leftShoulderY + frame.rightShoulderY) / 2;
      final hipMidY = (frame.leftHipY + frame.rightHipY) / 2;
      final torsoHeight = hipMidY - shoulderMidY;
      final normPosY = torsoHeight.abs() > 1e-6
          ? (frame.wristMidY - shoulderMidY) / torsoHeight
          : double.nan;
      // ignore: avoid_print
      print('[PlacementDebug] frame=$_assessedFrameCount '
          'handPlacement=$handPlacement activity=$activity '
          'streak=$_placementViolationStreak '
          'normPosY=${normPosY.toStringAsFixed(3)} '
          'torsoHeight=${torsoHeight.toStringAsFixed(4)} '
          'shoulderMidY=${shoulderMidY.toStringAsFixed(3)} '
          'hipMidY=${hipMidY.toStringAsFixed(3)} '
          'wristMidY=${frame.wristMidY.toStringAsFixed(3)} '
          'meanConf=${frame.meanLandmarkConfidence.toStringAsFixed(3)}');
    }

    // _estimateBpm()'s single-frame velocity-peak detector has no cycle
    // requirement or debounce on its own, so history is only accumulated at
    // the moment a real, completed down→up compression cycle is registered
    // by the stricter, debounced _updateCompressionCount() below. This keeps
    // landmark-tracking jitter (hand tremor, camera micro-noise) from being
    // averaged into meanBpm/meanDepthCm.
    final compressionJustCompleted =
        _updateCompressionCount(frame, isCompressionMotion: isCompressionMotion);
    if (compressionJustCompleted) {
      // Notify BEFORE _runInference() below buffers this frame, so
      // InferenceServiceWeb's confirmed-cycle window includes this
      // completion on the correct frame rather than one frame late.
      getIt<InferenceServiceWeb>().notifyCompressionCompleted();
    }

    final inference = _runInference(frame);
    final prompt = _feedback.process(inference, state.language, handPlacement: handPlacement);

    _assessedFrameCount++;
    if (!inference.isSimulated) _activeFrameCount++;

    // A 'good' frame is not a fault, and a 'system' cue (scoring,
    // reconnecting) is the coach talking about itself — neither belongs
    // in a breakdown of the trainee's technique.
    final phase = cueFor(prompt.key).phase;
    if (phase != CoachingPhase.system) {
      _phaseFaults.update(phase.name, (n) => n + 1, ifAbsent: () => 1);
    }

    // RATE_CLASSES/DEPTH_CLASSES have no "no compression" option
    // (['Correct','Too_Fast','Too_Slow'] / ['Correct','Too_Deep','Too_Shallow']),
    // so a static/idle frame is out-of-distribution input the model was
    // never trained to abstain on — it will default toward some label
    // regardless. Accuracy is therefore only accumulated for a frame while
    // real compression motion is in progress (isCompressionMotion above,
    // computed before _updateCompressionCount() mutated _wasDescending for
    // the next frame). This keeps idle frames from being averaged into the
    // quality score.
    if (isCompressionMotion) _compressionMotionFrameCount++;

    if (isCompressionMotion) {
      if (inference.rateAccuracy != null) {
        _rateAccuracies.add(inference.rateAccuracy!);
        _taskConfidences['rate'] = inference.rateConfidence ?? 0.0;
      }
      if (inference.depthAccuracy != null) {
        _depthAccuracies.add(inference.depthAccuracy!);
        _taskConfidences['depth'] = inference.depthConfidence ?? 0.0;
      }
      if (inference.recoilAccuracy != null) {
        _recoilAccuracies.add(inference.recoilAccuracy!);
        _taskConfidences['recoil'] = inference.recoilConfidence ?? 0.0;
      }
    }

    if (compressionJustCompleted) {
      if (inference.currentBpm > 0) _bpmHistory.add(inference.currentBpm);
      if (inference.estimatedDepthCm > 0) {
        _depthHistory.add(inference.estimatedDepthCm);
      }
    }

    final liveTaskAccuracies = {
      'rate': _mean(_rateAccuracies),
      'depth': _mean(_depthAccuracies),
      'recoil': _mean(_recoilAccuracies),
    };

    // Display-only smoothed skeleton for PoseOverlayPainter (see
    // landmark_smoother.dart) — recomputed from the raw frame every call.
    // Never fed back into inference, compression counting, or hand
    // placement, all of which keep reading the raw `frame`/`lastFrame`.
    final smoothed = _smoother.smooth(frame);

    state = state.copyWith(
      // bpm/depthCm are computed from local pose-landmark math in
      // inference_service_web.dart, independent of whether the hosted TCN
      // model actually responded. These are hidden (zeroed) when the model
      // is unavailable so the UI never shows quantitative-looking numbers
      // implying an AI assessment happened when it didn't; the UI branches
      // on `modelAvailable` to show "Model Unavailable" instead.
      bpm: inference.isSimulated ? 0 : inference.currentBpm,
      depthCm: inference.isSimulated ? 0 : inference.estimatedDepthCm,
      // Chest Compression Fraction (compression-motion frames / assessed
      // frames) — see field doc above.
      cprFraction: _assessedFrameCount == 0
          ? 0
          : _compressionMotionFrameCount / _assessedFrameCount,
      modelUptimeFraction: _assessedFrameCount == 0
          ? 0
          : _activeFrameCount / _assessedFrameCount,
      currentPrompt: prompt,
      lastInference: inference,
      lastFrame: frame,
      smoothedFrame: smoothed,
      handPlacement: handPlacement,
      // isSimulated is true for every fallback, including "the buffer is
      // still filling" and "no compressions yet" — so a session where the
      // user simply did not compress reported the model as unavailable,
      // which was false and unfixable by the person reading it. Only
      // 'model_unavailable' actually means unreachable, and reachability is
      // sticky: once the API answered during a session, it was available.
      modelAvailable: state.modelAvailable ||
          inference.topClassLabel != 'model_unavailable',
      taskAccuracies: liveTaskAccuracies,
      phaseFaults: Map.of(_phaseFaults),
    );

    if (_feedback.shouldSpeak(prompt)) _tts.speakKey(prompt.key);
  }

  /// Coarse per-frame activity classification, replacing a plain
  /// `handPlacement == correct` check with one that tolerates brief
  /// placement faults before treating ongoing motion as non-compression.
  ///
  ///  - [PoseActivity.idle]: no significant vertical wrist velocity right
  ///    now, and no in-progress descent — nothing to classify either way.
  ///  - [PoseActivity.compressionMotion]: real vertical motion is
  ///    happening (or a down-cycle is still in progress), and hand
  ///    placement is either correct right now or has been wrong for at
  ///    most [_placementViolationTolerance] consecutive frames.
  ///  - [PoseActivity.nonCompressionMotion]: real vertical motion is
  ///    happening, but placement has read wrong for MORE than
  ///    [_placementViolationTolerance] consecutive frames — e.g. answering
  ///    a phone, adjusting clothing, scratching your face — so this motion
  ///    no longer counts as a compression.
  ///
  /// [handPlacement] may be null (frame.meanLandmarkConfidence too low to
  /// trust, see _assessHandPlacement) — that's treated the same as any
  /// other non-correct read for streak purposes, same as before, but now
  /// also subject to the tolerance rather than an immediate reset.
  PoseActivity _classifyActivity(
    LandmarkFrame frame,
    HandPlacementResult? handPlacement,
  ) {
    if (handPlacement == HandPlacementResult.correct) {
      _placementViolationStreak = 0;
    } else {
      _placementViolationStreak++;
    }
    final placementTolerated =
        _placementViolationStreak <= _placementViolationTolerance;

    final v = frame.wristVelocityY;
    final isMoving = v.abs() > _compressionVelocityThreshold || _wasDescending;
    if (!isMoving) return PoseActivity.idle;
    return placementTolerated
        ? PoseActivity.compressionMotion
        : PoseActivity.nonCompressionMotion;
  }

  /// Geometric hand-placement check, independent of the hosted TCN model
  /// (which only ever classifies rate/depth/recoil — it has no hand
  /// position axis). Runs every assessed frame using
  /// LandmarkMath.assessHandPlacement2D() against the frame's own
  /// wrist/shoulder/hip landmarks, so it works even if the model API is
  /// unreachable (isSimulated=true) — hand placement is pure geometry, no
  /// network call needed. Covers vertical position, lateral centering, AND
  /// whether the wrists are stacked together, feeding both the coaching
  /// cue and the on-screen chest-guide overlay.
  ///
  /// Gated on meanLandmarkConfidence: a low-confidence frame (partial
  /// occlusion, motion blur, person stepping out of frame) can put the
  /// wrist/shoulder/hip landmarks in implausible positions, which would
  /// otherwise produce a spurious cue. Returns null (skip the check for
  /// this frame) rather than guessing.
  HandPlacementResult? _assessHandPlacement(LandmarkFrame frame) {
    if (frame.meanLandmarkConfidence < AppConstants.minLandmarkVisibility) {
      return null;
    }
    final shoulderMidX = (frame.leftShoulderX + frame.rightShoulderX) / 2;
    final shoulderMidY = (frame.leftShoulderY + frame.rightShoulderY) / 2;
    final hipMidY = (frame.leftHipY + frame.rightHipY) / 2;
    final shoulderWidth = LandmarkMath.distance2d(
      frame.leftShoulderX, frame.leftShoulderY,
      frame.rightShoulderX, frame.rightShoulderY,
    );
    final result = LandmarkMath.assessHandPlacement2D(
      wristMidX: frame.wristMidX,
      wristMidY: frame.wristMidY,
      leftWristX: frame.leftWristX,
      leftWristY: frame.leftWristY,
      rightWristX: frame.rightWristX,
      rightWristY: frame.rightWristY,
      shoulderMidX: shoulderMidX,
      shoulderMidY: shoulderMidY,
      hipMidY: hipMidY,
      shoulderWidth: shoulderWidth,
    );
    return result == HandPlacementResult.unknown ? null : result;
  }

  /// Web-only build: mobile (on-device TFLite) inference is on hold.
  /// injection.dart only ever registers InferenceServiceWeb now.
  /// NOTE: re-add the kIsWeb ? ... : getIt<InferenceService>() branch here
  /// (and restore inference_service.dart) if mobile work resumes.
  InferenceResult _runInference(LandmarkFrame frame) {
    return getIt<InferenceServiceWeb>().infer(frame);
  }

  /// Returns true iff this call registered a newly-completed compression
  /// (a debounced down→up cycle), so callers (onFrame's history
  /// accumulation) can gate on real compressions rather than raw frames.
  ///
  /// [isCompressionMotion] comes from _classifyActivity() above, which
  /// already applies the placement-violation-streak tolerance — this
  /// method's own logic is unchanged from when the param was a plain
  /// handsCorrectlyPlaced check; the tolerance now lives entirely in the
  /// classifier that feeds it, not here.
  bool _updateCompressionCount(LandmarkFrame frame, {required bool isCompressionMotion}) {
    final v = frame.wristVelocityY;
    if (_lastVelocityY == null) {
      _lastVelocityY = v;
      return false;
    }

    // FIX (jitter-driven false compressions during low-confidence
    // tracking): a frame we don't trust shouldn't be allowed to advance
    // the descent/ascent state machine at all — same treatment as
    // !isCompressionMotion below (drop any in-progress descent), since an
    // untrustworthy velocity reading is exactly as meaningless as a
    // genuinely-idle one for the purposes of counting a real compression.
    if (frame.meanLandmarkConfidence < _minTrackingConfidence) {
      _wasDescending = false;
      _descentStartY = null;
      _descendStreak = 0;
      _ascendStreak = 0;
      _lastVelocityY = v;
      return false;
    }

    if (!isCompressionMotion) {
      // Either genuinely idle, or hands have been off-placement for more
      // than the tolerated streak (see _classifyActivity) — whatever this
      // motion is (answering a phone, adjusting clothing, scratching your
      // face), it isn't a compression. Drop any in-progress descent rather
      // than letting it sit around to be "completed" later, which would
      // wrongly stitch together two unrelated motions into one counted
      // cycle.
      _wasDescending = false;
      _descentStartY = null;
      _descendStreak = 0;
      _ascendStreak = 0;
      _lastVelocityY = v;
      return false;
    }

    final descendingFrame = v > _compressionVelocityThreshold;
    final ascendingFrame = v < -_compressionVelocityThreshold;

    // Track consecutive same-direction frames rather than acting on a
    // single frame's sign — this is what absorbs a lone noisy frame that
    // flips sign mid-descent/mid-ascent instead of letting it terminate
    // or spuriously complete a cycle.
    _descendStreak = descendingFrame ? _descendStreak + 1 : 0;
    _ascendStreak = ascendingFrame ? _ascendStreak + 1 : 0;

    bool completed = false;

    if (_descendStreak >= _directionConfirmFrames && !_wasDescending) {
      // Descent CONFIRMED (not just one frame) — mark the wrist position
      // as of the frame where confirmation happened, not the very first
      // (possibly jittery) frame that crossed the threshold.
      _descentStartY = frame.wristMidY;
      _wasDescending = true;
    } else if (_ascendStreak >= _directionConfirmFrames && _wasDescending) {
      final amplitude =
          _descentStartY == null ? 0.0 : (frame.wristMidY - _descentStartY!).abs();
      if (amplitude >= _minCompressionAmplitude) {
        final now = DateTime.now();
        final sinceLast = _lastCompressionAt == null
            ? _minCompressionInterval
            : now.difference(_lastCompressionAt!);
        if (sinceLast >= _minCompressionInterval) {
          // Confirmed down-then-up cycle with real amplitude, not too
          // soon after the last one — count one compression.
          state = state.copyWith(compressions: state.compressions + 1);
          _lastCompressionAt = now;
          completed = true;
        }
      }
      // Below-amplitude confirmed flips (still counts as real motion, just
      // not enough displacement) fall through here without counting.
      _wasDescending = false;
      _descentStartY = null;
      _descendStreak = 0;
      _ascendStreak = 0;
    }

    _lastVelocityY = v;
    return completed;
  }

  Future<String?> stopSession() async {
    _ticker?.cancel();
    if (!state.isActive || _sessionStart == null) return null;

    final id = DateTime.now().millisecondsSinceEpoch.toString();
    final participantId = state.participantId ?? 'unknown';

    final rateAcc = _mean(_rateAccuracies);
    final depthAcc = _mean(_depthAccuracies);
    final recoilAcc = _mean(_recoilAccuracies);
    final meanBpm = _mean(_bpmHistory);

    final session = SessionModel(
      id: id,
      participantId: participantId,
      startedAt: _sessionStart!,
      endedAt: DateTime.now(),
      totalCompressions: state.compressions,
      meanBpm: meanBpm,
      meanDepthCm: _mean(_depthHistory),
      cprFraction: state.cprFraction,
      qualityScore: _computeQualityScore(rateAcc, depthAcc, recoilAcc, meanBpm),
      // Was `const {}` since the field was added, so the error_rates
      // column that organisation insights read has been empty for every
      // session on record. Fraction of assessed frames faulting in each
      // movement — comparable across sessions of different lengths,
      // which a raw count would not be.
      errorRates: _assessedFrameCount == 0
          ? const {}
          : {
              for (final e in _phaseFaults.entries)
                e.key: e.value / _assessedFrameCount,
            },
      rateAccuracy: rateAcc,
      depthAccuracy: depthAcc,
      recoilAccuracy: recoilAcc,
      taskConfidences: Map.of(_taskConfidences),
      language: state.language,
      modelWasAvailable: state.modelAvailable,
      rawFrames: List.unmodifiable(_frameBuffer),
    );

    // Save locally (SharedPreferences on web, SQLite on mobile)
    await _storage.saveSession(session);

    // Upload to Supabase. Fire-and-forget — TelemetryService has its
    // own 10s timeout and silent error handling, so we never await this.
    // A network failure here must not block navigation to the results screen.
    unawaited(_telemetry.uploadSession(session));

    state = state.copyWith(isActive: false);
    return id;
  }

  /// Weighted multi-task quality score (0–100).
  ///
  /// Evidence sources: ml_pipeline/CPR_Coach_Training.ipynb, sliding-window
  /// retrain (Stage 9 evaluate(), TCN selected as deploy model — outperformed
  /// CNN_BiLSTM on every task/metric this run):
  ///   TCN test-set F1_w:    rate=91.7%, depth=98.3%, recoil=88.5%
  ///   TCN test-set AUC-ROC: rate=98.3%, depth=99.3%, recoil=95.9%
  /// Depth is weighted highest (AUC≈99%) since it's the most reliable task.
  ///
  /// FIX (rapid/slow compression wasn't dropping the score): [rateAcc] is
  /// the model's LIVE rate classification (fraction of assessed windows
  /// where it predicted "Correct") — but live testing on this app's tight
  /// torso-crop camera framing repeatedly showed rate defaulting to
  /// "Correct" at ~99.8% confidence almost regardless of actual pace (see
  /// the RAW_RESULT logs from the recoil-domain-gap investigation — the
  /// same training/live feature-scale mismatch documented on
  /// landmark_math.dart's feature idx 4 affects this too). rateAcc alone
  /// was never a trustworthy rate signal to score against on this setup.
  ///
  /// [meanBpm] is now a genuinely trustworthy alternative: it's derived
  /// (see InferenceServiceWeb._estimateBpm()) directly from the same
  /// confirmed, debounced, confidence-gated compression cycles the
  /// compression counter itself uses — not from the model. The rate
  /// dimension is scored from _bpmQualityFraction(meanBpm), blended with
  /// the model's rateAcc rather than replacing it outright, so a
  /// classifier that DOES discriminate correctly in a future retrain still
  /// contributes rather than being silently ignored.
  int _computeQualityScore(
    double rateAcc,
    double depthAcc,
    double recoilAcc,
    double meanBpm,
  ) {
    if (_assessedFrameCount == 0) return 0;
    // Below this many CONFIRMED (debounced, real down→up cycle)
    // compressions, there isn't enough signal for a meaningful score — see
    // _minConfirmedCompressionsForScore's field doc. state.compressions is
    // the same confirmed count SessionModel.totalCompressions is built
    // from at stopSession(), so results_screen.dart can tell "not enough
    // data" apart from a real 0% using that field, no schema change.
    if (state.compressions < _minConfirmedCompressionsForScore) return 0;

    // rateAcc/depthAcc/recoilAcc are already fair 0-1 accuracy fractions on
    // their own, so they scale directly to 0-100 with no baseline division.
    // The AUC-derived weights below are a per-task importance weighting
    // only, not a denominator — dividing by baselines this close to 100
    // would compress the formula's usable range and push most short
    // sessions to a flat 0 or 100 with nothing in between.
    //
    // Baselines from sliding-window retrain (ml_pipeline/CPR_Coach_Training.ipynb,
    // Stage 9 evaluate()) — TCN selected as deploy model in place of
    // CNN_BiLSTM (won on every task/metric: rate/depth/recoil F1_w and AUC).
    // TCN test-set F1_w: rate=91.7%, depth=98.3%, recoil=88.5% (kept here
    // for reference/reporting; not used as a scoring denominator).
    const rateWeight = 0.983;   // TCN test-set rate AUC-ROC
    const depthWeight = 0.993;  // TCN test-set depth AUC-ROC
    const recoilWeight = 0.959; // TCN test-set recoil AUC-ROC
    const totalWeight = rateWeight + depthWeight + recoilWeight;

    // Blend the model's live rate classification with the measured-BPM
    // fraction, 50/50 — this is what actually makes a genuinely too-fast
    // or too-slow session drop the score, independent of whatever the
    // (currently domain-shifted) rate classifier says.
    final bpmQuality = _bpmQualityFraction(meanBpm);
    final blendedRateAcc = (rateAcc + bpmQuality) / 2.0;

    final rateScore = blendedRateAcc * 100; // 0-100
    final depthScore = depthAcc * 100;   // 0-100
    final recoilScore = recoilAcc * 100; // 0-100

    double weightedScore = ((rateScore * rateWeight) +
            (depthScore * depthWeight) +
            (recoilScore * recoilWeight)) /
        totalWeight;

    if (state.cprFraction < 0.6) weightedScore -= 10.0;

    final avgConfidence = (_taskConfidences['rate']! +
            _taskConfidences['depth']! +
            _taskConfidences['recoil']!) /
        3.0;
    if (avgConfidence >= 0.80) weightedScore += 5.0;

    return weightedScore.clamp(0, 100).round();
  }

  /// Maps a measured BPM to a 0-1 "how close to guideline pace" fraction.
  /// AHA/ERC guideline correct rate is 100-120bpm (matches
  /// ml_pipeline/CPR_Coach_Training.ipynb's rate label thresholds) — scores
  /// 1.0 inside that band, falling off linearly to 0.0 by 40bpm outside it
  /// in either direction (e.g. 60bpm or 160bpm -> 0.0), so a genuinely
  /// rapid or slow session pulls the quality score down directly.
  double _bpmQualityFraction(double bpm) {
    if (bpm <= 0) return 0.0;
    if (bpm >= 100 && bpm <= 120) return 1.0;
    final distance = bpm < 100 ? (100 - bpm) : (bpm - 120);
    const tolerance = 40.0;
    return (1.0 - distance / tolerance).clamp(0.0, 1.0);
  }


  double _mean(List<double> values) {
    if (values.isEmpty) return 0.0;
    return values.reduce((a, b) => a + b) / values.length;
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }
}

final liveSessionProvider =
    StateNotifierProvider<LiveSessionNotifier, LiveSessionState>(
  (ref) => LiveSessionNotifier(),
);

/// Saved-session history, read by home_screen (latest session preview) and
/// history_screen (full list). Backed by StorageService, which delegates to
/// SQLite on mobile and SharedPreferences on web.
final sessionHistoryProvider = FutureProvider<List<SessionModel>>((ref) {
  return getIt<StorageService>().loadAllSessions();
});