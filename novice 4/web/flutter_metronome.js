// Novice — compression metronome.
//
// WHY WEB AUDIO AND NOT A DART TIMER FIRING AN <audio> ELEMENT:
//   The target is 100–120 compressions per minute, so beats land every
//   500–600 ms. Dart's Timer.periodic and setInterval both drift and jitter
//   by tens of milliseconds under the load this app already carries — a
//   camera stream, MediaPipe pose estimation and a hosted inference call per
//   frame. A metronome that wanders is worse than none, because the trainee
//   is being asked to time a movement to it.
//
//   AudioContext timestamps come from the audio clock, which is independent
//   of the main thread. Beats are scheduled ahead of time against that clock
//   and play at exactly the time given, whatever the renderer is doing. The
//   polling loop only has to run often enough to stay ahead of the lookahead
//   window, so its own jitter never reaches the sound.
//
// The click is synthesized rather than loaded: it is two oscillator cycles
// and an envelope, which costs nothing and removes an asset that could 404.

(function () {
  'use strict';

  var LOOKAHEAD_S = 0.2;    // how far ahead beats are scheduled
  var TICK_MS = 50;         // how often the scheduler tops up the window

  var ctx = null;
  var timer = null;
  var nextBeatAt = 0;
  var bpm = 110;
  var accentEvery = 0;      // 0 = every beat identical

  function ensureContext() {
    if (!ctx) {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    // Autoplay policy suspends a context created before a user gesture.
    // The metronome is only ever started from a tap, so resuming here is
    // enough and does not need its own prompt.
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  var beatIndex = 0;

  function scheduleClick(at, accent) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = accent ? 1600 : 1100;
    // A 35 ms exponential decay reads as a click rather than a tone, and is
    // short enough that two beats never overlap even at 120 bpm.
    gain.gain.setValueAtTime(accent ? 0.5 : 0.32, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.05);
  }

  function pump() {
    if (!ctx) return;
    var interval = 60 / bpm;
    while (nextBeatAt < ctx.currentTime + LOOKAHEAD_S) {
      var accent = accentEvery > 0 && (beatIndex % accentEvery) === 0;
      scheduleClick(nextBeatAt, accent);
      nextBeatAt += interval;
      beatIndex++;
    }
  }

  window._noviceMetronomeStart = function (targetBpm, accent) {
    if (!ensureContext()) return false;
    bpm = Math.max(40, Math.min(200, targetBpm || 110));
    accentEvery = accent || 0;
    if (timer) return true;
    beatIndex = 0;
    nextBeatAt = ctx.currentTime + 0.1;
    pump();
    timer = window.setInterval(pump, TICK_MS);
    return true;
  };

  window._noviceMetronomeSetBpm = function (targetBpm) {
    bpm = Math.max(40, Math.min(200, targetBpm || 110));
  };

  window._noviceMetronomeStop = function () {
    if (timer) {
      window.clearInterval(timer);
      timer = null;
    }
    // Beats already inside the lookahead window are committed to the audio
    // clock and will still sound — at most 200 ms of tail. Cancelling them
    // would mean tracking every oscillator for the sake of a fifth of a
    // second.
    nextBeatAt = 0;
  };

  window._noviceMetronomeRunning = function () {
    return timer !== null;
  };
})();
