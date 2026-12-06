import type { BodyKind } from './types';

export type AudioConfig = {
  sfx: boolean;
  bgm: boolean;
};

// Gentle Chinese pentatonic scale (D4, E4, F#4, A4, B4, D5, E5, F#5, A5)
const PENTATONIC = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
const BGM_MELODY = [0, 3, 5, 4, 3, 2, 0, -1, 1, 3, 4, 6, 5, 3, 2, -1];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private lastHitTime = 0;
  private lastBrushTime = 0;
  private config: AudioConfig;
  private disposed = false;

  constructor(config: AudioConfig) {
    this.config = { ...config };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibility);
    }
  }

  private onVisibility = () => {
    if (!this.ctx) return;
    if (document.hidden) {
      if (this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
    } else if (this.config.sfx || this.config.bgm) {
      void this.ctx.resume().catch(() => {});
    }
  };

  updateConfig(config: AudioConfig) {
    this.config = { ...config };
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(config.sfx ? 0.48 : 0, this.ctx.currentTime, 0.03);
    }
    if (this.bgmBus && this.ctx) {
      this.bgmBus.gain.setTargetAtTime(config.bgm ? 0.14 : 0, this.ctx.currentTime, 0.08);
    }
    if (config.bgm) {
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      void ctx.resume().catch(() => {});
    }
    if (this.config.bgm) this.startBgmLoop();
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    if (!this.config.sfx && !this.config.bgm) return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      this.ctx = new Ctor();
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.config.sfx ? 0.48 : 0;
      this.sfxBus.connect(this.ctx.destination);

      this.bgmBus = this.ctx.createGain();
      this.bgmBus.gain.value = this.config.bgm ? 0.14 : 0;
      this.bgmBus.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private startBgmLoop() {
    if (this.bgmTimer !== null || typeof window === 'undefined') return;
    this.bgmTimer = window.setInterval(() => {
      if (!this.config.bgm || !this.ctx || !this.bgmBus || this.ctx.state !== 'running') return;
      const noteIdx = BGM_MELODY[this.bgmStep % BGM_MELODY.length];
      this.bgmStep += 1;
      if (noteIdx < 0) return;
      const freq = PENTATONIC[noteIdx];
      this.playPluck(freq, 0.22);
    }, 820);
  }

  private stopBgmLoop() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playPluck(freq: number, volume: number) {
    if (!this.ctx || !this.bgmBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, now + 1.1);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmBus);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.4);
    osc2.stop(now + 1.4);
  }

  brush(speed: number) {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    if (now - this.lastBrushTime < 0.055) return;
    this.lastBrushTime = now;

    const dur = 0.05;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      const env = Math.sin((i / data.length) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100 + Math.min(speed, 30) * 45;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.value = Math.min(0.14, 0.03 + speed * 0.004);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    noise.start(now);
  }

  inkDrop() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  hit(force: number, kindA: BodyKind, kindB: BodyKind) {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    if (now - this.lastHitTime < 0.038) return;
    this.lastHitTime = now;

    const isStone = kindA === 'stone' || kindB === 'stone';
    const isIce = kindA === 'ice' || kindB === 'ice';
    const isGlass = kindA === 'glass' || kindB === 'glass';

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (isGlass || isIce) {
      osc.type = 'sine';
      const base = isGlass ? 1150 : 880;
      osc.frequency.setValueAtTime(base + Math.min(force, 12) * 35, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.07);
    } else if (isStone) {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115 + Math.min(force, 14) * 14, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.1);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(200 + Math.min(force, 16) * 24, now);
      osc.frequency.exponentialRampToValueAtTime(82, now + 0.08);
    }

    gain.gain.setValueAtTime(Math.min(0.42, 0.06 + force * 0.025), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.12);

    // Crisp transient click
    const dur = 0.038;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = isStone ? 500 : isGlass ? 2200 : 900;
    const ng = ctx.createGain();
    ng.gain.value = Math.min(0.28, 0.03 + force * 0.015);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxBus);
    noise.start(now);
  }

  glassShatter() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const tones = [2280, 2950, 3620, 4210];
    tones.forEach((f, idx) => {
      const t = now + idx * 0.014;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + Math.random() * 220, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, t + 0.11);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g);
      g.connect(this.sfxBus as GainNode);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  woodBreak() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const dur = 0.14;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 1.4;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    noise.start(now);
  }

  bumper() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(590, now + 0.085);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.2);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  ropeSnap() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  explosion() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    // Low boom
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.36);
    og.gain.setValueAtTime(0.6, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(og);
    og.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.42);

    // Filtered crackle noise
    const dur = 0.38;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 1.3;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + dur);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.55, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxBus);
    noise.start(now);
  }

  shatterTarget() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    const dur = 0.24;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 1.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1850, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    noise.start(now);

    // Resonant lacquer chime
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    og.gain.setValueAtTime(0.18, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(og);
    og.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  jadeBreak() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const notes = [698.46, 523.25, 392.0];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.sfxBus as GainNode);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  win() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const notes = [587.33, 659.25, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.24, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(this.sfxBus as GainNode);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  uiTap() {
    if (!this.config.sfx) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.04);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  dispose() {
    this.disposed = true;
    this.stopBgmLoop();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.sfxBus = null;
    this.bgmBus = null;
  }
}
