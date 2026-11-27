// All sound is synthesized with WebAudio: no audio files, no network.
// A tiny folk tune loops under play; short blips mark jumps, pickups, hits and
// the farmer's shouts. Everything is created lazily on the first user gesture,
// so the page never asks for audio before the player has touched it.

const MELODY = [
  // [midi note, beats] — a cheerful barn-dance line in C major.
  [72, 1], [76, 1], [79, 1], [76, 1], [81, 1.5], [79, 0.5], [76, 1], [74, 1],
  [72, 1], [74, 1], [76, 1], [79, 1], [81, 1], [79, 1], [76, 1], [72, 2],
  [67, 1], [72, 1], [74, 1], [76, 1], [79, 1.5], [76, 0.5], [74, 1], [72, 1],
  [74, 1], [76, 1], [79, 1], [81, 1], [83, 1], [81, 1], [79, 1], [76, 2],
];
const BEAT_SECONDS = 0.22;

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createAudio() {
  let context = null;
  let musicTimer = null;
  let muted = false;
  let melodyIndex = 0;
  let nextNoteTime = 0;

  function ensure() {
    if (context) return context;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    return context;
  }

  /** Call from any user gesture: unlocks audio and starts the tune. */
  function unlock() {
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    if (!musicTimer) startMusic();
  }

  function tone(freq, duration, type, volume, when = 0, slideTo = null) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function startMusic() {
    const ctx = ensure();
    if (!ctx) return;
    melodyIndex = 0;
    nextNoteTime = ctx.currentTime + 0.1;
    musicTimer = window.setInterval(() => {
      if (muted || !context) return;
      while (nextNoteTime < context.currentTime + 0.3) {
        const [note, beats] = MELODY[melodyIndex % MELODY.length];
        const length = beats * BEAT_SECONDS;
        tone(midiToFreq(note), length * 0.9, 'triangle', 0.05, nextNoteTime - context.currentTime);
        tone(midiToFreq(note - 12), length * 0.9, 'sine', 0.035, nextNoteTime - context.currentTime);
        melodyIndex += 1;
        nextNoteTime += length;
      }
    }, 120);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) stopMusic();
      else if (context) startMusic();
      return muted;
    },

    /** The turkey's proud gobble: three quick descending clucks. */
    gobble() {
      tone(320, 0.09, 'square', 0.08, 0, 240);
      tone(280, 0.09, 'square', 0.08, 0.11, 200);
      tone(360, 0.16, 'square', 0.09, 0.22, 180);
    },
    jump() {
      tone(280, 0.16, 'sine', 0.1, 0, 620);
    },
    slide() {
      tone(500, 0.18, 'sawtooth', 0.04, 0, 180);
    },
    dash() {
      tone(180, 0.2, 'sawtooth', 0.06, 0, 720);
    },
    pickup() {
      tone(880, 0.09, 'sine', 0.09);
      tone(1318, 0.12, 'sine', 0.08, 0.07);
    },
    feather() {
      tone(1046, 0.1, 'sine', 0.09);
      tone(1318, 0.1, 'sine', 0.09, 0.08);
      tone(1568, 0.16, 'sine', 0.09, 0.16);
    },
    pie() {
      tone(523, 0.12, 'triangle', 0.1);
      tone(659, 0.12, 'triangle', 0.1, 0.1);
      tone(784, 0.2, 'triangle', 0.1, 0.2);
    },
    thud() {
      tone(140, 0.18, 'sawtooth', 0.12, 0, 60);
    },
    knifeWhoosh() {
      tone(900, 0.14, 'sawtooth', 0.04, 0, 240);
    },
    /** The farmer spots the turkey: two angry shouts. */
    shout() {
      tone(220, 0.14, 'square', 0.09, 0, 160);
      tone(196, 0.2, 'square', 0.1, 0.16, 130);
    },
    alarm() {
      tone(660, 0.12, 'square', 0.07);
      tone(660, 0.12, 'square', 0.07, 0.16);
      tone(660, 0.2, 'square', 0.07, 0.32);
    },
    /** Escaped: a little victory fanfare. */
    fanfare() {
      const notes = [72, 76, 79, 84, 79, 84];
      notes.forEach((note, i) => tone(midiToFreq(note), 0.28, 'triangle', 0.11, i * 0.14));
      tone(midiToFreq(60), 0.9, 'sine', 0.06, 0);
    },
    /** Caught: a sad descending line. */
    caught() {
      const notes = [76, 74, 72, 67];
      notes.forEach((note, i) => tone(midiToFreq(note), 0.3, 'triangle', 0.1, i * 0.22));
    },
  };
}
