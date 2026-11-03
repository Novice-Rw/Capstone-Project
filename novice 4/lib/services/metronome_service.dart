// @dart=3.3
// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University

/// The compression metronome.
///
/// The one coaching aid that is the same in every language: a beat you
/// compress to. Spoken corrections tell a trainee they are at 138 bpm after
/// the fact; the metronome puts the target tempo in front of the movement so
/// there is something to match in the first place. It is also the aid an
/// instructor would reach for first, and the reason "push to the beat" is
/// a sentence the coach can say at all.
///
/// The scheduling lives in web/flutter_metronome.js against the Web Audio
/// clock — see that file for why a Dart Timer is not good enough at
/// half-second intervals. This class is the Dart face of it.
library;

import 'dart:js_interop';

import 'package:flutter/foundation.dart' show kIsWeb;

import '../core/constants/app_constants.dart';

@JS('_noviceMetronomeStart')
external bool? _start(int bpm, int accentEvery);

@JS('_noviceMetronomeSetBpm')
external void _setBpm(int bpm);

@JS('_noviceMetronomeStop')
external void _stop();

@JS('_noviceMetronomeRunning')
external bool? _running();

class MetronomeService {
  /// Mid-range of the ERC/AHA 100–120 window. Coaching to the middle leaves
  /// room to drift in either direction and still be correct, which is what
  /// a trainee under stress actually does.
  static int get defaultBpm =>
      ((AppConstants.cprMinRateBpm + AppConstants.cprMaxRateBpm) / 2).round();

  bool _on = false;
  int _bpm = defaultBpm;

  bool get isRunning => _on;
  int get bpm => _bpm;

  /// [accentEvery] marks every Nth beat with a higher click; 0 is a flat
  /// beat. Thirty is the compression count in a 30:2 cycle, so accenting
  /// every thirtieth beat tells a trainee when to stop for breaths without
  /// anyone having to count out loud.
  bool start({int? bpm, int accentEvery = 0}) {
    if (!kIsWeb) return false;
    _bpm = bpm ?? _bpm;
    try {
      final ok = _start(_bpm, accentEvery) ?? false;
      _on = ok;
      return ok;
    } catch (_) {
      // The bridge script failed to load, or the browser has no
      // AudioContext. Neither is worth interrupting a session over.
      _on = false;
      return false;
    }
  }

  void setBpm(int bpm) {
    _bpm = bpm;
    if (!kIsWeb || !_on) return;
    try {
      _setBpm(bpm);
    } catch (_) {}
  }

  void stop() {
    _on = false;
    if (!kIsWeb) return;
    try {
      _stop();
    } catch (_) {}
  }

  /// Reads the bridge's own state rather than the local flag, for the case
  /// where the script was reloaded underneath us.
  bool get isRunningLive {
    if (!kIsWeb) return false;
    try {
      return _running() ?? false;
    } catch (_) {
      return false;
    }
  }

  void dispose() => stop();
}
