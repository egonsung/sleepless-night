import type { SleepAudio } from './audio';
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

const VW = 360;
const VH = 640;
const WALL = 22;

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  breakable: boolean;
  hp: number;
}

interface ShaftEnemy {
  id: number;
  kind: ThoughtKind;
  x: number;
  y: number;
  originX: number;
  originY: number;
  range: number;
  dir: number;
  hp: number;
  hitFlash: number;
  phase: number;
}

interface ExhaleShot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  kind: 'puff' | 'pillow' | 'laser';
  angle: number;
}

interface Orb {
  x: number;
  y: number;
  value: number;
}

/**
 * Mode 2 (Test prototype): Downwell-style vertical shaft descent
 * re-themed to 失眠夜 with one-finger steering & hold-to-exhale bursts.
 */
export class DescentMode implements ActiveModeController {
  private readonly char: CharacterDef;
  private readonly getBonuses: () => RunBonuses;
  private readonly audio: SleepAudio;

  private dx = 0;
  private actionHeld = false;
  private actionPressed = false;
  private nextId = 1;

  private px = VW * 0.5;
  private py = 110;
  private vx = 0;
  private vy = 0;
  private grounded = false;
  private ammo = 8;
  private maxAmmo = 8;
  private shootCd = 0;

  private hp = 100;
  private maxHp = 100;
  private invuln = 0;
  private hurtFlash = 0;
  private cameraY = 0;
  private generatedUntil = 0;
  private shakeMag = 0;

  private elapsed = 0;
  private remSeconds = 0;
  private level = 1;
  private xp = 0;
  private xpToNext = 8;
  private thoughtsCleared = 0;
  private chaos = 0.08;
  private sleepStage: SleepStage = 'light';
  private pendingLevelUps = 0;
  private pendingWake = false;
  private pendingWin = false;
  private ambientTime = 0;
  private sheepAngle = 0;

  private habits = new Map<HabitId, number>();
  private platforms: Platform[] = [];
  private enemies: ShaftEnemy[] = [];
  private shots: ExhaleShot[] = [];
  private orbs: Orb[] = [];

  constructor(
    char: CharacterDef,
    getBonuses: () => RunBonuses,
    audio: SleepAudio,
  ) {
    this.char = char;
    this.getBonuses = getBonuses;
    this.audio = audio;
    this.startNewRun();
  }

  startNewRun(): void {
    const bonuses = this.getBonuses();
    this.px = VW * 0.5;
    this.py = 110;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.maxAmmo = 8;
    this.ammo = this.maxAmmo;
    this.shootCd = 0;

    this.maxHp = this.char.baseHp + bonuses.bonusMaxHp;
    this.hp = this.maxHp;
    this.invuln = 0.6;
    this.hurtFlash = 0;
    this.cameraY = 0;
    this.generatedUntil = 170;
    this.shakeMag = 0;

    this.elapsed = 0;
    this.remSeconds = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 8;
    this.thoughtsCleared = 0;
    this.chaos = 0.06;
    this.sleepStage = 'light';
    this.pendingLevelUps = 0;
    this.pendingWake = false;
    this.pendingWin = false;

    this.habits.clear();
    this.habits.set(this.char.starterHabit, 1);

    this.platforms = [{ x: 100, y: 155, w: 160, h: 16, breakable: false, hp: 99 }];
    this.enemies = [];
    this.shots = [];
    this.orbs = [];
    this.nextId = 1;
    this.generateUpTo(VH * 2);
  }

  setInput(dx: number, _dy: number, actionHeld: boolean, actionPressed: boolean): void {
    this.dx = dx;
    this.actionHeld = actionHeld;
    this.actionPressed = actionPressed;
  }

  applyHabit(id: HabitId): void {
    const cur = this.habits.get(id) || 0;
    const def = HABIT_DEFS.find((h) => h.id === id);
    if (!def) return;
    this.habits.set(id, Math.min(def.maxLevel, cur + 1));
    if (id === 'tea') this.hp = Math.min(this.maxHp, this.hp + 15);
    if (id === 'whitenoise') this.maxAmmo += 2;
    this.ammo = this.maxAmmo;
    this.audio.playLevelUp();
  }

  reviveAfterSnooze(): void {
    this.hp = Math.round(this.maxHp * 0.6);
    this.invuln = 2.5;
    this.ammo = this.maxAmmo;
    this.vy = -180;
    this.enemies = this.enemies.filter((e) => Math.hypot(e.x - this.px, e.y - this.py) > 150);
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
    const pool = HABIT_DEFS.filter((d) => (this.habits.get(d.id) || 0) < d.maxLevel);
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
    this.shootCd = Math.max(0, this.shootCd - dt);
    this.shakeMag = this.shakeMag > 0.2 ? this.shakeMag * 0.85 : 0;
    this.sheepAngle += dt * 3;

    // Horizontal steering
    const maxSpeed = 205 * bonuses.moveSpeedMult;
    this.vx += (this.dx * maxSpeed - this.vx) * Math.min(1, dt * 14);

    if (this.grounded) {
      this.ammo = this.maxAmmo;
      if (this.actionPressed) {
        this.vy = -335;
        this.grounded = false;
      }
    } else if (this.actionHeld && this.ammo > 0 && this.shootCd <= 0 && this.vy > -120) {
      this.fireDownward();
    }

    this.vy = Math.min(410, this.vy + 760 * dt);
    this.px = Math.max(WALL + 12, Math.min(VW - WALL - 12, this.px + this.vx * dt));

    const prevY = this.py + 14;
    this.py += this.vy * dt;
    this.grounded = false;

    if (this.vy >= 0) {
      for (const p of this.platforms) {
        if (p.hp <= 0) continue;
        if (this.px + 10 > p.x && this.px - 10 < p.x + p.w) {
          if (prevY <= p.y + 10 && this.py + 14 >= p.y) {
            this.py = p.y - 14;
            this.vy = 0;
            this.grounded = true;
            break;
          }
        }
      }
    }

    // Camera gently descends; hitting top slowly pushes wakefulness!
    const targetCam = Math.max(this.cameraY + 26 * dt, this.py - VH * 0.34);
    this.cameraY += (targetCam - this.cameraY) * Math.min(1, dt * 9);
    if (this.py < this.cameraY + 24) {
      this.py = this.cameraY + 24;
      this.vy = Math.max(this.vy, 60);
    }

    // Update sleep stage & chaos
    const hpRatio = Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
    const blLvl = this.habits.get('bluelight') || 0;
    const targetChaos = Math.max(0.03, Math.min(1, (1 - hpRatio) * 1.15 - blLvl * 0.08));
    this.chaos += (targetChaos - this.chaos) * Math.min(1, dt * 4);
    if (hpRatio >= 0.74 && this.elapsed >= 16) {
      this.sleepStage = 'rem';
      this.remSeconds += dt;
    } else if (hpRatio >= 0.56) this.sleepStage = 'deep';
    else if (hpRatio >= 0.32) this.sleepStage = 'light';
    else this.sleepStage = 'awake';

    // Update shots
    for (let i = this.shots.length - 1; i >= 0; i -= 1) {
      const s = this.shots[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      s.angle += dt * 16;
      let remove = s.life <= 0 || s.x < WALL || s.x > VW - WALL;

      if (!remove) {
        for (const p of this.platforms) {
          if (p.hp <= 0) continue;
          if (s.x > p.x && s.x < p.x + p.w && s.y > p.y && s.y < p.y + p.h) {
            if (p.breakable) {
              p.hp -= s.dmg;
              if (p.hp <= 0) this.orbs.push({ x: s.x, y: p.y + 8, value: 2 });
            }
            if (s.kind !== 'laser') remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (let j = this.enemies.length - 1; j >= 0; j -= 1) {
          const e = this.enemies[j];
          if (Math.hypot(e.x - s.x, e.y - s.y) < 18) {
            e.hp -= s.dmg;
            e.hitFlash = 0.08;
            if (s.kind !== 'laser') remove = true;
            if (e.hp <= 0) {
              this.thoughtsCleared += 1;
              this.orbs.push({ x: e.x, y: e.y, value: 3 });
              this.enemies.splice(j, 1);
            }
            break;
          }
        }
      }

      if (remove) this.shots.splice(i, 1);
    }

    // Orbiting sheep hits
    const sheepLvl = this.habits.get('sheep') || 0;
    if (sheepLvl > 0) {
      const count = sheepLvl + 1;
      for (let s = 0; s < count; s += 1) {
        const a = this.sheepAngle + (s / count) * Math.PI * 2;
        const sx = this.px + Math.cos(a) * 34;
        const sy = this.py + Math.sin(a) * 34;
        for (let j = this.enemies.length - 1; j >= 0; j -= 1) {
          const e = this.enemies[j];
          if (Math.hypot(e.x - sx, e.y - sy) < 18) {
            e.hp -= dt * 12;
            e.hitFlash = 0.06;
            if (e.hp <= 0) {
              this.thoughtsCleared += 1;
              this.orbs.push({ x: e.x, y: e.y, value: 3 });
              this.enemies.splice(j, 1);
            }
          }
        }
      }
    }

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.phase += dt * 5;
      if (e.kind === 'mosquito') {
        e.x = e.originX + Math.sin(e.phase) * e.range;
        e.y = e.originY + Math.cos(e.phase * 1.4) * 14;
      } else if (e.kind === 'meeting') {
        e.x += e.dir * 42 * dt;
        if (Math.abs(e.x - e.originX) > e.range) e.dir *= -1;
      }

      if (Math.hypot(e.x - this.px, e.y - this.py) < 20) {
        const stomp = this.vy > 0 && this.py < e.y && e.kind !== 'cringe';
        if (stomp) {
          this.vy = -310;
          this.ammo = this.maxAmmo;
          this.thoughtsCleared += 1;
          this.orbs.push({ x: e.x, y: e.y, value: 4 });
          this.enemies.splice(i, 1);
          this.audio.playXp(this.chaos);
        } else if (this.invuln <= 0) {
          this.hp -= 16 * bonuses.damageTakenMult;
          this.invuln = 0.9;
          this.hurtFlash = 0.2;
          this.vy = -210;
          this.shakeMag = 7;
          this.audio.playHit(this.chaos);
          if (this.hp <= 0) {
            this.hp = 0;
            this.pendingWake = true;
            return;
          }
        }
      }
    }

    // Collect XP orbs
    for (let i = this.orbs.length - 1; i >= 0; i -= 1) {
      const o = this.orbs[i];
      const d = Math.hypot(o.x - this.px, o.y - this.py);
      if (d < 64 && d > 1) {
        o.x += ((this.px - o.x) / d) * 200 * dt;
        o.y += ((this.py - o.y) / d) * 200 * dt;
      }
      if (d < 20) {
        this.xp += o.value * bonuses.xpGainMult;
        this.audio.playXp(this.chaos);
        this.orbs.splice(i, 1);
        while (this.xp >= this.xpToNext) {
          this.xp -= this.xpToNext;
          this.level += 1;
          this.xpToNext = Math.round(7 + this.level * 5);
          if (HABIT_DEFS.some((dDef) => (this.habits.get(dDef.id) || 0) < dDef.maxLevel)) {
            this.pendingLevelUps += 1;
          }
        }
      }
    }

    this.generateUpTo(this.cameraY + VH * 1.9);
    this.platforms = this.platforms.filter((p) => p.hp > 0 && p.y > this.cameraY - 80);
    this.enemies = this.enemies.filter((e) => e.y > this.cameraY - 80);
    this.orbs = this.orbs.filter((o) => o.y > this.cameraY - 80);

    this.audio.updateAmbient(true, this.chaos, this.habits.get('whitenoise') || 0);
  }

  private fireDownward(): void {
    this.ammo -= 1;
    this.shootCd = 0.16 * this.getBonuses().cooldownMult;
    this.vy = Math.min(this.vy, -95);
    const melLvl = this.habits.get('melatonin') || 0;
    const pilLvl = this.habits.get('pillow') || 0;

    if (melLvl > 0 && Math.random() < 0.45) {
      this.audio.playLaser();
      this.shots.push({
        x: this.px,
        y: this.py + 14,
        vx: 0,
        vy: 560,
        life: 0.36,
        dmg: 2 + melLvl,
        kind: 'laser',
        angle: 0,
      });
    } else if (pilLvl > 0 && Math.random() < 0.5) {
      this.audio.playPillow();
      this.shots.push({
        x: this.px,
        y: this.py + 14,
        vx: (Math.random() - 0.5) * 90,
        vy: 380,
        life: 0.45,
        dmg: 2 + pilLvl,
        kind: 'pillow',
        angle: 0,
      });
    } else {
      this.audio.playPulse();
      this.shots.push({
        x: this.px,
        y: this.py + 14,
        vx: (Math.random() - 0.5) * 40,
        vy: 420,
        life: 0.4,
        dmg: 1.4,
        kind: 'puff',
        angle: 0,
      });
    }
  }

  private generateUpTo(targetY: number): void {
    while (this.generatedUntil < targetY) {
      const y = this.generatedUntil + 96 + Math.random() * 24;
      const w = 78 + Math.random() * 72;
      const x = WALL + 12 + Math.random() * (VW - WALL * 2 - 24 - w);
      const breakable = Math.random() < 0.45;
      this.platforms.push({ x, y, w, h: 16, breakable, hp: breakable ? 1 : 99 });

      const r = Math.random();
      if (r < 0.72) {
        const kind: ThoughtKind =
          r < 0.28 ? 'mosquito' : r < 0.5 ? 'meeting' : r < 0.64 ? 'cringe' : 'scroll';
        const ex = kind === 'meeting' ? x + w * 0.5 : WALL + 40 + Math.random() * (VW - WALL * 2 - 80);
        const ey = kind === 'meeting' ? y - 14 : y - 28;
        this.enemies.push({
          id: this.nextId++,
          kind,
          x: ex,
          y: ey,
          originX: ex,
          originY: ey,
          range: kind === 'meeting' ? Math.max(12, w * 0.5 - 16) : 52,
          dir: Math.random() < 0.5 ? -1 : 1,
          hp: kind === 'scroll' ? 3 : 1.8,
          hitFlash: 0,
          phase: Math.random() * Math.PI * 2,
        });
      }
      if (Math.random() < 0.65) {
        this.orbs.push({ x: x + w * 0.5, y: y - 18, value: 2 });
      }
      this.generatedUntil = y;
    }
  }

  render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const c = this.chaos;
    const sx = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const sy = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(width / VW, height / VH);

    ctx.fillStyle = lerpColor('#141620', '#2b1138', c);
    ctx.fillRect(0, 0, VW, VH);

    ctx.save();
    ctx.translate(sx, -this.cameraY + sy);

    // Shaft walls
    const wallTop = Math.floor(this.cameraY / 48) * 48 - 48;
    const wallBot = this.cameraY + VH + 96;
    ctx.fillStyle = lerpColor('#202436', '#461a3f', c);
    ctx.fillRect(0, wallTop, WALL, wallBot - wallTop);
    ctx.fillRect(VW - WALL, wallTop, WALL, wallBot - wallTop);
    ctx.fillStyle = lerpColor('#525b7a', '#ff5c8a', c);
    ctx.fillRect(WALL - 2, wallTop, 2, wallBot - wallTop);
    ctx.fillRect(VW - WALL, wallTop, 2, wallBot - wallTop);

    // Platforms
    for (const p of this.platforms) {
      if (p.hp <= 0) continue;
      ctx.fillStyle = p.breakable
        ? lerpColor('#5b647d', '#ffb703', c * 0.7)
        : lerpColor('#31374d', '#5c4d7d', c * 0.65);
      ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.w), Math.round(p.h));
      ctx.fillStyle = p.breakable
        ? lerpColor('#8f9bbd', '#ffd166', c * 0.7)
        : lerpColor('#636e91', '#b388eb', c * 0.65);
      ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.w), 3);
    }

    // Orbs
    for (const o of this.orbs) {
      ctx.fillStyle = lerpColor('#cfd8f0', '#ffe66d', c * 0.5);
      ctx.fillRect(Math.round(o.x - 3), Math.round(o.y - 3), 6, 6);
    }

    // Enemies
    for (const e of this.enemies) {
      drawThought(ctx, e.kind, e.x, e.y, c, this.ambientTime, e.hitFlash, 0);
    }

    // Shots
    for (const s of this.shots) {
      if (s.kind === 'pillow') {
        drawSpinningPillow(ctx, s.x, s.y, s.angle, c);
      } else if (s.kind === 'laser') {
        ctx.fillStyle = '#e0aaff';
        ctx.fillRect(Math.round(s.x - 3), Math.round(s.y - 16), 6, 30);
      } else {
        ctx.fillStyle = lerpColor('#d8e2ff', '#ffd166', c);
        ctx.fillRect(Math.round(s.x - 4), Math.round(s.y - 4), 8, 8);
      }
    }

    // Orbiting sheep
    const sheepLvl = this.habits.get('sheep') || 0;
    for (let s = 0; s < sheepLvl + 1; s += 1) {
      const a = this.sheepAngle + (s / (sheepLvl + 1)) * Math.PI * 2;
      drawSheep(ctx, this.px + Math.cos(a) * 34, this.py + Math.sin(a) * 34, c);
    }

    // Player
    if (this.invuln <= 0 || Math.floor(this.invuln * 14) % 2 === 0 || this.hurtFlash > 0) {
      drawSleeper(ctx, this.px, this.py, c, this.hurtFlash > 0, 0);
    }

    ctx.restore();
    ctx.restore();
  }
}
