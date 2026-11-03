// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University

/// The spoken coach.
///
/// WHAT CHANGED AND WHY:
///   The previous version tried to synthesize both languages with
///   flutter_tts, which on web is the Web Speech API. No browser ships a
///   Kinyarwanda voice, so the Kinyarwanda path fell through two dead tiers
///   (a commented-out asset player, an unconfigured HTTP endpoint) and
///   ended at _speakEnglish(message) — reading Kinyarwanda words aloud with
///   an American English voice. Selecting Kinyarwanda in settings produced
///   speech no Kinyarwanda speaker would follow, and nothing in the app
///   said so.
///
///   Both languages are now pre-baked clips (tools/prebake_cues.py →
///   web/audio/<lang>/<key>.mp3), played by VoiceClipPlayer. Benefits
///   beyond actually supporting Kinyarwanda: identical wording and timing
///   on every device, no dependence on which voices a given OS happens to
///   have installed, and a cue that starts in single-digit milliseconds
///   instead of whenever the platform engine gets round to it — which
///   matters when the correction has to land inside a compression cycle.
///
///   Web Speech survives as the English-only fallback for when a clip is
///   missing, because an English voice reading English text is still
///   correct. There is deliberately no equivalent for Kinyarwanda: silence
///   is better than confident nonsense, and the UI reports the difference
///   (see TtsService.voiceAvailable).
library;

import 'package:flutter_tts/flutter_tts.dart';
import 'package:logger/logger.dart';

import '../core/coaching/coaching_cues.dart';
import 'voice_clip_player.dart';

class TtsService {
  TtsService({VoiceClipPlayer? clips})
      : _clips = clips ?? VoiceClipPlayer();

  final VoiceClipPlayer _clips;
  final _tts = FlutterTts();
  final _log = Logger();

  bool _initialized = false;
  bool _isSpeaking = false;
  String _lang = 'en';

  /// Whether the active language can actually be spoken.
  ///
  /// English is always true — Web Speech backs it even with no clips.
  /// Kinyarwanda is true only once a clip has loaded, so the training UI can
  /// tell a trainee their coach is silent rather than leave them waiting for
  /// a voice that is never coming.
  bool get voiceAvailable => _lang != 'rw' || _clips.hasAudio;

  Future<void> init() async {
    await _tts.setLanguage('en-US');
    await _tts.setSpeechRate(0.9);
    await _tts.setVolume(1.0);
    await _tts.setPitch(1.0);

    _tts.setStartHandler(() => _isSpeaking = true);
    _tts.setCompletionHandler(() => _isSpeaking = false);
    _tts.setErrorHandler((msg) {
      _log.w('TtsService: $msg');
      _isSpeaking = false;
    });

    _clips.warm();
    _initialized = true;
    _log.i('TtsService: initialized');
  }

  void setLanguage(String lang) {
    _lang = lang;
    _clips.setLanguage(lang);
  }

  /// Speaks the cue registered under [key] in the active language.
  ///
  /// This is the path the live session uses; FeedbackEngine.shouldSpeak()
  /// has already decided the cue is worth hearing.
  Future<void> speakKey(String key) async {
    if (!_initialized) await init();
    if (_busy) {
      _log.i('TtsService: still speaking, skipping overlapping cue "$key"');
      return;
    }

    // A clip is the normal path for both languages.
    if (_clips.play(key)) return;

    if (_lang == 'rw') {
      // No Kinyarwanda clip and no Kinyarwanda voice to fall back on.
      // Reading the Kinyarwanda text with an English voice is what the old
      // implementation did and is worse than saying nothing.
      _log.w('TtsService: no Kinyarwanda clip for "$key" — staying silent');
      return;
    }

    await _speakEnglish(cueFor(key).en);
  }

  /// Speaks arbitrary text. English only — there is no Kinyarwanda voice to
  /// synthesize with, so a Kinyarwanda caller must go through [speakKey] and
  /// a baked clip.
  Future<void> speak(String message) async {
    if (!_initialized) await init();
    if (_busy) return;
    if (_lang == 'rw') {
      _log.w('TtsService: speak() has no Kinyarwanda voice — use speakKey()');
      return;
    }
    await _speakEnglish(message);
  }

  /// On the Web Speech API, cancelling an in-progress utterance fires an
  /// `error` event with reason "interrupted". FeedbackEngine already
  /// rate-limits cues, so a new non-critical cue is skipped while the coach
  /// is mid-sentence rather than barging in over it.
  bool get _busy => _isSpeaking || _clips.isPlaying;

  Future<void> stop() async {
    _clips.stop();
    await _tts.stop();
    _isSpeaking = false;
  }

  Future<void> dispose() async {
    _clips.dispose();
    await _tts.stop();
  }

  Future<void> _speakEnglish(String message) async {
    await _tts.setLanguage('en-US');
    await _tts.speak(message);
  }
}
