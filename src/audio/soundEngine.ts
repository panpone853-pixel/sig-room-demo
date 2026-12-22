/**
 * Lightweight procedural Web Audio synthesizer for Signal Room.
 * Zero external audio assets; safe against autoplay restrictions.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private toneOsc: OscillatorNode | null = null;
  private toneGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopCarrierPreview();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playClick(pitch = 620): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.65, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playHit(perfect = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = perfect ? [659.25, 987.77] : [523.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.09, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.05 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.24);
    });
  }

  public playMiss(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(112, now + 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playPing(clarity01: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const freq = 320 + clarity01 * 640;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.04, now + 0.18);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playShutter(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.05);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.065, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }

  public startCarrierPreview(freqNormalized: number, pulseWidth: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.toneOsc || !this.toneGain) {
      this.toneOsc = ctx.createOscillator();
      this.toneGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      this.toneOsc.type = pulseWidth > 0.55 ? 'square' : 'sawtooth';
      this.toneGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.toneOsc.connect(filter);
      filter.connect(this.toneGain);
      this.toneGain.connect(ctx.destination);
      this.toneOsc.start();
    }
    this.toneOsc.frequency.setTargetAtTime(160 + freqNormalized * 340, ctx.currentTime, 0.04);
    this.toneGain.gain.setTargetAtTime(0.032, ctx.currentTime, 0.05);
  }

  public updateCarrierPreview(freqNormalized: number, pulseWidth: number): void {
    if (!this.ctx || !this.toneOsc || !this.toneGain) return;
    this.toneOsc.type = pulseWidth > 0.5 ? 'square' : 'triangle';
    this.toneOsc.frequency.setTargetAtTime(160 + freqNormalized * 340, this.ctx.currentTime, 0.04);
  }

  public stopCarrierPreview(): void {
    if (this.toneOsc && this.toneGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.toneGain.gain.setTargetAtTime(0.0001, now, 0.03);
        const osc = this.toneOsc;
        window.setTimeout(() => {
          try {
            osc.stop();
            osc.disconnect();
          } catch {
            // already stopped
          }
        }, 120);
      } catch {
        // ignore
      }
    }
    this.toneOsc = null;
    this.toneGain = null;
  }
}

export const soundEngine = new SoundEngine();
