// Novice — CPR-AI Coach
// GNU General Public License v3.0
// Copyright (C) 2024 Jean Robert Gatwaza — African Leadership University

/// The spoken coaching catalogue: one entry per cue, each tied to the
/// movement it corrects, with English and Kinyarwanda wording and the
/// pre-baked clip that carries it.
///
/// WHY A CATALOGUE AND NOT TWO STRING MAPS:
///   The previous design kept AppConstants.promptsEn and .promptsRw as
///   parallel maps. Nothing held them in step, and they drifted: the
///   Kinyarwanda set said "isaya" (jaw) where the English said chest, and
///   "santimetero eshanu kugeza cyenda" (five to nine centimetres) where
///   the English said five to six. A trainee following the Kinyarwanda
///   coach was being told to compress the wrong part of the body to almost
///   twice the correct depth. Pairing the two languages in one record makes
///   that class of drift visible at the point of editing, and a missing
///   translation a compile error rather than a silent English fallback.
///
/// WHY CLIPS AND NOT LIVE SYNTHESIS:
///   Browsers ship no Kinyarwanda voice. flutter_tts on web is the Web
///   Speech API, so the old RW path ended at _speakEnglish() and read
///   Kinyarwanda words aloud with an American English voice. Clips are
///   pre-baked instead (see tools/prebake_cues.py) and played straight from
///   /app/audio/<lang>/<clip>. That also fixes the latency and timing
///   variance of on-device synthesis, which matters when a cue has to land
///   inside a compression cycle of roughly half a second.
///
/// THE COST OF CLIPS:
///   A clip cannot say "you're at 138 bpm". Numbers stay on screen and the
///   spoken cue is banded (mild vs severe) — the design FeedbackEngine
///   already assumed. Keep cue text free of specific measured values.
///
/// TRANSLATION STATUS:
///   The Kinyarwanda wording below is a corrected first pass and has NOT
///   been signed off by a native-speaking clinician. It is generated speech
///   (facebook/mms-tts-kin), not a recorded human. Both need a review pass
///   before this ships to trainees — see docs/coaching_voice.md.
library;

/// The movement a cue belongs to, ordered the way a rescuer performs them.
///
/// Phase is what makes a cue "movement-specific": it is how the UI groups
/// corrections, how the results screen attributes errors to a part of the
/// technique, and how the coach avoids correcting the down-stroke while the
/// hands are still in the wrong place.
enum CoachingPhase {
  /// Getting to the chest at all — nothing is being assessed yet.
  setup,

  /// Where the hands sit: both palms together, centre of the chest.
  placement,

  /// The frame doing the work: elbows locked, shoulders stacked over hands.
  posture,

  /// The down-stroke: 5–6 cm.
  depth,

  /// The up-stroke: full release, no leaning on the chest.
  recoil,

  /// 100–120 compressions per minute.
  tempo,

  /// Not stopping once started.
  continuity,

  /// The coach talking about itself — connection, scoring, readiness.
  /// Never a fault on the rescuer's part.
  system,
}

extension CoachingPhaseLabel on CoachingPhase {
  /// Short label for the UI, in English.
  String get label => switch (this) {
        CoachingPhase.setup => 'Getting started',
        CoachingPhase.placement => 'Hand placement',
        CoachingPhase.posture => 'Posture',
        CoachingPhase.depth => 'Depth',
        CoachingPhase.recoil => 'Recoil',
        CoachingPhase.tempo => 'Tempo',
        CoachingPhase.continuity => 'Continuity',
        CoachingPhase.system => 'Coach',
      };

  /// Short label for the UI, in Kinyarwanda.
  String get labelRw => switch (this) {
        CoachingPhase.setup => 'Gutangira',
        CoachingPhase.placement => 'Aho ibiganza bishyirwa',
        CoachingPhase.posture => 'Imyanya y’umubiri',
        CoachingPhase.depth => 'Ubujyakuzimu',
        CoachingPhase.recoil => 'Igituza gisubira hejuru',
        CoachingPhase.tempo => 'Umuvuduko',
        CoachingPhase.continuity => 'Gukomeza',
        CoachingPhase.system => 'Umutoza',
      };
}

/// One spoken correction.
class CoachingCue {
  const CoachingCue({
    required this.key,
    required this.phase,
    required this.en,
    required this.rw,
  });

  /// Matches FeedbackPrompt.key.
  final String key;

  final CoachingPhase phase;

  /// English wording. Also the Web Speech fallback text when a clip is
  /// missing, so it has to read correctly as plain text.
  final String en;

  /// Kinyarwanda wording. There is no synthesis fallback for this — if the
  /// clip is absent the coach stays silent in Kinyarwanda rather than read
  /// these words with an English voice.
  final String rw;

  /// Pre-baked clip, relative to /app/audio/<lang>/.
  String get clip => '$key.mp3';

  String text(String language) => language == 'rw' ? rw : en;
}

/// Every cue the coach can speak, keyed by FeedbackPrompt.key.
const Map<String, CoachingCue> coachingCues = {
  // ── Setup ───────────────────────────────────────────────────────────────
  'start': CoachingCue(
    key: 'start',
    phase: CoachingPhase.setup,
    en: 'Both palms together at the centre of the chest. Begin compressions.',
    rw: 'Shyira ibiganza byombi hamwe hagati y’igituza. Tangira ukande.',
  ),
  'not_compressing': CoachingCue(
    key: 'not_compressing',
    phase: CoachingPhase.setup,
    en: 'Hands on the chest — start compressing now.',
    rw: 'Ibiganza ku gituza — tangira ukande nonaha.',
  ),
  'no_compression_motion': CoachingCue(
    key: 'no_compression_motion',
    phase: CoachingPhase.setup,
    en: 'Start compressions: push hard and fast on the centre of the chest.',
    rw: 'Tangira ukande: kanda cyane kandi vuba hagati y’igituza.',
  ),

  // ── Hand placement ──────────────────────────────────────────────────────
  // One cue covers every placement failure (too high, too low, off to one
  // side, palms apart). FeedbackEngine deliberately does not distinguish
  // them: the correction is the same move, and naming a direction the
  // geometry got wrong is worse than naming none.
  'hand_placement': CoachingCue(
    key: 'hand_placement',
    phase: CoachingPhase.placement,
    en: 'Place your hands together at the centre of the chest.',
    rw: 'Shyira ibiganza byombi hamwe hagati y’igituza.',
  ),
  'hand_too_high': CoachingCue(
    key: 'hand_too_high',
    phase: CoachingPhase.placement,
    en: 'A little lower — centre of the chest.',
    rw: 'Manura ibiganza gato — hagati y’igituza.',
  ),
  'hand_too_low': CoachingCue(
    key: 'hand_too_low',
    phase: CoachingPhase.placement,
    en: 'A little higher — centre of the chest.',
    rw: 'Zamura ibiganza gato — hagati y’igituza.',
  ),

  // ── Posture ─────────────────────────────────────────────────────────────
  'bent_elbows': CoachingCue(
    key: 'bent_elbows',
    phase: CoachingPhase.posture,
    en: 'Lock your elbows. Push straight down from your shoulders.',
    rw: 'Gorora amaboko. Kanda uhereye ku bitugu.',
  ),
  'body_lean': CoachingCue(
    key: 'body_lean',
    phase: CoachingPhase.posture,
    // The old Kinyarwanda here said "sonera imbere" — lean forward — which
    // is the error, not the correction.
    en: 'Shoulders directly over your hands.',
    rw: 'Ibitugu bibe hejuru y’ibiganza.',
  ),

  // ── Depth ───────────────────────────────────────────────────────────────
  'too_shallow': CoachingCue(
    key: 'too_shallow',
    phase: CoachingPhase.depth,
    en: 'Push harder — go deeper, about five centimetres.',
    rw: 'Kanda cyane — gera kuri santimetero eshanu.',
  ),
  'too_shallow_severe': CoachingCue(
    key: 'too_shallow_severe',
    phase: CoachingPhase.depth,
    en: 'Much too shallow. Push hard — five to six centimetres.',
    rw: 'Ntukanda bihagije. Kanda cyane — santimetero eshanu kugeza esheshatu.',
  ),
  'too_deep': CoachingCue(
    key: 'too_deep',
    phase: CoachingPhase.depth,
    // The old Kinyarwanda said "kugeza cyenda" — up to nine centimetres.
    en: 'Ease off slightly — five to six centimetres is enough.',
    rw: 'Gabanya gato — santimetero eshanu kugeza esheshatu birahagije.',
  ),
  'too_deep_severe': CoachingCue(
    key: 'too_deep_severe',
    phase: CoachingPhase.depth,
    en: 'Way too deep. Ease off — five to six centimetres is enough.',
    rw: 'Urakanda cyane cyane. Gabanya — santimetero eshanu kugeza esheshatu.',
  ),

  // ── Recoil ──────────────────────────────────────────────────────────────
  'incomplete_decomp': CoachingCue(
    key: 'incomplete_decomp',
    phase: CoachingPhase.recoil,
    en: 'Allow full chest recoil. Let it come all the way back up.',
    rw: 'Reka igituza gisubire hejuru burundu. Ntukigwemo.',
  ),

  // ── Tempo ───────────────────────────────────────────────────────────────
  'rate_too_slow': CoachingCue(
    key: 'rate_too_slow',
    phase: CoachingPhase.tempo,
    en: 'Faster — push to the beat.',
    rw: 'Yihuta gato — komeza ku muvuduko.',
  ),
  'rate_too_slow_severe': CoachingCue(
    key: 'rate_too_slow_severe',
    phase: CoachingPhase.tempo,
    en: 'Way too slow. Push hard and fast, now.',
    rw: 'Uragenda gahoro cyane. Kanda vuba kandi cyane, nonaha.',
  ),
  'rate_too_fast': CoachingCue(
    key: 'rate_too_fast',
    phase: CoachingPhase.tempo,
    en: 'Ease back — you’re rushing it.',
    rw: 'Gabanya umuvuduko gato.',
  ),
  'rate_too_fast_severe': CoachingCue(
    key: 'rate_too_fast_severe',
    phase: CoachingPhase.tempo,
    en: 'Way too fast. Slow right down.',
    rw: 'Uragenda vuba cyane. Gabanya umuvuduko.',
  ),

  // ── Continuity ──────────────────────────────────────────────────────────
  'pause_detected': CoachingCue(
    key: 'pause_detected',
    phase: CoachingPhase.continuity,
    en: 'Don’t stop. Keep compressions going.',
    rw: 'Ntuhagarare. Komeza ukande.',
  ),

  // ── Coach ───────────────────────────────────────────────────────────────
  // 'good' is spoken at most once per sustained-correct streak
  // (FeedbackEngine._praiseAfterCompressions). Silence is the normal signal
  // that technique is right.
  'good': CoachingCue(
    key: 'good',
    phase: CoachingPhase.system,
    en: 'Good rhythm — keep that up.',
    rw: 'Uri gukora neza — komeza.',
  ),
  'awaiting_compressions': CoachingCue(
    key: 'awaiting_compressions',
    phase: CoachingPhase.system,
    en: 'Good — keep going. Scoring your technique now.',
    rw: 'Nibyiza — komeza. Ndasuzuma uko ukora.',
  ),
  'model_unavailable': CoachingCue(
    key: 'model_unavailable',
    phase: CoachingPhase.system,
    en: 'Reconnecting to the coach — keep practising, '
        'you’ll still be able to review your form.',
    rw: 'Turongera guhuza n’umutoza — komeza kwitoza, '
        'uzabasha kureba uko wakoze.',
  ),
};

/// Falls back to 'good' for an unknown key, matching the previous
/// TtsService behaviour — an unmapped key should not crash a live session.
CoachingCue cueFor(String key) => coachingCues[key] ?? coachingCues['good']!;
