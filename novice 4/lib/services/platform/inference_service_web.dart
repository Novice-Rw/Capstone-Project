// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University
//
// Web ML inference — calls hosted TCN API.
// Returns isSimulated=true (no accumulation) when the TCN API is unreachable.

import 'dart:async';
import 'dart:collection';
// ignore: avoid_web_libraries_in_flutter
import 'dart:js' as js;

import '../../core/constants/app_constants.dart';
import '../../core/utils/landmark_math.dart';
import '../../models/landmark_frame.dart';
import '../../models/session_model.dart';
import 'cpr_api_service.dart';

class InferenceServiceWeb {
  final _frameBuffer   = ListQueue<List<double>>();
  final _wristYHistory = ListQueue<_TimedSample>();
  final _api           = CprApiService();

  // FIX (idle-frame API spam / confident garbage predictions at rest):
  // `infer()` used to call `_maybeCallApi()` purely based on whether the
  // 60-frame buffer was full, with zero regard for whether any of those
  // frames actually contained compression motion. RATE_CLASSES/
  // DEPTH_CLASSES/recoil's label set all lack a "no compression happening"
  // option (see session_provider.dart's onFrame() comment) — the model was
  // only ever trained on windows containing real compression cycles, so a
  // flat, motionless window is out-of-distribution input it was never
  // taught to abstain on. A stationary wrist looks, feature-wise,
  // identical to "recoil never completed" (zero upward velocity after a
  // down-phase that never happened either), so the model confidently
  // predicts incomplete_decomp — even before the user has placed their
  // hands, let alone started compressions. session_provider.dart already
  // guards the *displayed accuracy* against this (only accumulates into
  // rate/depth/recoilAccuracies while `inCompressionMotion`), but nothing
  // stopped the underlying network call (and console spam) from firing
  // every ~600ms regardless. `_motionFrameCount` tracks how many frames in
  // the *current* rolling buffer show real velocity above the same
  // threshold session_provider.dart uses for compression detection; the
  // API is only called once enough of the window reflects actual motion,
  // matching what the model was actually trained on.
  static const double _motionVelocityThreshold = 0.012; // matches
      // session_provider.dart's _compressionVelocityThreshold — keep in sync.
  static const int _minMotionFramesForApiCall = 8; // ~1/3s of real motion
      // within the window before we trust the model's output at all.
  final _motionFlags = ListQueue<bool>(); // parallels _frameBuffer 1:1
  int _motionFrameCount = 0;

  // FIX (API called — and acted on — from windows with real-looking wrist
  // motion but zero actual confirmed compressions, e.g. sustained arbitrary
  // vertical hand movement with placement wrong just often enough to never
  // debounce into a real cycle): raw motion-frame density above
  // (_motionFrameCount) says a window LOOKS active, but session_provider.dart
  // is the only place that knows whether any of that motion ever resolved
  // into an actual debounced down→up compression cycle. notifyCompressionCompleted()
  // lets it tell this service exactly that, once per confirmed cycle.
  //
  // FIX (2 real, valid compressions could "un-happen" for scoring purposes
  // just because they were performed slower than guideline pace): this used
  // to be a ListQueue<bool> parallel to _frameBuffer/_motionFlags, evicted
  // in the same 1:1 rhythm as the 60-frame feature window (~2.4s at 25fps).
  // That ties "has the user done 2 real compressions recently enough to
  // trust" to the SAME window used for the model's own input features. A
  // novice doing two slow, deliberate presses (e.g. ~1.5s apart, well
  // within real CPR guidance but slower than the ~600ms/cycle the 60-frame
  // window comfortably holds two of) would have the first cycle's flag
  // evicted before the second one completed — _confirmedCycleCount would
  // reset to 0-or-1 and never reach the gate, so the API was never called
  // and the user saw no feedback at all, indistinguishable from a broken
  // pipeline. Cycle confirmation is now tracked by wall-clock timestamp in
  // its own rolling window (_cycleConfirmationWindow), independent of the
  // feature buffer's eviction — the two windows can be sized differently
  // because they answer different questions ("is there recent real
  // compression activity" vs. "what are this exact frame's model
  // features").
  final List<DateTime> _cycleTimestamps = [];
  static const int _minConfirmedCyclesForApiCall = 2;
  static const Duration _cycleConfirmationWindow = Duration(seconds: 6);

  /// Call from session_provider.dart's onFrame() the moment its debounced
  /// state machine confirms a real compression cycle. Order relative to
  /// infer() no longer matters (timestamps are absolute, not tied to a
  /// frame-buffer slot), but calling it before infer() for the same frame
  /// is still fine and keeps the call sites unchanged.
  void notifyCompressionCompleted() {
    _cycleTimestamps.add(DateTime.now());
  }

  /// Confirmed compression cycles within the last [_cycleConfirmationWindow]
  /// — evicted by wall-clock age, not by feature-buffer position. Call this
  /// (rather than reading a stored counter) so it's always current relative
  /// to `DateTime.now()`, including on frames where no new cycle completed.
  int get _confirmedCycleCount {
    final cutoff = DateTime.now().subtract(_cycleConfirmationWindow);
    _cycleTimestamps.removeWhere((t) => t.isBefore(cutoff));
    return _cycleTimestamps.length;
  }

  // Causal, pixel-space, rolling-window feature extractor matching
  // ml_pipeline/CPR_Coach_Training.ipynb Stage 4's train/live feature
  // parity. One instance per InferenceServiceWeb (i.e. per session) — its
  // rolling window / backward-difference state must not be shared across
  // sessions.
  final _causalExtractor =
      CprCausalFeatureExtractor(rollingWindow: AppConstants.temporalWindowFrames);

  // Fallback video dimensions (typical ResolutionPreset.high webcam
  // capture) used only for the handful of frames before
  // flutter_pose_bridge.js's onResults has fired at least once — after
  // that, real dimensions are always available.
  static const double _fallbackVideoWidthPx  = 640;
  static const double _fallbackVideoHeightPx = 480;

  double _videoWidthPx() {
    final w = js.context['_novicePoseVideoWidth'];
    final n = (w is num) ? w.toDouble() : 0.0;
    return n > 0 ? n : _fallbackVideoWidthPx;
  }

  double _videoHeightPx() {
    final h = js.context['_novicePoseVideoHeight'];
    final n = (h is num) ? h.toDouble() : 0.0;
    return n > 0 ? n : _fallbackVideoHeightPx;
  }

  // `infer()` is called every frame but must not block on the network, so it
  // fires `inferAsync()` fire-and-forget and returns the most recently
  // cached TCN result (`_lastApiResult`) immediately. `inferAsync()` itself
  // is internally throttled (see below) so it doesn't fire a full (60×12)
  // HTTP POST to the hosted Hugging Face Space on every frame — at 25 Hz
  // that would be 25 overlapping requests/sec. The latest cached prediction
  // is reused while fresh; a new API call is only issued once the previous
  // one has resolved and enough time has passed (the 60-frame window
  // doesn't change meaningfully frame-to-frame).
  InferenceResult? _lastApiResult;
  DateTime? _lastApiCallAt;
  bool _apiCallInFlight = false;
  static const Duration _apiCallInterval = Duration(milliseconds: 600);
  static const Duration _apiResultMaxAge = Duration(milliseconds: 1500);

  // ── Depth calibration ───────────────────────────────────────────────────
  // Track wrist Y range within the session to normalise depth dynamically.
  // On first frames we have no range yet — we use a conservative fixed scale
  // until we have enough history (>= _depthCalibFrames samples).
  //
  // Physical basis: typical adult torso is ~50–60 cm tall when seated/kneeling.
  // Sternum compression target = 5–6 cm ≈ 9–11% of torso height.
  // normalizedWristDisplacement() returns a value in [0,1] relative to torso.
  // So: depthCm = normDisp * torsoHeightCm
  // We estimate torsoHeightCm from shoulderWidth (roughly 1:1 in adults).
  double _shoulderWidthPxSum = 0;
  int _shoulderWidthSamples  = 0;
  static const int _depthCalibFrames = 30; // ~1.2s at 25fps before depth is live

  bool get isModelLoaded => _api.isReachable;

  Future<void> init() async {
    _causalExtractor.reset();
    await _api.checkHealth();
  }

  // InferenceServiceWeb is a DI singleton (constructed once in
  // injection.dart, init() called once at app startup) — but it holds
  // per-session state: the causal feature extractor's rolling-window /
  // backward-difference history, the 60-frame model input buffer, BPM
  // peak-detection history, depth calibration accumulators, and the last
  // cached API prediction. Without an explicit reset, a second CPR session
  // run in the same browser tab (no full page reload — the normal case
  // during a field study testing multiple participants back-to-back)
  // inherits all of that from the previous participant's session. Features
  // 5/6/7 (velocity/acceleration/rolling amplitude) would be silently wrong
  // for roughly the first ~60 frames (~2.4s) of every session after the
  // first, and a stale cached API result could briefly drive feedback for
  // a participant who hasn't even started compressing yet.
  //
  // Call this from session_provider.dart's startSession(), before the
  // first frame of a new session is processed.
  void resetSession() {
    _causalExtractor.reset();
    _frameBuffer.clear();
    _wristYHistory.clear();
    _motionFlags.clear();
    _motionFrameCount = 0;
    _cycleTimestamps.clear();
    _lastApiResult = null;
    _lastApiCallAt = null;
    _apiCallInFlight = false;
    _shoulderWidthPxSum = 0;
    _shoulderWidthSamples = 0;
  }

  /// Fires the remote TCN prediction when appropriate and caches the
  /// result. This is fire-and-forget by design (it updates `_lastApiResult`
  /// asynchronously) and that cached result is consumed by `infer()` below.
  Future<void> _maybeCallApi(LandmarkFrame frame) async {
    // FIX: previously `if (!_api.isReachable) return;` trusted the single
    // startup checkHealth() call forever. maybeRecheckHealth() is throttled
    // internally (see cpr_api_service.dart) so this is cheap to call every
    // frame — it only actually probes the network at most once every 20s,
    // and only while we currently think the API is down.
    if (!_api.isReachable) {
      unawaited(_api.maybeRecheckHealth());
      return;
    }
    if (_apiCallInFlight) return;
    if (_frameBuffer.length < AppConstants.temporalWindowFrames) return;
    // Buffer is full, but if too little of it reflects real compression
    // motion, the window is still effectively idle/out-of-distribution
    // input — skip the call rather than pay for (and act on) a confident
    // guess. See the class-level comment on _motionFrameCount for why.
    if (_motionFrameCount < _minMotionFramesForApiCall) return;
    // Raw motion density alone isn't enough — see the class-level comment
    // on _confirmedCycleCount. Require at least a couple of actual
    // debounced compression cycles to have completed within this window,
    // not just frames that looked like motion.
    if (_confirmedCycleCount < _minConfirmedCyclesForApiCall) return;

    final now = DateTime.now();
    if (_lastApiCallAt != null &&
        now.difference(_lastApiCallAt!) < _apiCallInterval) {
      return;
    }

    _apiCallInFlight = true;
    _lastApiCallAt = now;
    try {
      final sequence   = _frameBuffer.toList();
      final prediction = await _api.predict(sequence);
      if (prediction != null) {
        print('[InferenceServiceWeb] API → ${prediction.resolvedLabel} '
              '(${prediction.resolvedConfidence.toStringAsFixed(2)})');
        // rate/depth/recoil accuracy and confidence are read directly off
        // `prediction` here (not just `topClassLabel`), since
        // session_provider.dart's onFrame() only accumulates into
        // _rateAccuracies / _depthAccuracies / _recoilAccuracies when the
        // corresponding field is non-null.
        // Per-task accuracy is 1.0 when that task's label is 'Correct',
        // 0.0 otherwise (mirrors the same 'Correct' check resolvedLabel
        // already uses to decide which error to surface).
        //
        // allClassScores map keys are namespaced with a task prefix
        // ('rate_', 'depth_', 'recoil_') because Dart map literals use
        // last-write-wins for duplicate keys — without a prefix, two tasks
        // simultaneously predicting 'Correct' would silently collapse to a
        // single entry. rateLabel/depthLabel/recoilLabel below are set
        // separately as plain 'Correct'/'Too_Fast' etc.; those are the
        // values compared for accuracy and never go through allClassScores.
        _lastApiResult = InferenceResult(
          timestamp:           DateTime.now(),
          topClassIndex:       0,
          topClassLabel:       prediction.resolvedLabel,
          topClassConfidence:  prediction.resolvedConfidence,
          allClassScores: {
            // Prefixed keys — no collision even when all three are 'Correct'.
            'rate_${prediction.rateLabel}':     prediction.rateConfidence,
            'depth_${prediction.depthLabel}':   prediction.depthConfidence,
            'recoil_${prediction.recoilLabel}': prediction.recoilConfidence,
          },
          currentBpm:          _estimateBpm(),
          estimatedDepthCm:    _estimateDepthCm(frame),
          elbowAngleMean:      (frame.leftElbowAngle + frame.rightElbowAngle) / 2,
          spineVerticalityDeg: frame.spineVerticality,
          rateAccuracy:        prediction.rateLabel   == 'Correct' ? 1.0 : 0.0,
          rateConfidence:      prediction.rateConfidence,
          depthAccuracy:       prediction.depthLabel  == 'Correct' ? 1.0 : 0.0,
          depthConfidence:     prediction.depthConfidence,
          // Recoil's good-state label from the API is 'Complete', not
          // 'Correct'. Rate and depth use 'Correct' for their good state
          // (matches the notebook's LabelEncoder classes for those two
          // tasks), but recoil's LabelEncoder is fit only on
          // 'Complete'/'Incomplete' (see CPR_Coach_Training.ipynb Stage 2,
          // single_error_to_labels). Keep this in sync with app.py's
          // RECOIL_CLASSES mapping — both sides assume the same label set.
          recoilAccuracy:      prediction.recoilLabel == 'Complete' ? 1.0 : 0.0,
          recoilConfidence:    prediction.recoilConfidence,
          // Plain labels — used for accuracy comparison and class-count
          // tallying in session_provider; they do NOT go into allClassScores.
          rateLabel:   prediction.rateLabel,
          depthLabel:  prediction.depthLabel,
          recoilLabel: prediction.recoilLabel,
          isSimulated:         false,
          isFreshPrediction:   true,
        );
      }
    } finally {
      _apiCallInFlight = false;
    }
  }

  InferenceResult infer(LandmarkFrame frame) {
    final features = _buildFeatures(frame);

    _frameBuffer.addLast(features);
    while (_frameBuffer.length > AppConstants.temporalWindowFrames) {
      _frameBuffer.removeFirst();
    }

    // Keep _motionFlags exactly aligned 1:1 with _frameBuffer (same
    // add/evict pairs) so _motionFrameCount always reflects real motion
    // frames within the *current* window, not the whole session.
    final isMotionFrame = frame.wristVelocityY.abs() > _motionVelocityThreshold;
    _motionFlags.addLast(isMotionFrame);
    if (isMotionFrame) _motionFrameCount++;
    while (_motionFlags.length > AppConstants.temporalWindowFrames) {
      if (_motionFlags.removeFirst()) _motionFrameCount--;
    }

    _wristYHistory.addLast(_TimedSample(frame.capturedAt, frame.wristMidY));
    while (_wristYHistory.length > AppConstants.bpmHistoryLength) {
      _wristYHistory.removeFirst();
    }

    _updateDepthCalibration(frame);

    final bpm   = _estimateBpm();
    final depth = _estimateDepthCm(frame);

    // Kick off (or skip, if throttled/in-flight/idle) a real-model
    // prediction. This updates `_lastApiResult` in the background — it
    // does not block this frame's return, which is what keeps the
    // UI/audio responsive.
    unawaited(_maybeCallApi(frame));

    // Return cached model result when fresh; otherwise return a null-signal
    // result (isSimulated=true) so the provider skips accumulation.
    // No rule-based fallback — model availability is tracked explicitly.
    final cached = _lastApiResult;
    if (cached != null &&
        DateTime.now().difference(cached.timestamp) < _apiResultMaxAge) {
      // isFreshPrediction explicitly forced false -- this frame is reusing
      // a label/accuracy from a previous API call, not a new one. Without
      // this, copyWith() would carry forward the `true` set when
      // _lastApiResult was first constructed, and every one of the ~14-36
      // frames served from cache between real API calls would incorrectly
      // count toward the live rate/depth/recoil accuracy histories in
      // session_provider.dart, even though currentBpm/estimatedDepthCm
      // below are freshly computed for THIS frame and may have drifted
      // well away from what that stale label actually evaluated.
      return cached.copyWith(
        currentBpm: bpm,
        estimatedDepthCm: depth,
        isFreshPrediction: false,
      );
    }

    // FIX (novice guidance vs. judgment): this used to collapse to just two
    // labels ('awaiting_compressions' vs 'model_unavailable'), and
    // FeedbackEngine had no case for either, so both fell through to the
    // silent 'good' default — a first-time user got zero coaching for
    // however long it took the gate above to open, which looked identical
    // to a broken pipeline. Three real states get distinguished here so
    // FeedbackEngine (see feedback_engine.dart) can tell the user what to
    // do about each one instead of saying nothing:
    //   - 'model_unavailable': the API itself is unreachable. Nothing the
    //     user does changes this; say so plainly.
    //   - 'no_compression_motion': API is reachable and the feature window
    //     is full, but too little of it reflects real wrist motion — the
    //     user likely hasn't placed their hands/started compressing yet
    //     (this is also the state right at session start, before the
    //     60-frame/~2.4s buffer has even filled).
    //   - 'awaiting_compressions': real motion IS happening, but fewer than
    //     _minConfirmedCyclesForApiCall debounced cycles have completed
    //     within _cycleConfirmationWindow yet — the user is doing
    //     compressions correctly-shaped enough to detect, just needs a
    //     couple more before the model has enough to score. This is
    //     encouragement, not correction.
    final label = !_api.isReachable
        ? 'model_unavailable'
        : (_frameBuffer.length < AppConstants.temporalWindowFrames ||
                _motionFrameCount < _minMotionFramesForApiCall)
            ? 'no_compression_motion'
            : 'awaiting_compressions';

    return InferenceResult(
      timestamp:           DateTime.now(),
      topClassIndex:       0,
      topClassLabel:       label,
      topClassConfidence:  0.0,
      allClassScores:      const {},
      currentBpm:          bpm,
      estimatedDepthCm:    depth,
      elbowAngleMean:      (frame.leftElbowAngle + frame.rightElbowAngle) / 2,
      spineVerticalityDeg: frame.spineVerticality,
      isSimulated:         true,
    );
  }

  // CprCausalFeatureExtractor (landmark_math.dart) builds the feature
  // vector with formulas that match ml_pipeline/CPR_Coach_Training.ipynb
  // Stage 4 index-for-index: shoulder-width-normalized wrist ratio (not raw
  // wristMidY), per-frame deltas of that ratio (not of raw position), a
  // rolling-window amplitude feature, un-normalized pixel-space coordinates
  // (undoing MediaPipe's per-axis normalization, which would otherwise
  // distort angle/ratio geometry), and real per-joint confidence that
  // reflects visibility variation — see its class doc for the full mapping.
  List<double> _buildFeatures(LandmarkFrame frame) {
    return _causalExtractor.update(
      frame,
      videoWidthPx:  _videoWidthPx(),
      videoHeightPx: _videoHeightPx(),
    );
  }


  // ── Depth calibration helpers ──────────────────────────────────────────────

  void _updateDepthCalibration(LandmarkFrame frame) {
    if (frame.shoulderWidth > 0.05) { // ignore frames with invisible shoulders
      _shoulderWidthPxSum += frame.shoulderWidth;
      _shoulderWidthSamples++;
    }
  }

  /// Estimates physical depth in cm from normalised wrist displacement.
  ///
  /// Strategy:
  ///   1. Compute normalised wrist displacement relative to torso height
  ///      (0 = at shoulder, 1 = at hip level).
  ///   2. Multiply by estimated torso height in cm.
  ///
  /// Torso height estimation:
  ///   We use mean shoulder width as a proxy (biacromial width ≈ torso height
  ///   in seated/kneeling adults, both ~40–48 cm for typical adults).
  ///   The scale factor (AppConstants.shoulderWidthToTorsoRatio) is calibrated
  ///   to a typical rescuer distance from the manikin camera.
  ///
  /// Before calibration frames accumulate, falls back to a fixed 45 cm torso.
  double _estimateDepthCm(LandmarkFrame frame) {
    final normDisp = LandmarkMath.normalizedWristDisplacement(
      frame.wristMidY,
      (frame.leftShoulderY + frame.rightShoulderY) / 2,
      (frame.leftHipY + frame.rightHipY) / 2,
    );

    // Estimate torso height in cm
    double torsoHeightCm;
    if (_shoulderWidthSamples >= _depthCalibFrames) {
      final meanShoulderWidthNorm = _shoulderWidthPxSum / _shoulderWidthSamples;
      // shoulderWidthToTorsoRatio: empirically ~0.85 (shoulder width ≈ 85% of torso height)
      torsoHeightCm = (meanShoulderWidthNorm * AppConstants.normToPhysicalCmScale)
                      / AppConstants.shoulderWidthToTorsoRatio;
    } else {
      // Conservative fallback until we have enough calibration data
      torsoHeightCm = AppConstants.fallbackTorsoHeightCm;
    }

    // Clamp to clinically plausible range [0, 10] cm
    return (normDisp * torsoHeightCm).clamp(0.0, 10.0);
  }

  // Threshold is set above the landmark-jitter noise floor so ordinary
  // frame-to-frame tracking wobble (hands still) doesn't register as
  // compression peaks and inflate BPM. Matches the threshold used for
  // compression counting in session_provider.dart.
  double _estimateBpm() {
    // FIX: this used to re-derive peaks from raw _wristYHistory with its
    // own local-max detector (velocity > 0.012, no amplitude check, no
    // confidence gate, no debounce) — entirely independent of, and much
    // weaker than, session_provider.dart's debounced
    // _updateCompressionCount() state machine. That let the same
    // landmark-flicker jitter fixed for the compression counter still
    // spike THIS figure to the 200bpm ceiling even once counting itself
    // was solid.
    //
    // BPM is now derived directly from _cycleTimestamps — the exact same
    // confirmed, debounced, confidence-gated cycles the compression
    // counter is built from (see notifyCompressionCompleted() above) — so
    // BPM and the compression count can never disagree about what counts
    // as a real compression, and both share the same noise rejection.
    if (_cycleTimestamps.length < 2) return 0;
    final sorted = _cycleTimestamps.toList()..sort();
    double totalMs = 0;
    for (int i = 1; i < sorted.length; i++) {
      totalMs += sorted[i].difference(sorted[i - 1]).inMilliseconds;
    }
    final meanMs = totalMs / (sorted.length - 1);
    return meanMs <= 0 ? 0 : (60000 / meanMs).clamp(0, 200);
  }

  void dispose() {}
}

class _TimedSample {
  final DateTime timestamp;
  final double   value;
  _TimedSample(this.timestamp, this.value);
}