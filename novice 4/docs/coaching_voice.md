# Spoken coaching — English and Kinyarwanda

## What a trainee hears

Coaching is cues, not sentences generated on the fly. Each cue belongs to one
**movement** of a chest compression, and the movement is what the trainee sees
on the banner, what the results screen reports, and what the organisation
insights aggregate:

| Phase        | What it covers                                    |
|--------------|---------------------------------------------------|
| `setup`      | Getting to the chest. Nothing scored yet.         |
| `placement`  | Both palms together, centre of the chest.         |
| `posture`    | Elbows locked, shoulders stacked over the hands.  |
| `depth`      | The down-stroke. 5–6 cm.                          |
| `recoil`     | The up-stroke. Full release, no leaning.          |
| `tempo`      | 100–120 per minute.                               |
| `continuity` | Not stopping once started.                        |
| `system`     | The coach talking about itself. Never a fault.    |

The catalogue lives in `lib/core/coaching/coaching_cues.dart` and is the only
place cue wording is written.

## Why clips and not live synthesis

No browser ships a Kinyarwanda voice. `flutter_tts` on web is the Web Speech
API, so the previous Kinyarwanda path fell through two dead tiers and ended at
`_speakEnglish(message)` — reading Kinyarwanda words aloud with an American
English voice. Choosing Kinyarwanda in settings produced speech no Kinyarwanda
speaker would follow, and nothing in the app said so.

Both languages are now pre-baked to `web/audio/<lang>/<key>.mp3` and played by
`VoiceClipPlayer`. Beyond actually supporting Kinyarwanda, that gives identical
wording and timing on every device, no dependence on which voices an OS happens
to have installed, and a cue that starts in milliseconds rather than whenever
the platform engine gets round to it — which matters when the correction has to
land inside a compression cycle of roughly half a second.

English keeps Web Speech as a fallback if a clip is missing, because an English
voice reading English text is still correct. **Kinyarwanda has no fallback** —
it stays silent and the UI says so (`TtsService.voiceAvailable`). Silence beats
confident nonsense.

### What clips cost

A clip cannot say "you're at 138 bpm". Measured values stay on screen; spoken
cues are banded mild/severe. `coaching_cues_test.dart` fails the build if any
cue text contains a digit.

## Regenerating the clips

```sh
pip install torch transformers scipy        # ffmpeg must be on PATH
python3 tools/prebake_cues.py               # both languages
python3 tools/prebake_cues.py --lang rw     # one
python3 tools/prebake_cues.py --list        # print the catalogue, bake nothing
```

The script parses the cue text out of the Dart catalogue, so the clips cannot
drift from what the app displays. Output is normalised to −16 LUFS (EBU R128):
raw MMS output peaks around −13 dBFS, too quiet for a training room, and
uneven level between clips makes a cue read as less urgent than the one before
it.

Voices: `facebook/mms-tts-eng` and `facebook/mms-tts-kin`. MMS is the only
openly available Kinyarwanda TTS.

## Open: the Kinyarwanda wording has not been signed off

The Kinyarwanda in the catalogue is a corrected first pass by someone who does
not speak it. It needs a native-speaking clinician to review before this goes
in front of trainees. Three defects found in the set it replaced, as a measure
of what that review is for:

- **Anatomy.** Every placement cue said `isaya` — the jaw — where the English
  said chest. A trainee following the Kinyarwanda coach was being told to
  compress the wrong part of the body.
- **Depth.** `too_deep` said `santimetero eshanu kugeza cyenda` — five to
  **nine** centimetres. The target is five to six. Nine is an injury.
- **Direction.** `body_lean` said `sonera imbere` — lean forward — which is the
  error the cue exists to correct.

None of this failed anything, because the two languages were parallel string
maps with nothing tying them together. They are now one record per cue, and
`coaching_cues_test.dart` asserts the specific things that went wrong:
no depth cue may name a number outside the target range, no cue may say
`isaya`, every placement cue must name `igituza`.

After wording sign-off, **recorded human audio should replace the generated
Kinyarwanda.** Drop the files in `web/audio/rw/` under the same names and the
player picks them up; nothing in the app needs to change.

## The metronome

`web/flutter_metronome.js` + `lib/services/metronome_service.dart`. Scheduled
against the Web Audio clock, not a Dart timer: at 110 bpm beats land every
545 ms, and `Timer.periodic` drifts audibly under a camera stream, MediaPipe
pose estimation and a hosted inference call per frame. A metronome that wanders
is worse than none, because the trainee is being asked to time a movement to
it.

It is the one coaching aid that needs no language, and the only one a trainee
can act on while the compression is still happening rather than after it.
`accentEvery: 30` marks the compression count in a 30:2 cycle.
