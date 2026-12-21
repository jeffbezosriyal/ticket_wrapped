/**
 * Toggleable Web Audio API sound effects (click, ticket tear, stamp slam, reveal chord).
 * Safely swallows autoplay or missing-API errors.
 */
class CinemaSFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  tone(freq, dur = 0.08, type = 'triangle', gainVal = 0.05) {
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Audio blocked gracefully
    }
  }

  playClick() {
    this.tone(420, 0.05, 'sine', 0.035);
  }

  playTear() {
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const bufferSize = Math.floor(ctx.sampleRate * 0.16);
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
      gain.gain.value = 0.09;
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
    } catch {
      // Ignore audio errors
    }
  }

  playStamp() {
    this.tone(130, 0.12, 'square', 0.045);
    setTimeout(() => this.tone(95, 0.1, 'triangle', 0.05), 40);
  }

  playReveal() {
    [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.25, 'triangle', 0.04), i * 80);
    });
  }
}

export const sfx = new CinemaSFX();
