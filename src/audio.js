/**
 * Gentle procedural Felt-Piano & Harp Music Box ambient engine using Web Audio API.
 * Zero external audio assets required — plays a warm, romantic major-9th arpeggio progression
 * bathed in soft algorithmic shimmer reverb.
 */
export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.isMuted = false;
    this.timerId = null;
    this.stepIndex = 0;

    // Warm romantic progression: Fmaj9 -> Cmaj7/E -> Dm9 -> Bbmaj7(#11)
    this.sequence = [
      // Fmaj9
      [174.61, 261.63, 329.63, 392.0, 440.0, 523.25],
      // Cmaj9/E
      [164.81, 261.63, 293.66, 392.0, 493.88, 587.33],
      // Dm9
      [146.83, 220.0, 261.63, 329.63, 440.0, 523.25],
      // Bbmaj9
      [233.08, 293.66, 349.23, 440.0, 523.25, 659.25],
    ];
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);

    // Lush warm stereo algorithmic hall impulse response
    const convolver = this.ctx.createConvolver();
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * 2.8);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.8) * 0.45;
      }
    }
    convolver.buffer = impulse;

    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.55;
    const dryGain = this.ctx.createGain();
    dryGain.gain.value = 0.65;

    // Warm felt low-pass filter
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 1650;
    this.filter.Q.value = 0.6;

    this.filter.connect(dryGain);
    this.filter.connect(convolver);
    convolver.connect(wetGain);

    dryGain.connect(this.masterGain);
    wetGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
  }

  start() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.isPlaying) return;

    this.isPlaying = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.isMuted ? 0.0001 : 0.22, now, 0.8);

    const scheduleNext = () => {
      if (!this.isPlaying) return;
      if (!this.isMuted && this.ctx.state === 'running') {
        this._playStep();
      }
      // Gentle rubato timing so it feels human and tender
      const delay = 620 + Math.sin(this.stepIndex * 0.7) * 95;
      this.timerId = window.setTimeout(scheduleNext, delay);
    };
    scheduleNext();
  }

  _playStep() {
    const chordIdx = Math.floor(this.stepIndex / 8) % this.sequence.length;
    const noteInBar = this.stepIndex % 8;
    const chord = this.sequence[chordIdx];

    // Gentle harp/felt-piano arpeggio pattern
    const pattern = [0, 1, 2, 4, 3, 5, 4, 2];
    const freq = chord[pattern[noteInBar]];
    this._triggerFeltNote(freq, noteInBar === 0 ? 0.24 : 0.14, noteInBar === 0 ? 3.8 : 2.6);

    // Occasional delicate high music-box sparkle harmonic
    if (noteInBar === 5 && Math.random() < 0.65) {
      this._triggerFeltNote(freq * 2, 0.045, 2.2);
    }

    this.stepIndex++;
  }

  _triggerFeltNote(freq, peakGain, duration) {
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.0015, now); // subtle warm chorus detune

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.25;

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peakGain, now + 0.045);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(noteGain);
    osc2.connect(g2);
    g2.connect(noteGain);
    noteGain.connect(this.filter);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (!this.isPlaying && !this.isMuted) {
      this.start();
      return this.isMuted;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0.0001 : 0.22, now, 0.25);
    }
    return this.isMuted;
  }
}
