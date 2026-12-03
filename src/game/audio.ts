export class SoundFX {
  private ctx: AudioContext | null = null;
  private muted = false;
  private comboStep = 0;
  private lastCoinTime = 0;

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType = 'triangle', gainPeak = 0.14, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  public playCoin() {
    const now = performance.now();
    if (now - this.lastCoinTime < 650) {
      this.comboStep = Math.min(this.comboStep + 1, 10);
    } else {
      this.comboStep = 0;
    }
    this.lastCoinTime = now;
    const base = 620 * Math.pow(1.06, this.comboStep);
    this.tone(base, base * 1.32, 0.11, 'sine', 0.13);
  }

  public playGem() {
    this.tone(784, 1175, 0.12, 'triangle', 0.14, 0);
    this.tone(1175, 1568, 0.16, 'sine', 0.12, 0.07);
  }

  public playPowerup() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => this.tone(n, n * 1.04, 0.14, 'triangle', 0.14, idx * 0.055));
  }

  public playJump(isDouble = false) {
    if (isDouble) {
      this.tone(360, 740, 0.15, 'triangle', 0.14);
    } else {
      this.tone(240, 520, 0.13, 'sine', 0.14);
    }
  }

  public playSlide() {
    this.tone(320, 120, 0.14, 'sawtooth', 0.07);
  }

  public playBoost() {
    this.tone(330, 880, 0.25, 'sawtooth', 0.09);
    this.tone(660, 1320, 0.28, 'sine', 0.11, 0.05);
  }

  public playZoneShift() {
    [440, 554, 659, 880].forEach((n, idx) => this.tone(n, n, 0.22, 'triangle', 0.11, idx * 0.07));
  }

  public playShieldBreak() {
    this.tone(520, 180, 0.24, 'sawtooth', 0.14);
    this.tone(780, 260, 0.2, 'triangle', 0.1, 0.04);
  }

  public playCrash() {
    this.tone(190, 55, 0.32, 'sawtooth', 0.18);
    this.tone(120, 42, 0.36, 'square', 0.1, 0.03);
  }
}
