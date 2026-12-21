const MUTE_KEY = 'sleepless-night:v1:muted';

/**
 * Optional BGM: public/audio/<file>.mp3, enabled by listing its key in
 * public/audio/manifest.json ({"tracks": ["title", "calm", "restless"]}).
 * Without it the synthesized ambience below carries the sound on its own.
 * - title: menus and summary
 * - calm + restless: in-round layers, started together and crossfaded by chaos
 * - calm alone: one track for the whole game, kept low and continuous
 */
const BGM_FILES = { title: 'bgm_title', calm: 'bgm_calm', restless: 'bgm_restless' } as const;
type BgmKey = keyof typeof BGM_FILES;
/** menu = title loop · round = calm/restless layers · duck = round, quieter (level-up) · silent = ads, alarm */
export type MusicScene = 'menu' | 'round' | 'duck' | 'silent';
const BGM_VOL = { title: 0.32, calm: 0.3, restless: 0.3 };
/** Volume when calm is the only track: background music, well under the sound effects. */
const BGM_SINGLE_VOL = 0.08;
const BGM_FADE_SEC = 0.7;

interface BgmTrack {
  gain: GainNode;
  buffer: AudioBuffer | null;
  src: AudioBufferSourceNode | null;
}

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
  private bgm: Partial<Record<BgmKey, BgmTrack>> = {};
  private scene: MusicScene = 'menu';
  private chaos = 0;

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
      this.loadBgm();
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

  /** public/audio/manifest.json lists which BGM files exist, so missing ones are never requested. */
  private loadBgm(): void {
    fetch('./audio/manifest.json')
      .then((res) => (res.ok ? res.json() : { tracks: [] }))
      .then((m: { tracks?: string[] }) => {
        const listed = new Set(m.tracks ?? []);
        this.loadBgmTracks((Object.keys(BGM_FILES) as BgmKey[]).filter((k) => listed.has(k)));
      })
      .catch(() => {});
  }

  private loadBgmTracks(keys: BgmKey[]): void {
    const ctx = this.ctx;
    if (!ctx) return;
    keys.forEach((key) => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(ctx.destination);
      const track: BgmTrack = { gain, buffer: null, src: null };
      this.bgm[key] = track;
      fetch(`./audio/${BGM_FILES[key]}.mp3`)
        .then((res) => {
          if (!res.ok) throw new Error(String(res.status));
          return res.arrayBuffer();
        })
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          track.buffer = buffer;
          if (key === 'title') this.startTrack('title', ctx.currentTime);
          else if (this.bgm.calm?.buffer && (this.bgm.restless?.buffer || !this.bgm.restless)) this.restartRoundLayers();
          this.applyMusic();
        })
        .catch(() => {
          /* no file: keep the synthesized ambience */
        });
    });
  }

  private startTrack(key: BgmKey, when: number): void {
    const track = this.bgm[key];
    if (!this.ctx || !track?.buffer) return;
    try {
      track.src?.stop();
    } catch {
      /* already stopped */
    }
    const src = this.ctx.createBufferSource();
    src.buffer = track.buffer;
    src.loop = true;
    src.connect(track.gain);
    src.start(when);
    track.src = src;
  }

  /** Start calm and restless at the same instant so their phrases stay aligned. */
  private restartRoundLayers(): void {
    if (!this.ctx) return;
    const when = this.ctx.currentTime + 0.05;
    this.startTrack('calm', when);
    this.startTrack('restless', when);
  }

  private hasRoundMusic(): boolean {
    return !!this.bgm.calm?.buffer;
  }

  /** Only the calm file is listed: it plays everywhere instead of crossfading layers. */
  private singleTrack(): boolean {
    return !!this.bgm.calm && !this.bgm.restless;
  }

  /** Called by main.ts whenever the screen changes. */
  setMusicScene(scene: MusicScene): void {
    if (scene === this.scene) return;
    const enteringRound = scene === 'round' && this.scene === 'menu';
    this.scene = scene;
    if (enteringRound) {
      this.chaos = 0;
      if (!this.singleTrack()) this.restartRoundLayers();
    }
    this.applyMusic();
  }

  private applyMusic(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const c = this.chaos;
    const round = this.scene === 'round' || this.scene === 'duck';
    const duck = this.scene === 'duck' ? 0.4 : 1;
    // Restless layer fades in from ~20% chaos and dominates near wake-up
    const restlessMix = Math.min(1, Math.max(0, (c - 0.2) / 0.6));
    const menu = this.scene === 'menu';
    const target: Record<BgmKey, number> = this.singleTrack()
      ? {
          title: menu ? BGM_VOL.title : 0,
          // One looping song: under the title theme if there is one, slightly softer as chaos rises
          calm: (menu && !this.bgm.title) || round ? BGM_SINGLE_VOL * (1 - c * 0.35) * duck : 0,
          restless: 0,
        }
      : {
          title: menu ? BGM_VOL.title : 0,
          calm: round ? BGM_VOL.calm * (1 - restlessMix * 0.75) * duck : 0,
          restless: round ? BGM_VOL.restless * restlessMix * duck : 0,
        };
    (Object.keys(target) as BgmKey[]).forEach((key) => {
      const track = this.bgm[key];
      if (!track) return;
      const v = this.muted || !track.buffer ? 0 : target[key];
      track.gain.gain.setTargetAtTime(v, now, BGM_FADE_SEC / 3);
    });
  }

  private syncAmbientMute(): void {
    this.applyMusic();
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
    if (Math.abs(c - this.chaos) > 0.02) {
      this.chaos = c;
      this.applyMusic();
    }
    // White noise stays soothing even with upgrades; high chaos brightens & raises it.
    // With BGM loaded the hum sits further back so it doesn't muddy the music.
    const baseNoise = (this.hasRoundMusic() ? 0.008 : 0.018) + whiteNoiseLevel * 0.008;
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
