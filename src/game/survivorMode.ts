import type { SleepAudio } from './audio';
import { BALANCE, lerpRamp, xpToNext, type EnemyKindKey, type NightEvent } from './balance';
import { DreamWorld, ITEM_LABELS, type DreamProp, type ItemKind } from './dreamWorld';
import type { Locale } from './i18n';
import {
  drawSheep,
  drawSleeper,
  drawSpinningPillow,
  drawThought,
  lerpColor,
} from './pixelSprites';
import type { RunBonuses } from './storage';
import {
  HABIT_DEFS,
  ROUND_DURATION_SEC,
  type ActiveModeController,
  type CharacterDef,
  type HabitId,
  type LevelUpChoice,
  type SleepStage,
  type ThoughtKind,
} from './types';

interface Enemy {
  id: number;
  kind: ThoughtKind;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  dmg: number;
  xpValue: number;
  hitFlash: number;
  chilled: number;
  phase: number;
  sheepHitCd: number;
  teaHitCd: number;
  flies: boolean;
  boss: boolean;
}

interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
  pulled?: boolean;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Banner {
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

const ONBOARD_REM_TIP = {
  'zh-TW': '保持平靜＋持續驅散念頭 → 進入 REM 熟睡',
  en: 'Stay calm + keep clearing thoughts → REM sleep',
};
const LAMP_TEXT = { 'zh-TW': '關燈・靜下來', en: 'Lights out · Calm' };
const BED_TEXT = { 'zh-TW': '躺一下・回復平靜', en: 'Lie down · Calm up' };

interface LaserBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  life: number;
  maxLife: number;
}

interface PulseRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface PillowProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  life: number;
  maxLife: number;
  dmg: number;
  hitIds: Set<number>;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface DimmerSweep {
  y: number;
  speed: number;
  height: number;
  dmg: number;
}

export class SurvivorMode implements ActiveModeController {
  private readonly char: CharacterDef;
  private readonly getBonuses: () => RunBonuses;
  private readonly audio: SleepAudio;
  private readonly getLocale: () => Locale;

  private world = new DreamWorld();
  private nearProps: DreamProp[] = [];
  private floatTexts: FloatText[] = [];
  private banners: Banner[] = [];
  private eventIndex = 0;
  private lastClearAt = -99;
  private maskTimer = 0;
  private onBed = false;
  private bedTipShown = false;
  private remTipShown = false;
  private moveAngle = 0;
  private moving = false;
  private faceRight = false;

  private dx = 0;
  private dy = 0;
  private nextId = 1;

  private px = 0;
  private py = 0;
  private hp = 100;
  private maxHp = 100;
  private speed = 132;
  private invuln = 0;
  private hurtFlash = 0;
  private shakeMag = 0;

  private elapsed = 0;
  private remSeconds = 0;
  private level = 1;
  private xp = 0;
  private xpToNext = 8;
  private thoughtsCleared = 0;
  private spawnTimer = 0;
  private ambientTime = 0;

  private chaos = 0.08;
  private sleepStage: SleepStage = 'light';
  private pendingLevelUps = 0;
  private pendingWake = false;
  private pendingWin = false;

  private habits = new Map<HabitId, number>();
  private sheepAngle = 0;
  private teaTimer = 0;
  private noiseTimer = 0;
  private laserTimer = 0;
  private pillowTimer = 0;
  private blueLightTimer = 0;
  private regenAccum = 0;

  private enemies: Enemy[] = [];
  private orbs: Orb[] = [];
  private lasers: LaserBeam[] = [];
  private rings: PulseRing[] = [];
  private pillows: PillowProjectile[] = [];
  private sweeps: DimmerSweep[] = [];
  private particles: Particle[] = [];

  constructor(
    char: CharacterDef,
    getBonuses: () => RunBonuses,
    audio: SleepAudio,
    getLocale: () => Locale = () => 'zh-TW',
  ) {
    this.char = char;
    this.getBonuses = getBonuses;
    this.audio = audio;
    this.getLocale = getLocale;
    this.startNewRun();
  }

  private txt(text: { 'zh-TW': string; en: string }): string {
    return text[this.getLocale()];
  }

  private addFloatText(x: number, y: number, text: string, color = '#ffe8a3'): void {
    this.floatTexts.push({ x, y, text, color, life: 1.6, maxLife: 1.6 });
  }

  private addBanner(text: string, color = '#ffd166', life = 2.8): void {
    this.banners.push({ text, color, life, maxLife: life });
  }

  startNewRun(): void {
    const bonuses = this.getBonuses();
    this.px = 0;
    this.py = 0;
    this.maxHp = this.char.baseHp + bonuses.bonusMaxHp;
    this.hp = this.maxHp;
    this.speed = this.char.baseSpeed * bonuses.moveSpeedMult;
    this.invuln = 0.5;
    this.hurtFlash = 0;
    this.shakeMag = 0;

    this.elapsed = 0;
    this.remSeconds = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = xpToNext(1);
    this.thoughtsCleared = 0;
    this.spawnTimer = 0.8;
    this.world.reset(Math.floor(Math.random() * 1e6));
    this.nearProps = [];
    this.floatTexts = [];
    this.banners = [];
    this.eventIndex = 0;
    this.lastClearAt = -99;
    this.maskTimer = 0;
    this.onBed = false;
    this.bedTipShown = false;
    this.remTipShown = false;
    this.moving = false;
    this.chaos = 0.06;
    this.sleepStage = 'light';
    this.pendingLevelUps = 0;
    this.pendingWake = false;
    this.pendingWin = false;

    this.habits.clear();
    this.habits.set(this.char.starterHabit, 1);

    this.sheepAngle = 0;
    this.teaTimer = 0.2;
    this.noiseTimer = 0.6;
    this.laserTimer = 0.9;
    this.pillowTimer = 0.7;
    this.blueLightTimer = 1.6;
    this.regenAccum = 0;

    this.enemies = [];
    this.orbs = [];
    this.lasers = [];
    this.rings = [];
    this.pillows = [];
    this.sweeps = [];
    this.particles = [];
    this.nextId = 1;

    // Seed a few gentle thoughts + sleep orbs so action starts inside 2 seconds!
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      this.enemies.push(this.createEnemy('mosquito', Math.cos(a) * 140, Math.sin(a) * 155));
    }
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      this.orbs.push({
        x: Math.cos(a) * 76,
        y: Math.sin(a) * 76,
        vx: 0,
        vy: 0,
        value: 2,
        life: 30,
      });
    }
  }

  setInput(dx: number, dy: number): void {
    this.dx = dx;
    this.dy = dy;
    this.moving = Math.hypot(dx, dy) > 0.3;
    if (this.moving) this.moveAngle = Math.atan2(dy, dx);
    if (Math.abs(dx) > 0.15) this.faceRight = dx > 0;
  }

  getWhiteNoiseLevel(): number {
    return this.habits.get('whitenoise') || 0;
  }

  applyHabit(id: HabitId): void {
    const cur = this.habits.get(id) || 0;
    const def = HABIT_DEFS.find((h) => h.id === id);
    if (!def) return;
    this.habits.set(id, Math.min(def.maxLevel, cur + 1));
    this.audio.playLevelUp();
    // Instant celebratory soft pulse
    this.rings.push({
      x: this.px,
      y: this.py,
      r: 12,
      maxR: 92,
      life: 0.35,
      maxLife: 0.35,
      color: '#dce5ff',
    });
  }

  reviveAfterSnooze(): void {
    this.hp = Math.round(this.maxHp * 0.6);
    this.invuln = 2.6;
    this.pendingWake = false;
    this.shakeMag = 6;
    // Clear close thoughts with a giant Snooze shockwave!
    this.rings.push({
      x: this.px,
      y: this.py,
      r: 16,
      maxR: 210,
      life: 0.5,
      maxLife: 0.5,
      color: '#ffd166',
    });
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      if (d < 175 && !e.boss) {
        this.spawnBurst(e.x, e.y, 6, '#ffeaa7', 95);
        this.enemies.splice(i, 1);
      }
    }
  }

  triggerWon(): boolean {
    if (this.pendingWin) {
      this.pendingWin = false;
      return true;
    }
    return false;
  }

  triggerWakeUp(): boolean {
    if (this.pendingWake) {
      this.pendingWake = false;
      return true;
    }
    return false;
  }

  getLevelUpChoices(): LevelUpChoice[] {
    if (this.pendingLevelUps <= 0) return [];
    this.pendingLevelUps -= 1;

    const available = HABIT_DEFS.filter(
      (def) => (this.habits.get(def.id) || 0) < def.maxLevel,
    );
    const pool = [...available];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, 3).map((habit) => ({
      habit,
      nextLevel: (this.habits.get(habit.id) || 0) + 1,
    }));
  }

  getHudState() {
    const activeHabits = HABIT_DEFS.filter((d) => (this.habits.get(d.id) || 0) > 0).map(
      (d) => ({ id: d.id, icon: d.icon, level: this.habits.get(d.id) || 0 }),
    );
    return {
      hp: Math.max(0, Math.round(this.hp)),
      maxHp: this.maxHp,
      chaos: this.chaos,
      elapsedSec: Math.min(ROUND_DURATION_SEC, this.elapsed),
      sleepStage: this.sleepStage,
      remSeconds: this.remSeconds,
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      thoughtsCleared: this.thoughtsCleared,
      activeHabits,
    };
  }

  step(dt: number): void {
    this.ambientTime += dt;
    this.elapsed += dt;

    if (this.elapsed >= ROUND_DURATION_SEC) {
      this.elapsed = ROUND_DURATION_SEC;
      this.pendingWin = true;
      return;
    }

    const bonuses = this.getBonuses();

    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.shakeMag = this.shakeMag > 0.2 ? this.shakeMag * 0.85 : 0;

    this.maskTimer = Math.max(0, this.maskTimer - dt);

    // Dream world around the sleeper
    this.world.ensureAround(this.px, this.py);
    this.world.update(dt);
    this.nearProps = this.world.propsNear(this.px, this.py, 380);

    // Movement (blocked by floating furniture)
    this.px += this.dx * this.speed * dt;
    this.py += this.dy * this.speed * dt;

    // Slight pull from nearby "Doom Scrolling" phones!
    let scrollNear = 0;
    for (let i = 0; i < this.enemies.length; i += 1) {
      const e = this.enemies[i];
      if (e.kind !== 'scroll') continue;
      const dist = Math.hypot(e.x - this.px, e.y - this.py);
      if (dist < 130 && dist > 18) {
        scrollNear += 1;
        this.px += ((e.x - this.px) / dist) * 28 * dt;
        this.py += ((e.y - this.py) / dist) * 28 * dt;
      }
    }
    const pos = this.world.resolveCircle(this.px, this.py, BALANCE.player.hitRadius, this.nearProps);
    this.px = pos.x;
    this.py = pos.y;

    this.updateDreamInteractions(dt);
    this.updateNightEvents();

    // Update sleep stage & inverted chaos factor
    const hpRatio = Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
    const blueLightLvl = this.habits.get('bluelight') || 0;
    const rawChaos = (1 - hpRatio) * 1.15 + scrollNear * 0.08 - blueLightLvl * 0.08;
    const targetChaos = Math.max(0.03, Math.min(1, rawChaos));
    this.chaos += (targetChaos - this.chaos) * Math.min(1, dt * 4);

    // REM needs BOTH: high Calm and a thought cleared recently. Fleeing earns none.
    const clearingRecently = this.elapsed - this.lastClearAt <= BALANCE.rem.clearWindowSec;
    if (
      hpRatio >= BALANCE.rem.minCalmRatio &&
      clearingRecently &&
      this.elapsed >= BALANCE.rem.startAfterSec
    ) {
      this.sleepStage = 'rem';
      this.remSeconds += dt;
    } else if (hpRatio >= 0.56) {
      this.sleepStage = 'deep';
    } else if (hpRatio >= 0.32) {
      this.sleepStage = 'light';
    } else {
      this.sleepStage = 'awake';
    }

    // Spawn waves escalating over 90 seconds
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnWave();
    }

    // Auto-cast Sleep Habits
    this.updateHabits(dt, bonuses.cooldownMult);

    // Projectiles, rings, lasers, sweeps
    this.updatePillows(dt);
    this.updateRings(dt);
    this.updateLasers(dt);
    this.updateSweeps(dt);

    // Enemies & contact damage
    this.updateEnemies(dt, bonuses.damageTakenMult);

    // Sleepiness XP orbs
    this.updateOrbs(dt, bonuses.xpGainMult);

    // Particles
    this.updateParticles(dt);
    for (let i = this.floatTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatTexts[i];
      ft.life -= dt;
      ft.y -= dt * 18;
      if (ft.life <= 0) this.floatTexts.splice(i, 1);
    }
    for (let i = this.banners.length - 1; i >= 0; i -= 1) {
      this.banners[i].life -= dt;
      if (this.banners[i].life <= 0) this.banners.splice(i, 1);
    }

    // Audio ambient responds live to chaos & white noise level
    this.audio.updateAmbient(true, this.chaos, this.getWhiteNoiseLevel());
  }

  private spawnWave(): void {
    const p = this.elapsed / ROUND_DURATION_SEC; // 0 -> 1
    this.spawnTimer = lerpRamp(BALANCE.ramp.spawnInterval, p);

    const count = Math.round(lerpRamp(BALANCE.ramp.spawnCount, p));
    const mix = BALANCE.spawn.mix.find((m) => p < m.until) ?? BALANCE.spawn.mix[BALANCE.spawn.mix.length - 1];
    for (let i = 0; i < count; i += 1) {
      if (this.enemies.length >= BALANCE.spawn.maxEnemies) break;
      // Bias spawns toward where the sleeper is heading, so running away is not free.
      const angle =
        this.moving && Math.random() < BALANCE.spawn.aheadBias
          ? this.moveAngle + (Math.random() - 0.5) * 1.3
          : Math.random() * Math.PI * 2;
      const dist = BALANCE.spawn.distMin + Math.random() * (BALANCE.spawn.distMax - BALANCE.spawn.distMin);
      this.spawnEnemyAt(this.pickKind(mix.weights), this.px + Math.cos(angle) * dist, this.py + Math.sin(angle) * dist);
    }
  }

  private pickKind(weights: Record<EnemyKindKey, number>): ThoughtKind {
    const total = weights.mosquito + weights.meeting + weights.cringe + weights.scroll;
    let r = Math.random() * total;
    for (const k of ['mosquito', 'meeting', 'cringe', 'scroll'] as const) {
      r -= weights[k];
      if (r <= 0) return k;
    }
    return 'mosquito';
  }

  private spawnEnemyAt(kind: ThoughtKind, x: number, y: number, boss = false): Enemy {
    const e = this.createEnemy(kind, x, y, boss);
    if (!e.flies) {
      const props = this.world.propsNear(x, y, 80);
      const pos = this.world.resolveCircle(x, y, e.r, props);
      e.x = pos.x;
      e.y = pos.y;
    }
    this.enemies.push(e);
    return e;
  }

  private createEnemy(kind: ThoughtKind, x: number, y: number, boss = false): Enemy {
    const p = this.elapsed / ROUND_DURATION_SEC;
    const base = BALANCE.kinds[kind];
    const hpMult = lerpRamp(BALANCE.ramp.enemyHpMult, p);
    const speedMult = lerpRamp(BALANCE.ramp.enemySpeedMult, p);
    const dmgMult = lerpRamp(BALANCE.ramp.enemyDmgMult, p);
    const b = BALANCE.boss;
    const hp = boss ? b.hp * hpMult : base.hp * hpMult;
    return {
      id: this.nextId++,
      kind,
      x,
      y,
      r: boss ? b.r : base.r,
      hp,
      maxHp: hp,
      speed: boss ? b.speed : base.speed * speedMult,
      dmg: (boss ? b.dmg : base.dmg) * dmgMult,
      xpValue: boss ? b.xp : base.xp,
      hitFlash: 0,
      chilled: 0,
      phase: Math.random() * Math.PI * 2,
      sheepHitCd: 0,
      teaHitCd: 0,
      flies: !boss && base.flies,
      boss,
    };
  }

  /** Scripted night beats: closing rings of thoughts (+ the 3 AM meeting boss). */
  private updateNightEvents(): void {
    const ev: NightEvent | undefined = BALANCE.events[this.eventIndex];
    if (!this.remTipShown && this.elapsed >= 9) {
      this.remTipShown = true;
      this.addBanner(this.txt(ONBOARD_REM_TIP), '#cfe0ff', 3.4);
    }
    if (!ev || this.elapsed < ev.at) return;
    this.eventIndex += 1;
    this.addBanner(this.txt(ev.banner), '#ffd166', 2.8);
    this.audio.playAlarm();
    this.shakeMag = Math.max(this.shakeMag, 7);
    for (let i = 0; i < ev.ringCount; i += 1) {
      const a = (i / ev.ringCount) * Math.PI * 2;
      const kind = ev.ringKinds[i % ev.ringKinds.length];
      this.spawnEnemyAt(kind, this.px + Math.cos(a) * ev.ringRadius, this.py + Math.sin(a) * ev.ringRadius);
    }
    if (ev.boss) {
      const a = Math.random() * Math.PI * 2;
      this.spawnEnemyAt('meeting', this.px + Math.cos(a) * 250, this.py + Math.sin(a) * 250, true);
    }
  }

  /** Lamps, floating beds and dropped items. */
  private updateDreamInteractions(dt: number): void {
    const cfg = BALANCE.dream;
    let onBed = false;
    for (const prop of this.nearProps) {
      if (prop.kind === 'lamp' && prop.cooldown <= 0) {
        if (Math.hypot(prop.x - this.px, prop.y - this.py) < cfg.lamp.triggerRadius + BALANCE.player.hitRadius) {
          prop.cooldown = cfg.lamp.cooldownSec;
          this.lampBlast(prop.x, prop.y);
        }
      } else if (prop.kind === 'bed') {
        if (Math.abs(prop.x - this.px) < prop.w / 2 && Math.abs(prop.y - this.py) < prop.h / 2) onBed = true;
      }
    }
    if (onBed) {
      this.hp = Math.min(this.maxHp, this.hp + cfg.bed.regenPerSec * dt);
      if (!this.bedTipShown) {
        this.bedTipShown = true;
        this.addFloatText(this.px, this.py - 26, this.txt(BED_TEXT), '#cfe0ff');
      }
    }
    this.onBed = onBed;

    const items = this.world.items;
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const it = items[i];
      if (Math.hypot(it.x - this.px, it.y - this.py) < 22) {
        items.splice(i, 1);
        this.applyItem(it.kind);
      }
    }
  }

  private lampBlast(x: number, y: number): void {
    const cfg = BALANCE.dream.lamp;
    this.rings.push({ x, y, r: 10, maxR: cfg.blastRadius, life: 0.55, maxLife: 0.55, color: '#ffd68c' });
    this.audio.playPulse();
    this.addFloatText(x, y - 30, this.txt(LAMP_TEXT), '#ffd68c');
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      if (Math.hypot(e.x - x, e.y - y) < cfg.blastRadius + e.r) {
        e.chilled = 2.5;
        this.damageEnemy(i, cfg.dmg, x, y, cfg.knockback);
      }
    }
  }

  private applyItem(kind: ItemKind): void {
    const cfg = BALANCE.dream;
    this.audio.playLevelUp();
    this.addFloatText(this.px, this.py - 26, this.txt(ITEM_LABELS[kind]));
    if (kind === 'milk') {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * cfg.milkHealRatio);
    } else if (kind === 'mask') {
      this.invuln = Math.max(this.invuln, cfg.maskInvulnSec);
      this.maskTimer = cfg.maskInvulnSec;
    } else {
      for (const o of this.orbs) o.pulled = true;
    }
  }

  private updateHabits(dt: number, cdMult: number): void {
    // 1. 數羊 (Orbiting pixel sheep)
    const sheepLvl = this.habits.get('sheep') || 0;
    if (sheepLvl > 0) {
      const count = sheepLvl + 1;
      const orbitR = 50 + sheepLvl * 5;
      this.sheepAngle += dt * (2.6 + sheepLvl * 0.35);
      const dmg = 2.6 + sheepLvl * 1.1;
      for (let s = 0; s < count; s += 1) {
        const a = this.sheepAngle + (s / count) * Math.PI * 2;
        const sx = this.px + Math.cos(a) * orbitR;
        const sy = this.py + Math.sin(a) * orbitR;
        for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
          const e = this.enemies[i];
          if (e.sheepHitCd > 0) continue;
          if (Math.hypot(e.x - sx, e.y - sy) < e.r + 13) {
            e.sheepHitCd = 0.38;
            this.damageEnemy(i, dmg, sx, sy, 90);
          }
        }
      }
    }

    // 2. 洋甘菊茶 (Warm steam aura + Calm regen)
    const teaLvl = this.habits.get('tea') || 0;
    if (teaLvl > 0) {
      const radius = 58 + teaLvl * 14;
      this.teaTimer -= dt;
      if (this.teaTimer <= 0) {
        this.teaTimer = 0.42 * cdMult;
        const dmg = 1.6 + teaLvl * 0.9;
        for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
          const e = this.enemies[i];
          if (Math.hypot(e.x - this.px, e.y - this.py) < radius + e.r) {
            this.damageEnemy(i, dmg, this.px, this.py, 22);
          }
        }
      }
      // Subtle soothing heal every second
      this.regenAccum += dt * (0.65 + teaLvl * 0.45);
      if (this.regenAccum >= 1) {
        const heal = Math.floor(this.regenAccum);
        this.regenAccum -= heal;
        this.hp = Math.min(this.maxHp, this.hp + heal);
      }
    }

    // 3. 白噪音 (Expanding knockback/slow pulse wave)
    const noiseLvl = this.habits.get('whitenoise') || 0;
    if (noiseLvl > 0) {
      this.noiseTimer -= dt;
      if (this.noiseTimer <= 0) {
        this.noiseTimer = Math.max(1.25, 2.75 - noiseLvl * 0.3) * cdMult;
        const maxR = 115 + noiseLvl * 20;
        const dmg = 1.8 + noiseLvl * 0.9;
        this.rings.push({
          x: this.px,
          y: this.py,
          r: 14,
          maxR,
          life: 0.42,
          maxLife: 0.42,
          color: '#b8c4e8',
        });
        this.audio.playPulse();
        for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
          const e = this.enemies[i];
          if (Math.hypot(e.x - this.px, e.y - this.py) < maxR) {
            e.chilled = 2.0;
            this.damageEnemy(i, dmg, this.px, this.py, 155 + noiseLvl * 20);
          }
        }
      }
    }

    // 4. 褪黑激素 (Piercing sleep laser!)
    const melLvl = this.habits.get('melatonin') || 0;
    if (melLvl > 0) {
      this.laserTimer -= dt;
      if (this.laserTimer <= 0) {
        this.laserTimer = Math.max(0.95, 2.1 - melLvl * 0.22) * cdMult;
        const beams = melLvl >= 4 ? 3 : melLvl >= 2 ? 2 : 1;
        this.fireMelatoninLasers(beams, melLvl);
      }
    }

    // 5. 冰涼枕頭面 (Spinning boomerang pillow!)
    const pilLvl = this.habits.get('pillow') || 0;
    if (pilLvl > 0) {
      this.pillowTimer -= dt;
      if (this.pillowTimer <= 0) {
        this.pillowTimer = Math.max(1.15, 2.25 - pilLvl * 0.2) * cdMult;
        const count = pilLvl >= 3 ? 2 + (pilLvl === 5 ? 1 : 0) : 1;
        for (let k = 0; k < count; k += 1) {
          const target = this.findNearestEnemy(k);
          const angle = target
            ? Math.atan2(target.y - this.py, target.x - this.px)
            : this.ambientTime * 2 + k * 2.1;
          const speed = 260 + pilLvl * 22;
          this.pillows.push({
            x: this.px,
            y: this.py,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            angle: 0,
            life: 1.15,
            maxLife: 1.15,
            dmg: 3.4 + pilLvl * 1.4,
            hitIds: new Set<number>(),
          });
        }
        this.audio.playPillow();
      }
    }

    // 6. 濾藍光 (Amber dimmer sweep across screen + melts doom-scrolling!)
    const blLvl = this.habits.get('bluelight') || 0;
    if (blLvl > 0) {
      this.blueLightTimer -= dt;
      if (this.blueLightTimer <= 0) {
        this.blueLightTimer = Math.max(2.1, 3.8 - blLvl * 0.35) * cdMult;
        this.sweeps.push({
          y: this.py - 340,
          speed: 380 + blLvl * 28,
          height: 36 + blLvl * 6,
          dmg: 2.5 + blLvl * 1.2,
        });
      }
    }
  }

  private fireMelatoninLasers(beams: number, melLvl: number): void {
    const length = 265 + melLvl * 24;
    const width = 9 + melLvl * 3;
    const dmg = 4.2 + melLvl * 2.0;

    let baseAngle = -Math.PI * 0.5;
    const target = this.findNearestEnemy(0);
    if (target) {
      baseAngle = Math.atan2(target.y - this.py, target.x - this.px);
    }

    this.audio.playLaser();
    for (let b = 0; b < beams; b += 1) {
      const offset = beams === 1 ? 0 : (b - (beams - 1) / 2) * 0.42;
      const a = baseAngle + offset;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const x2 = this.px + dx * length;
      const y2 = this.py + dy * length;
      this.lasers.push({
        x1: this.px,
        y1: this.py,
        x2,
        y2,
        width,
        life: 0.24,
        maxLife: 0.24,
      });

      // Line-to-circle hit check
      for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
        const e = this.enemies[i];
        const rx = e.x - this.px;
        const ry = e.y - this.py;
        const proj = rx * dx + ry * dy;
        if (proj < 0 || proj > length) continue;
        const perp = Math.abs(rx * -dy + ry * dx);
        if (perp <= width * 0.65 + e.r) {
          this.damageEnemy(i, dmg, this.px, this.py, 55);
        }
      }
    }
  }

  private findNearestEnemy(skipCount: number): Enemy | null {
    if (this.enemies.length === 0) return null;
    const sorted = [...this.enemies].sort(
      (a, b) =>
        Math.hypot(a.x - this.px, a.y - this.py) -
        Math.hypot(b.x - this.px, b.y - this.py),
    );
    return sorted[Math.min(skipCount, sorted.length - 1)] || null;
  }

  private updatePillows(dt: number): void {
    for (let i = this.pillows.length - 1; i >= 0; i -= 1) {
      const pil = this.pillows[i];
      pil.life -= dt;
      pil.angle += dt * 16;

      // After halfway, boomerang smoothly back to sleeper!
      if (pil.life < pil.maxLife * 0.56) {
        const dx = this.px - pil.x;
        const dy = this.py - pil.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        pil.vx += (dx / dist) * 760 * dt;
        pil.vy += (dy / dist) * 760 * dt;
        if (dist < 18) {
          this.pillows.splice(i, 1);
          continue;
        }
      } else {
        pil.vx *= 0.98;
        pil.vy *= 0.98;
      }

      pil.x += pil.vx * dt;
      pil.y += pil.vy * dt;

      for (let j = this.enemies.length - 1; j >= 0; j -= 1) {
        const e = this.enemies[j];
        if (pil.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - pil.x, e.y - pil.y) < e.r + 14) {
          pil.hitIds.add(e.id);
          e.chilled = 2.4;
          this.damageEnemy(j, pil.dmg, pil.x, pil.y, 120);
        }
      }

      if (pil.life <= 0) {
        this.pillows.splice(i, 1);
      }
    }
  }

  private updateRings(dt: number): void {
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - r.life / r.maxLife;
      r.r = r.maxR * t;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
  }

  private updateLasers(dt: number): void {
    for (let i = this.lasers.length - 1; i >= 0; i -= 1) {
      this.lasers[i].life -= dt;
      if (this.lasers[i].life <= 0) this.lasers.splice(i, 1);
    }
  }

  private updateSweeps(dt: number): void {
    for (let i = this.sweeps.length - 1; i >= 0; i -= 1) {
      const s = this.sweeps[i];
      s.y += s.speed * dt;
      for (let j = this.enemies.length - 1; j >= 0; j -= 1) {
        const e = this.enemies[j];
        if (Math.abs(e.y - s.y) < s.height * 0.55 + e.r) {
          const bonus = e.kind === 'scroll' ? 2.4 : 1;
          if (e.teaHitCd <= 0) {
            e.teaHitCd = 0.25;
            this.damageEnemy(j, s.dmg * bonus, e.x, s.y - 20, 40);
          }
        }
      }
      if (s.y > this.py + 380) this.sweeps.splice(i, 1);
    }
  }

  private updateEnemies(dt: number, damageTakenMult: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.chilled = Math.max(0, e.chilled - dt);
      e.sheepHitCd = Math.max(0, e.sheepHitCd - dt);
      e.teaHitCd = Math.max(0, e.teaHitCd - dt);
      e.phase += dt * 7;

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const chillFactor = e.chilled > 0 ? 0.48 : 1;
      let speed = e.speed * chillFactor;
      let mx = (dx / dist) * speed;
      let my = (dy / dist) * speed;

      if (e.kind === 'mosquito') {
        // Annoying buzzing perpendicular wobble
        const wob = Math.sin(e.phase * 1.4) * 58 * chillFactor;
        mx += (-dy / dist) * wob;
        my += (dx / dist) * wob;
      } else if (e.kind === 'cringe') {
        // Lunges in periodic awkward bursts!
        const burst = Math.sin(e.phase * 0.5) > 0.55 ? 1.65 : 0.65;
        mx *= burst;
        my *= burst;
      }

      e.x += mx * dt;
      e.y += my * dt;
      if (!e.flies && dist < 420) {
        const pos = this.world.resolveCircle(e.x, e.y, e.r, this.nearProps);
        if (pos.x !== e.x || pos.y !== e.y) {
          // Slide around furniture instead of sticking to it
          const side = (e.id % 2 === 0 ? 1 : -1) * speed * 0.6 * dt;
          e.x = pos.x + (-dy / dist) * side;
          e.y = pos.y + (dx / dist) * side;
        }
      }

      // Soft separation between neighbors
      for (let j = i - 1; j >= Math.max(0, i - 6); j -= 1) {
        const o = this.enemies[j];
        const sdx = e.x - o.x;
        const sdy = e.y - o.y;
        const sd = Math.hypot(sdx, sdy);
        const minSep = e.r + o.r - 2;
        if (sd > 0.1 && sd < minSep) {
          const push = (minSep - sd) * 0.35;
          e.x += (sdx / sd) * push;
          e.y += (sdy / sd) * push;
          o.x -= (sdx / sd) * push;
          o.y -= (sdy / sd) * push;
        }
      }

      // Player collision
      if (dist < e.r + BALANCE.player.hitRadius && this.invuln <= 0) {
        const dmg = e.dmg * damageTakenMult;
        this.hp -= dmg;
        this.invuln = BALANCE.player.invulnSec;
        this.hurtFlash = 0.18;
        this.shakeMag = Math.max(this.shakeMag, 5 + this.chaos * 6);
        this.audio.playHit(this.chaos);
        this.spawnBurst(this.px, this.py, 10, '#ff4d6d', 120);
        // Push enemy back slightly on hit
        e.x -= (dx / dist) * 28;
        e.y -= (dy / dist) * 28;

        if (this.hp <= 0) {
          this.hp = 0;
          this.pendingWake = true;
          return;
        }
      }
    }
  }

  private damageEnemy(
    index: number,
    dmg: number,
    srcX: number,
    srcY: number,
    knockback: number,
  ): void {
    const e = this.enemies[index];
    if (!e) return;
    e.hp -= dmg;
    e.hitFlash = 0.08;
    const dx = e.x - srcX;
    const dy = e.y - srcY;
    const dist = Math.max(1, Math.hypot(dx, dy));
    e.x += (dx / dist) * knockback * 0.14;
    e.y += (dy / dist) * knockback * 0.14;

    if (e.hp <= 0) {
      this.thoughtsCleared += 1;
      this.lastClearAt = this.elapsed;
      if (e.boss) {
        this.world.dropItem('milk', e.x - 14, e.y);
        this.world.dropItem('duvet', e.x + 14, e.y);
        this.shakeMag = Math.max(this.shakeMag, 8);
      } else if (Math.random() < BALANCE.dream.itemDropChance) {
        const r = Math.random();
        this.world.dropItem(r < 0.45 ? 'milk' : r < 0.75 ? 'mask' : 'duvet', e.x, e.y);
      }
      const color = e.kind === 'scroll' ? '#00bbf9' : this.chaos > 0.45 ? '#ff5c8a' : '#cfd6ec';
      this.spawnBurst(e.x, e.y, 7, color, 88);
      this.orbs.push({
        x: e.x,
        y: e.y,
        vx: (Math.random() - 0.5) * 28,
        vy: (Math.random() - 0.5) * 28,
        value: e.xpValue,
        life: 25,
      });
      this.enemies.splice(index, 1);
    }
  }

  private updateOrbs(dt: number, xpMult: number): void {
    const magnet = BALANCE.xp.magnetRadius + (this.habits.get('tea') || 0) * 8;
    for (let i = this.orbs.length - 1; i >= 0; i -= 1) {
      const o = this.orbs[i];
      o.life -= dt;
      if (o.life <= 0) {
        this.orbs.splice(i, 1);
        continue;
      }
      const dx = this.px - o.x;
      const dy = this.py - o.y;
      const dist = Math.hypot(dx, dy);
      if (o.pulled && dist > 1) {
        o.life = Math.max(o.life, 2);
        o.vx = (dx / dist) * 520;
        o.vy = (dy / dist) * 520;
      } else if (dist < magnet && dist > 1) {
        o.vx += (dx / dist) * 560 * dt;
        o.vy += (dy / dist) * 560 * dt;
      } else {
        o.vx *= 0.9;
        o.vy *= 0.9;
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;

      if (dist < 18) {
        this.xp += o.value * xpMult;
        this.audio.playXp(this.chaos);
        this.orbs.splice(i, 1);
        while (this.xp >= this.xpToNext) {
          this.xp -= this.xpToNext;
          this.level += 1;
          this.xpToNext = xpToNext(this.level);
          // Only queue level-up if there is still an unmaxed habit
          if (HABIT_DEFS.some((d) => (this.habits.get(d.id) || 0) < d.maxLevel)) {
            this.pendingLevelUps += 1;
          }
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
    }
  }

  private spawnBurst(x: number, y: number, count: number, color: string, spd: number): void {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = spd * (0.4 + Math.random() * 0.7);
      const maxLife = 0.22 + Math.random() * 0.22;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 3,
        color,
        life: maxLife,
        maxLife,
      });
    }
  }

  render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    // Uniform scale (no stretching): fill the screen and crop the sides on tall phones.
    const viewScale = Math.max(width / 360, height / 640);
    const VW = width / viewScale;
    const VH = height / viewScale;
    const c = this.chaos;
    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(viewScale, viewScale);

    // Inverted calm mono-tone -> loud colorful chaos backdrop!
    const bgTop = lerpColor('#141620', '#2a1038', c);
    const bgBottom = lerpColor('#1c1f2e', '#1a2744', c);
    const grad = ctx.createLinearGradient(0, 0, 0, VH);
    grad.addColorStop(0, bgTop);
    grad.addColorStop(1, bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VW, VH);

    // Subtle drifting blanket/cloud grid to evoke sinking into sleep
    const ox = -this.px + VW * 0.5 + shakeX;
    const oy = -this.py + VH * 0.52 + shakeY;

    // Gentle downward scroll drift representing drifting deeper
    const sleepDrift = this.ambientTime * 18;
    const gridSize = 48;
    const gxStart = Math.floor((this.px - VW) / gridSize) * gridSize;
    const gyStart = Math.floor((this.py - VH - sleepDrift) / gridSize) * gridSize;

    ctx.strokeStyle = c > 0.45 ? `rgba(255, 92, 138, ${0.06 + c * 0.08})` : 'rgba(200, 210, 235, 0.045)';
    ctx.lineWidth = 1;
    for (let x = gxStart; x < this.px + VW; x += gridSize) {
      const sx = Math.round(x + ox);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, VH);
      ctx.stroke();
    }
    for (let y = gyStart; y < this.py + VH; y += gridSize) {
      const sy = Math.round(y + sleepDrift + oy);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(VW, sy);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(ox, oy);

    // Faint drifting Zzz stars in background
    for (let i = 0; i < 14; i += 1) {
      const sx = this.px + Math.sin(i * 4.7 + 0.5) * 165;
      const sy =
        this.py +
        ((((i * 89 - sleepDrift * 1.4) % 660) + 660) % 660) -
        330;
      ctx.fillStyle = c > 0.5 ? `rgba(255, 209, 102, ${0.14 + c * 0.16})` : 'rgba(205, 214, 238, 0.14)';
      ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
    }

    // Floating dream furniture (behind everything else)
    const visibleProps = this.nearProps.filter(
      (p) => Math.abs(p.x - this.px) < VW * 0.6 + p.w && Math.abs(p.y - this.py) < VH * 0.6 + p.h,
    );
    this.world.renderProps(ctx, visibleProps, c, this.ambientTime);
    this.world.renderItems(ctx, c);

    // Chamomile tea aura ring
    const teaLvl = this.habits.get('tea') || 0;
    if (teaLvl > 0) {
      const radius = 58 + teaLvl * 14;
      const pulse = 0.14 + Math.sin(this.ambientTime * 4) * 0.04;
      ctx.fillStyle = lerpColor('#b9c9d6', '#ffd166', c * 0.65);
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(this.px, this.py, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = lerpColor('#c9d6e8', '#ffec99', c * 0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Expanding white noise / level-up rings
    for (let i = 0; i < this.rings.length; i += 1) {
      const r = this.rings[i];
      ctx.globalAlpha = (r.life / r.maxLife) * 0.72;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Sleepiness XP orbs (tiny glowing Zzz diamonds)
    for (let i = 0; i < this.orbs.length; i += 1) {
      const o = this.orbs[i];
      ctx.fillStyle = lerpColor('#cfd8f0', '#ffe66d', c * 0.5);
      ctx.fillRect(Math.round(o.x - 3), Math.round(o.y - 3), 6, 6);
    }

    // Thoughts (enemies)
    for (let i = 0; i < this.enemies.length; i += 1) {
      const e = this.enemies[i];
      if (Math.abs(e.x - this.px) > VW * 0.65 || Math.abs(e.y - this.py) > VH * 0.62) continue;
      // Doom scrolling blue light halo
      if (e.kind === 'scroll') {
        ctx.fillStyle = `rgba(0, 187, 249, ${0.14 + c * 0.14})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      if (e.boss) {
        const s = BALANCE.boss.scale;
        ctx.save();
        ctx.fillStyle = `rgba(255, 89, 94, ${0.12 + c * 0.12})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(e.x, e.y);
        ctx.scale(s, s);
        drawThought(ctx, e.kind, 0, 0, Math.max(c, 0.5), this.ambientTime, e.hitFlash, e.chilled);
        ctx.restore();
        // Boss HP bar
        const k = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = 'rgba(20, 22, 32, 0.8)';
        ctx.fillRect(Math.round(e.x - 22), Math.round(e.y - e.r - 12), 44, 4);
        ctx.fillStyle = '#ff595e';
        ctx.fillRect(Math.round(e.x - 22), Math.round(e.y - e.r - 12), Math.round(44 * k), 4);
        continue;
      }
      drawThought(ctx, e.kind, e.x, e.y, c, this.ambientTime, e.hitFlash, e.chilled);
    }

    // Melatonin lasers!
    for (let i = 0; i < this.lasers.length; i += 1) {
      const l = this.lasers[i];
      const alpha = l.life / l.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = lerpColor('#d8e2ff', '#a855f7', c * 0.6);
      ctx.lineWidth = l.width * (0.6 + alpha * 0.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, l.width * 0.35);
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Blue-light dimmer sweeps
    for (let i = 0; i < this.sweeps.length; i += 1) {
      const s = this.sweeps[i];
      const sg = ctx.createLinearGradient(0, s.y - s.height, 0, s.y + s.height);
      sg.addColorStop(0, 'rgba(255, 190, 92, 0)');
      sg.addColorStop(0.5, 'rgba(255, 190, 92, 0.38)');
      sg.addColorStop(1, 'rgba(255, 190, 92, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(this.px - 220, s.y - s.height, 440, s.height * 2);
    }

    // Spinning pillow boomerangs!
    for (let i = 0; i < this.pillows.length; i += 1) {
      const pil = this.pillows[i];
      drawSpinningPillow(ctx, pil.x, pil.y, pil.angle, c);
    }

    // Orbiting pixel sheep
    const sheepLvl = this.habits.get('sheep') || 0;
    if (sheepLvl > 0) {
      const count = sheepLvl + 1;
      const orbitR = 50 + sheepLvl * 5;
      for (let s = 0; s < count; s += 1) {
        const a = this.sheepAngle + (s / count) * Math.PI * 2;
        drawSheep(
          ctx,
          this.px + Math.cos(a) * orbitR,
          this.py + Math.sin(a) * orbitR,
          c,
        );
      }
    }

    // Sleeper hero
    if (this.invuln <= 0 || Math.floor(this.invuln * 14) % 2 === 0 || this.hurtFlash > 0) {
      drawSleeper(
        ctx,
        this.px,
        this.py,
        c,
        this.hurtFlash > 0,
        Math.sin(this.ambientTime * 5) * 1.5,
        this.moving,
        this.faceRight,
        this.ambientTime,
      );
    }

    // Eye mask shield / bed glow around the sleeper
    if (this.maskTimer > 0 || this.onBed) {
      ctx.strokeStyle = this.maskTimer > 0 ? 'rgba(255, 214, 140, 0.7)' : 'rgba(185, 205, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.px, this.py, 20 + Math.sin(this.ambientTime * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Particles
    for (let i = 0; i < this.particles.length; i += 1) {
      const pt = this.particles[i];
      ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - 1.5), Math.round(pt.y - 1.5), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating pickup / interaction texts
    ctx.font = '700 11px "Noto Sans TC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of this.floatTexts) {
      ctx.globalAlpha = Math.min(1, ft.life / ft.maxLife * 1.6);
      ctx.fillStyle = 'rgba(12, 14, 22, 0.85)';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'start';

    ctx.restore();

    // Night event / tutorial banners (screen space)
    if (this.banners.length > 0) {
      const b = this.banners[this.banners.length - 1];
      const t = b.life / b.maxLife;
      const alpha = Math.min(1, (1 - t) * 6, t * 4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(12, 14, 22, 0.78)';
      ctx.fillRect(20, 150, VW - 40, 34);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(20.5, 150.5, VW - 41, 33);
      let fontPx = 14;
      ctx.font = `800 ${fontPx}px "Noto Sans TC", system-ui, sans-serif`;
      while (fontPx > 9 && ctx.measureText(b.text).width > VW - 56) {
        fontPx -= 1;
        ctx.font = `800 ${fontPx}px "Noto Sans TC", system-ui, sans-serif`;
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, VW / 2, 172);
      ctx.textAlign = 'start';
      ctx.globalAlpha = 1;
    }

    // High-chaos visual edge stress (bright flashing alarm border when low HP!)
    if (c > 0.35) {
      const intensity = ((c - 0.35) / 0.65) * (0.14 + Math.sin(this.ambientTime * 11) * 0.05);
      ctx.strokeStyle = `rgba(255, 77, 109, ${Math.max(0, intensity)})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, VW - 10, VH - 10);

      // Tiny chaotic floating pixel "!" / "⚡" alerts
      ctx.font = '900 12px monospace';
      ctx.fillStyle = `rgba(255, 209, 102, ${Math.min(0.65, (c - 0.35) * 0.9)})`;
      for (let i = 0; i < Math.ceil(c * 4); i += 1) {
        const ax = 28 + ((i * 83 + this.ambientTime * 22) % (VW - 56));
        const ay = 100 + ((i * 137 + Math.sin(this.ambientTime * 4 + i) * 30) % (VH - 200));
        ctx.fillText(i % 2 === 0 ? '!' : '?!', ax, ay);
      }
    }

    ctx.restore();
  }
}
