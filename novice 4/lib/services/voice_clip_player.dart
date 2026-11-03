// @dart=3.3
// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University

/// Plays the pre-baked coaching clips from /app/audio/<lang>/<key>.mp3.
///
/// WHY NOT A FLUTTER AUDIO PLUGIN:
///   audioplayers/just_audio both wrap the same HTMLAudioElement on web and
///   bring a plugin registration we would carry for nothing. The clips live
///   in web/audio/, which Flutter copies into the build output verbatim, so
///   they are plain same-origin URLs and an Audio element is the whole job.
///
/// WHY dart:js_interop AND NOT dart:js:
///   See lib/core/constants/env.dart. @JS() externals are resolved at
///   compile time and survive dart2js minification; the legacy JsObject
///   wrapper is not something to build new code on.
///
/// Preloading matters here. A cue that arrives mid-compression and then
/// spends 300 ms fetching is a cue delivered against the wrong movement, so
/// every clip for the active language is fetched up front and kept as a
/// decoded element, and switching language warms the new set before the
/// first cue can need it.
library;

import 'dart:js_interop';

import 'package:flutter/foundation.dart' show kIsWeb;

import '../core/coaching/coaching_cues.dart';

@JS('Audio')
extension type _Audio._(JSObject _) implements JSObject {
  external factory _Audio(String src);
  external double get volume;
  external set volume(double value);
  external set preload(String value);
  external double get currentTime;
  external set currentTime(double value);
  external bool get paused;
  external JSPromise<JSAny?>? play();
  external void pause();
  external void load();
  external void addEventListener(String type, JSFunction listener);
}

class VoiceClipPlayer {
  VoiceClipPlayer({this.basePath = 'audio'});

  /// Relative to the Flutter base href (/app/), so this resolves to
  /// /app/audio/<lang>/<key>.mp3 in production and /audio/... under
  /// `flutter run` with the default base href.
  final String basePath;

  final Map<String, _Audio> _cache = {};
  String _language = 'en';

  /// Keys whose clip 404'd or failed to decode. Tried once, then left alone
  /// so a missing file costs one request per session rather than one per cue.
  final Set<String> _unavailable = {};

  bool _playing = false;
  bool get isPlaying => _playing;

  /// True once at least one clip in the active language has loaded. The
  /// coach uses this to decide whether Kinyarwanda can be spoken at all —
  /// there is no synthesis fallback for it.
  bool _anyLoaded = false;
  bool get hasAudio => _anyLoaded;

  void setLanguage(String language) {
    if (language == _language) return;
    stop();
    _language = language;
    _cache.clear();
    _unavailable.clear();
    _anyLoaded = false;
    warm();
  }

  /// Fetches every cue clip for the active language. Safe to call repeatedly.
  void warm() {
    if (!kIsWeb) return;
    for (final key in coachingCues.keys) {
      _element(key);
    }
  }

  _Audio? _element(String key) {
    if (!kIsWeb || _unavailable.contains(key)) return null;
    final existing = _cache[key];
    if (existing != null) return existing;

    try {
      final cue = cueFor(key);
      final audio = _Audio('$basePath/$_language/${cue.clip}');
      audio.preload = 'auto';
      audio.volume = 1.0;
      audio.addEventListener(
        'canplaythrough',
        ((JSAny _) {
          _anyLoaded = true;
        }).toJS,
      );
      audio.addEventListener(
        'error',
        ((JSAny _) {
          _unavailable.add(key);
          _cache.remove(key);
        }).toJS,
      );
      audio.addEventListener(
        'ended',
        ((JSAny _) {
          _playing = false;
        }).toJS,
      );
      audio.load();
      _cache[key] = audio;
      return audio;
    } catch (_) {
      _unavailable.add(key);
      return null;
    }
  }

  /// Plays [key] in the active language.
  ///
  /// Returns false when no clip is available, which is the signal for the
  /// caller to fall back to synthesis (English) or stay silent
  /// (Kinyarwanda). Playback itself is fire-and-forget: a rejected play()
  /// promise — autoplay policy, element torn down mid-session — must not
  /// surface as an unhandled error in the middle of a training session.
  bool play(String key) {
    final audio = _element(key);
    if (audio == null) return false;
    try {
      audio.currentTime = 0;
      _playing = true;
      final promise = audio.play();
      if (promise != null) {
        promise.toDart.then<void>(
          (_) {},
          onError: (Object _) {
            _playing = false;
          },
        );
      }
      return true;
    } catch (_) {
      _playing = false;
      return false;
    }
  }

  void stop() {
    if (!kIsWeb) return;
    for (final audio in _cache.values) {
      try {
        if (!audio.paused) {
          audio.pause();
          audio.currentTime = 0;
        }
      } catch (_) {}
    }
    _playing = false;
  }

  void dispose() {
    stop();
    _cache.clear();
  }
}
