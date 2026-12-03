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
      const AC =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    delay = 0
  ) {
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
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  public playCoin() {
    const now = performance.now();
    if (now - this.lastCoinTime < 700) {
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

  public playBoost() {
    this.tone(330, 880, 0.25, 'sawtooth', 0.09);
    this.tone(660, 1320, 0.28, 'sine', 0.11, 0.05);
  }

  public playZoneShift() {
    [440, 554, 659, 880].forEach((n, idx) => this.tone(n, n, 0.2, 'triangle', 0.09, idx * 0.06));
  }

  /** Playful cartoon duck quack when startling a Plaza duck! */
  public playQuack() {
    this.tone(540, 290, 0.09, 'sawtooth', 0.11, 0);
    this.tone(480, 260, 0.1, 'sawtooth', 0.09, 0.08);
  }

  /** Bubbly splash for duck pool / secret waterfall curtain */
  public playSplash() {
    this.tone(280, 720, 0.16, 'sine', 0.11, 0);
    this.tone(420, 960, 0.14, 'triangle', 0.09, 0.06);
  }

  /** Heavy Harbour crane mechanical whir + crate smash! */
  public playCraneStart() {
    this.tone(140, 280, 0.35, 'sawtooth', 0.09, 0);
    this.tone(280, 340, 0.3, 'triangle', 0.08, 0.25);
  }

  public playCraneSmash() {
    this.tone(160, 42, 0.42, 'sawtooth', 0.22, 0);
    this.tone(110, 38, 0.48, 'square', 0.14, 0.03);
    [660, 880, 1175, 1568].forEach((n, idx) => this.tone(n, n * 1.1, 0.16, 'sine', 0.11, 0.14 + idx * 0.05));
  }

  /** Dramatic soaring major-9th revival chord when a district awakens in color! */
  public playAwakenWave() {
    // Low whoosh pulse
    this.tone(110, 260, 0.55, 'sine', 0.16, 0);
    // Shimmering rising arpeggio + warm chord bloom
    const chord = [261.6, 329.6, 392.0, 493.9, 587.3, 784.0, 1046.5];
    chord.forEach((f, idx) => {
      this.tone(f, f * 1.005, 0.72, idx % 2 === 0 ? 'triangle' : 'sine', 0.11, 0.08 + idx * 0.065);
    });
  }

  /** Celebratory sky firework launch & pop! */
  public playFirework() {
    this.tone(420, 1280, 0.22, 'sine', 0.06, 0);
    this.tone(240, 75, 0.26, 'sawtooth', 0.1, 0.23);
    this.tone(920, 520, 0.18, 'triangle', 0.08, 0.25);
  }
}
