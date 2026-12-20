/**
 * 失眠夜 數值總表 (Balance sheet)
 * ------------------------------------------------------------
 * All tunable numbers for Survivor mode live here, so the difficulty
 * curve, rewards and scoring can be changed in one place.
 *
 * p = night progress, 0 (11:00 PM) → 1 (7:00 AM). One round = 90 s.
 * In-game clock: 1 real second ≈ 5.3 in-game minutes.
 *   3:00 AM ≈ 45 s · 6:00 AM ≈ 78.75 s
 */

export type EnemyKindKey = 'mosquito' | 'meeting' | 'cringe' | 'scroll';

export interface EnemyKindStats {
  r: number;
  hp: number;
  /** Base speed at the END of the night; scaled down early by enemySpeedMult. */
  speed: number;
  dmg: number;
  xp: number;
  /** Flying thoughts ignore floating furniture. */
  flies: boolean;
}

export interface NightEvent {
  /** Seconds into the round. */
  at: number;
  /** Enemies spawned in a closing ring around the sleeper. */
  ringCount: number;
  ringRadius: number;
  ringKinds: EnemyKindKey[];
  /** Spawn a giant 「明天的會議」 mini-boss with this event. */
  boss: boolean;
  banner: { 'zh-TW': string; en: string };
}

export const BALANCE = {
  player: {
    speed: 124,
    /** Seconds of invulnerability after a hit. */
    invulnSec: 0.7,
    hitRadius: 12,
  },

  /** Linear ramps from p = 0 → 1. */
  ramp: {
    spawnInterval: { start: 1.6, end: 0.4 },
    spawnCount: { start: 1, end: 5.5 },
    /** Multiplies EnemyKindStats.speed. End ≈ 0.95 keeps late mosquitoes near player speed. */
    enemySpeedMult: { start: 0.6, end: 0.97 },
    enemyHpMult: { start: 0.85, end: 2.8 },
    enemyDmgMult: { start: 0.55, end: 1.6 },
  },

  spawn: {
    maxEnemies: 90,
    distMin: 240,
    distMax: 320,
    /** Share of spawns placed in the direction you are moving (stops endless fleeing). */
    aheadBias: 0.55,
    /** Thought mix by progress. First matching `until` wins. */
    mix: [
      { until: 0.16, weights: { mosquito: 1, meeting: 0, cringe: 0, scroll: 0 } },
      { until: 0.42, weights: { mosquito: 0.45, meeting: 0.4, cringe: 0.15, scroll: 0 } },
      { until: 1.01, weights: { mosquito: 0.28, meeting: 0.28, cringe: 0.24, scroll: 0.2 } },
    ],
  },

  kinds: {
    mosquito: { r: 10, hp: 1.8, speed: 116, dmg: 8, xp: 2, flies: true },
    meeting: { r: 12, hp: 4.5, speed: 72, dmg: 13, xp: 3, flies: false },
    cringe: { r: 12, hp: 3.4, speed: 118, dmg: 15, xp: 4, flies: false },
    scroll: { r: 13, hp: 6.2, speed: 56, dmg: 11, xp: 5, flies: false },
  } satisfies Record<EnemyKindKey, EnemyKindStats>,

  boss: { r: 24, hp: 55, speed: 52, dmg: 20, xp: 24, scale: 1.9 },

  events: [
    {
      at: 45,
      ringCount: 22,
      ringRadius: 190,
      ringKinds: ['meeting', 'mosquito'],
      boss: true,
      banner: { 'zh-TW': '凌晨 3 點・焦慮來襲', en: '3:00 AM · Anxiety Spike' },
    },
    {
      at: 76,
      ringCount: 30,
      ringRadius: 190,
      ringKinds: ['cringe', 'mosquito', 'meeting'],
      boss: false,
      banner: { 'zh-TW': '清晨 6 點・鬧鐘前的最後掙扎', en: '6:00 AM · Final Worries' },
    },
  ] satisfies NightEvent[],

  xp: {
    /** XP needed for level 2. */
    first: 5,
    /** xpToNext(level) = first + perLevel·(level-1) + curve·(level-1)² */
    perLevel: 8,
    curve: 3.2,
    magnetRadius: 68,
  },

  /** REM = calm AND actively clearing thoughts. Running away earns no REM. */
  rem: {
    minCalmRatio: 0.7,
    /** A thought must have been cleared within this many seconds. */
    clearWindowSec: 2.6,
    startAfterSec: 8,
  },

  dream: {
    /** World is split into square chunks; each holds 0–2 floating props. */
    chunkSize: 300,
    safeRadius: 150,
    lamp: { triggerRadius: 26, cooldownSec: 14, blastRadius: 160, dmg: 7, knockback: 220 },
    bed: { regenPerSec: 5 },
    itemDropChance: 0.02,
    maxItems: 4,
    itemLifeSec: 20,
    milkHealRatio: 0.25,
    maskInvulnSec: 3.5,
  },

  score: {
    timePerSec: 0.45,
    perClear: 0.35,
    winBonus: 20,
    remPerSec: 1.4,
    /** Sleep score (0–100) = time share·55 + min(1, rem/remForFull)·35 + win·10 */
    remForFull: 65,
    stars3: 90,
    stars2: 55,
  },
} as const;

export function lerpRamp(r: { start: number; end: number }, p: number): number {
  const k = Math.max(0, Math.min(1, p));
  return r.start + (r.end - r.start) * k;
}

export function xpToNext(level: number): number {
  const n = level - 1;
  return Math.round(BALANCE.xp.first + BALANCE.xp.perLevel * n + BALANCE.xp.curve * n * n);
}
