import type { TaskMaterial } from '../types/task.ts';

class TactileAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastCollisionMs = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock() {
    this.ensureContext();
  }

  public playCollisionThud(material: TaskMaterial, intensity: number) {
    const nowMs = performance.now();
    if (intensity < 0.08 || nowMs - this.lastCollisionMs < 42) return;
    this.lastCollisionMs = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gainScale = Math.min(0.24, 0.035 + intensity * 0.2);

    if (material === 'steel') {
      // Crisp damped metallic clank
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      harmonic.type = 'sine';
      osc.frequency.setValueAtTime(140 + intensity * 35, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.14);
      harmonic.frequency.setValueAtTime(520 + intensity * 120, now);
      harmonic.frequency.exponentialRampToValueAtTime(410, now + 0.11);

      gain.gain.setValueAtTime(gainScale * 0.85, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);

      osc.connect(gain);
      harmonic.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      harmonic.start(now);
      osc.stop(now + 0.16);
      harmonic.stop(now + 0.12);
      return;
    }

    if (material === 'stone') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(74 + intensity * 22, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.14);

      gain.gain.setValueAtTime(gainScale * 1.1, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
      this.playNoiseBurst(ctx, now, 0.04, 240, gainScale * 0.4);
      return;
    }

    if (material === 'wood' || material === 'terracotta') {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const base = material === 'terracotta' ? 290 : 195;
      osc.frequency.setValueAtTime(base + intensity * 50, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.48, now + 0.08);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(material === 'terracotta' ? 920 : 520, now);
      filter.Q.setValueAtTime(1.5, now);

      gain.gain.setValueAtTime(gainScale * 0.85, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
      return;
    }

    if (material === 'ceramic') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(860 + intensity * 140, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.075);

      gain.gain.setValueAtTime(gainScale * 0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
      return;
    }

    // Glass clink
    const freqs = [1480 + intensity * 220, 2240 + intensity * 180];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);
      gain.gain.setValueAtTime(gainScale * (i === 0 ? 0.34 : 0.18), now);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.09 + i * 0.03);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  }

  public playWeldSnap(material: TaskMaterial) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const baseFreq =
      material === 'glass'
        ? 1680
        : material === 'ceramic'
          ? 1120
          : material === 'steel'
            ? 420
            : material === 'stone'
              ? 320
              : 540;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = material === 'glass' || material === 'ceramic' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.075);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);

    this.playNoiseBurst(ctx, now, 0.032, material === 'glass' ? 3400 : 1200, 0.12);
  }

  public playGlassShatter() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const partials = [1840, 2410, 2980, 3560, 4120];
    partials.forEach((freq, idx) => {
      const t = now + idx * 0.016;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq + (idx % 2 === 0 ? 60 : -45), t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t + 0.13);

      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });

    this.playNoiseBurst(ctx, now, 0.11, 4200, 0.15);
  }

  public playIncinerateChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1174.66];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.042;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.08 - idx * 0.012, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0006, start + 0.46);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterFreq: number,
    volume: number,
  ) {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(1.1, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
  }
}

export const audioEngine = new TactileAudioEngine();
