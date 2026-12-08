// audio.js — every sound in the game is synthesised live with the Web Audio API.
// No audio files, no network: whistle, kick thump, crowd roar and UI clicks are all
// built from oscillators and filtered noise, composed here from scratch.

export class SoundEngine {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdSource = null;
  }

  /** Create the audio graph on the first user gesture (browsers require one). */
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.context.destination);
      this.startCrowdBed();
    } catch {
      this.context = null; // Audio unavailable: the game stays silent, never crashes.
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  /** A low, looping crowd murmur under everything, made from filtered noise. */
  startCrowdBed() {
    const ctx = this.context;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.035;
    source.connect(filter).connect(this.crowdGain).connect(this.master);
    source.start();
    this.crowdSource = source;
  }

  /** A short burst of filtered noise, the crowd rising for a goal or a big chance. */
  cheer(intensity = 1) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.5 * intensity, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2.5, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.4;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
  }

  /** The referee's whistle: two tones, the second longer, like a real pea whistle. */
  whistle(blasts = 1) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    for (let b = 0; b < blasts; b++) {
      const start = now + b * 0.55;
      const length = b === blasts - 1 ? 0.7 : 0.32;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, start);
      osc.frequency.linearRampToValueAtTime(2150, start + length);
      const tremolo = ctx.createOscillator();
      tremolo.frequency.value = 28;
      const tremoloGain = ctx.createGain();
      tremoloGain.gain.value = 0.12;
      tremolo.connect(tremoloGain).connect(osc.frequency);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.setValueAtTime(0.14, start + length - 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + length + 0.05);
      tremolo.start(start);
      tremolo.stop(start + length + 0.05);
    }
  }

  /** The thump of boot on ball: a fast pitch drop plus a noise click. */
  kick(power = 1) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35 * power, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** A soft UI click for menu buttons. */
  click() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 880;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.08);
  }
}
