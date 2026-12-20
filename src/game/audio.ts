const MUTE_KEY = 'sleepless-night:v1:muted';

/**
 * Inverted sleep audio engine:
 * - High HP (chaos ≈ 0): quiet, cozy soft low-pass white noise hum.
 * - Low HP (chaos -> 1): louder, brighter noise + subtle anxious mosquito buzz.
 */
export class SleepAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private buzzOsc: OscillatorNode | null = null;
  private buzzGain: GainNode | null = null;
  private runningAmbient = false;

  constructor() {
    this.muted = localStorage.getItem(MUTE_KEY) === '1';
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    this.syncAmbientMute();
    return this.muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.setupAmbient();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private setupAmbient(): void {
    if (!this.ctx) return;
    // Soft looping noise buffer (cozy rain/fan -> harsher static when chaotic)
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.2;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;

    const nGain = this.ctx.createGain();
    nGain.gain.value = 0;

    noiseSrc.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noiseSrc.start();

    // Subtle mosquito/tinnitus whine that only emerges at high chaos (low HP)
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 620;
    const buzzFilter = this.ctx.createBiquadFilter();
    buzzFilter.type = 'bandpass';
    buzzFilter.frequency.value = 640;
    buzzFilter.Q.value = 8;
    const bGain = this.ctx.createGain();
    bGain.gain.value = 0;
    osc.connect(buzzFilter);
    buzzFilter.connect(bGain);
    bGain.connect(this.ctx.destination);
    osc.start();

    this.noiseFilter = filter;
    this.noiseGain = nGain;
    this.buzzOsc = osc;
    this.buzzGain = bGain;
  }

  private syncAmbientMute(): void {
    if (!this.ctx || !this.noiseGain || !this.buzzGain) return;
    const now = this.ctx.currentTime;
    if (this.muted || !this.runningAmbient) {
      this.noiseGain.gain.setTargetAtTime(0, now, 0.12);
      this.buzzGain.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  updateAmbient(active: boolean, chaos: number, whiteNoiseLevel: number): void {
    this.runningAmbient = active;
    if (!this.ctx || !this.noiseGain || !this.noiseFilter || !this.buzzGain || !this.buzzOsc) {
      return;
    }
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.noiseGain.gain.setTargetAtTime(0, now, 0.12);
      this.buzzGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const c = Math.max(0, Math.min(1, chaos));
    // White noise stays soothing even with upgrades; high chaos brightens & raises it
    const baseNoise = 0.018 + whiteNoiseLevel * 0.008;
    this.noiseGain.gain.setTargetAtTime(baseNoise + c * 0.045, now, 0.15);
    this.noiseFilter.frequency.setTargetAtTime(280 + c * 1500, now, 0.2);

    // Buzz kicks in noticeably only when HP drops below ~55% (chaos > 0.45)
    const buzzAmount = Math.max(0, (c - 0.45) / 0.55);
    this.buzzGain.gain.setTargetAtTime(buzzAmount * 0.012, now, 0.15);
    this.buzzOsc.frequency.setTargetAtTime(
      580 + Math.sin(now * 9) * 35 + buzzAmount * 140,
      now,
      0.06,
    );
  }

  private tone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  playXp(chaos: number): void {
    const base = 420 + chaos * 180;
    this.tone(base, base * 1.35, 0.065, 'sine', 0.032 + chaos * 0.018);
  }

  playHit(chaos: number): void {
    this.tone(200 + chaos * 120, 75, 0.18, chaos > 0.5 ? 'sawtooth' : 'triangle', 0.065 + chaos * 0.055);
  }

  playLaser(): void {
    this.tone(680, 220, 0.14, 'triangle', 0.045);
  }

  playPillow(): void {
    this.tone(300, 170, 0.09, 'sine', 0.04);
  }

  playPulse(): void {
    this.tone(190, 95, 0.16, 'sine', 0.035);
  }

  playLevelUp(): void {
    this.tone(392, 523, 0.14, 'triangle', 0.065);
    setTimeout(() => this.tone(523, 784, 0.18, 'triangle', 0.06), 75);
  }

  playAlarm(): void {
    // Classic jarring digital alarm beep-beep
    [0, 160, 320].forEach((delay) => {
      setTimeout(() => this.tone(920, 920, 0.1, 'square', 0.065), delay);
    });
  }

  playDawnWin(): void {
    [392, 494, 587, 784].forEach((f, i) => {
      setTimeout(() => this.tone(f, f * 1.01, 0.24, 'sine', 0.055), i * 110);
    });
  }
}
