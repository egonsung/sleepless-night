import type { LocalizedText } from './i18n';

const GLOBAL_KEY = 'sleepless-night:v1:global';
const CHAR_KEY = 'sleepless-night:v1:characters';

/** Tier 1: Global meta-progression that carries across ALL runs and ALL characters. */
export interface GlobalSave {
  version: 1;
  sleepPoints: number;
  bestScore: number;
  bestRemSeconds: number;
  nightsCompleted: number;
  nightsTotal: number;
  unlockedCharacters: string[];
  globalUpgrades: {
    mattress: number; // +max HP
    earplugs: number; // chaos / damage reduction
    ritual: number; // starting XP magnet & gain
    sweetDreams: number; // Sleep Points multiplier
  };
}

/** Tier 2: Character-specific progression, stored independently per characterId. */
export interface CharacterSave {
  version: 1;
  characterId: string;
  masteryLevel: number;
  masteryXp: number;
  bestRemSeconds: number;
  upgrades: {
    moveSpeed: number; // 準時下班
    cooldown: number; // 咖啡戒斷
    remBoost: number; // 深層呼吸
  };
}

/** Tier 3: In-round progression (lives in memory ONLY, wiped each night). */
export interface RunBonuses {
  bonusMaxHp: number;
  damageTakenMult: number;
  xpGainMult: number;
  pointMult: number;
  moveSpeedMult: number;
  cooldownMult: number;
  remBonusMult: number;
}

export interface UpgradeItemDef {
  scope: 'global' | 'character';
  key: string;
  icon: string;
  name: LocalizedText;
  desc: LocalizedText;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export const GLOBAL_UPGRADE_DEFS: UpgradeItemDef[] = [
  {
    scope: 'global',
    key: 'mattress',
    icon: '🛏️',
    name: { 'zh-TW': '記憶床墊', en: 'Memory Mattress' },
    desc: { 'zh-TW': '平靜值上限 +15 / 級', en: '+15 Max Calm per level' },
    maxLevel: 5,
    baseCost: 25,
    costStep: 25,
  },
  {
    scope: 'global',
    key: 'earplugs',
    icon: '🎧',
    name: { 'zh-TW': '隔音耳塞', en: 'Foam Earplugs' },
    desc: { 'zh-TW': '承受念頭干擾 -10% / 級', en: '-10% thought damage per level' },
    maxLevel: 4,
    baseCost: 30,
    costStep: 30,
  },
  {
    scope: 'global',
    key: 'ritual',
    icon: '🕯️',
    name: { 'zh-TW': '睡前儀式', en: 'Bedtime Ritual' },
    desc: { 'zh-TW': '睡意獲得 +15% / 級', en: '+15% sleepiness XP per level' },
    maxLevel: 4,
    baseCost: 30,
    costStep: 30,
  },
  {
    scope: 'global',
    key: 'sweetDreams',
    icon: '⭐',
    name: { 'zh-TW': '好眠體質', en: 'Good Sleeper' },
    desc: { 'zh-TW': '結算好眠點數 +20% / 級', en: '+20% Sleep Points per level' },
    maxLevel: 5,
    baseCost: 40,
    costStep: 35,
  },
];

export const CHAR_UPGRADE_DEFS: UpgradeItemDef[] = [
  {
    scope: 'character',
    key: 'moveSpeed',
    icon: '🧦',
    name: { 'zh-TW': '準時下班', en: 'Clock Out Early' },
    desc: { 'zh-TW': '移動速度 +8% / 級', en: '+8% movement speed per level' },
    maxLevel: 4,
    baseCost: 25,
    costStep: 25,
  },
  {
    scope: 'character',
    key: 'cooldown',
    icon: '☕',
    name: { 'zh-TW': '咖啡戒斷', en: 'Less Caffeine' },
    desc: { 'zh-TW': '助眠技能冷卻 -8% / 級', en: '-8% habit cooldown per level' },
    maxLevel: 4,
    baseCost: 30,
    costStep: 30,
  },
  {
    scope: 'character',
    key: 'remBoost',
    icon: '🫁',
    name: { 'zh-TW': '深層呼吸', en: 'Deep Breathing' },
    desc: { 'zh-TW': 'REM 熟睡加分 +25% / 級', en: '+25% REM bonus points per level' },
    maxLevel: 4,
    baseCost: 35,
    costStep: 30,
  },
];

function defaultGlobalSave(): GlobalSave {
  return {
    version: 1,
    sleepPoints: 0,
    bestScore: 0,
    bestRemSeconds: 0,
    nightsCompleted: 0,
    nightsTotal: 0,
    unlockedCharacters: ['worker'],
    globalUpgrades: {
      mattress: 0,
      earplugs: 0,
      ritual: 0,
      sweetDreams: 0,
    },
  };
}

function defaultCharSave(characterId: string): CharacterSave {
  return {
    version: 1,
    characterId,
    masteryLevel: 1,
    masteryXp: 0,
    bestRemSeconds: 0,
    upgrades: {
      moveSpeed: 0,
      cooldown: 0,
      remBoost: 0,
    },
  };
}

export class ProgressionStore {
  global: GlobalSave;
  private chars: Record<string, CharacterSave>;

  constructor() {
    this.global = this.loadGlobal();
    this.chars = this.loadChars();
  }

  private loadGlobal(): GlobalSave {
    try {
      const raw = localStorage.getItem(GLOBAL_KEY);
      if (!raw) return defaultGlobalSave();
      const parsed = JSON.parse(raw) as Partial<GlobalSave>;
      return {
        ...defaultGlobalSave(),
        ...parsed,
        globalUpgrades: {
          ...defaultGlobalSave().globalUpgrades,
          ...(parsed.globalUpgrades || {}),
        },
      };
    } catch {
      return defaultGlobalSave();
    }
  }

  private loadChars(): Record<string, CharacterSave> {
    try {
      const raw = localStorage.getItem(CHAR_KEY);
      if (!raw) return {};
      return JSON.parse(raw) as Record<string, CharacterSave>;
    } catch {
      return {};
    }
  }

  private persist(): void {
    localStorage.setItem(GLOBAL_KEY, JSON.stringify(this.global));
    localStorage.setItem(CHAR_KEY, JSON.stringify(this.chars));
  }

  getCharacter(characterId: string): CharacterSave {
    if (!this.chars[characterId]) {
      this.chars[characterId] = defaultCharSave(characterId);
    }
    return this.chars[characterId];
  }

  getRunBonuses(characterId: string): RunBonuses {
    const g = this.global.globalUpgrades;
    const c = this.getCharacter(characterId).upgrades;
    return {
      bonusMaxHp: g.mattress * 15,
      damageTakenMult: Math.max(0.55, 1 - g.earplugs * 0.1),
      xpGainMult: 1 + g.ritual * 0.15,
      pointMult: 1 + g.sweetDreams * 0.2,
      moveSpeedMult: 1 + c.moveSpeed * 0.08,
      cooldownMult: Math.max(0.62, 1 - c.cooldown * 0.08),
      remBonusMult: 1 + c.remBoost * 0.25,
    };
  }

  getUpgradeLevel(def: UpgradeItemDef, characterId: string): number {
    if (def.scope === 'global') {
      return this.global.globalUpgrades[def.key as keyof GlobalSave['globalUpgrades']] || 0;
    }
    return this.getCharacter(characterId).upgrades[def.key as keyof CharacterSave['upgrades']] || 0;
  }

  getUpgradeCost(def: UpgradeItemDef, level: number): number {
    return def.baseCost + level * def.costStep;
  }

  buyUpgrade(def: UpgradeItemDef, characterId: string): boolean {
    const current = this.getUpgradeLevel(def, characterId);
    if (current >= def.maxLevel) return false;
    const cost = this.getUpgradeCost(def, current);
    if (this.global.sleepPoints < cost) return false;

    this.global.sleepPoints -= cost;
    if (def.scope === 'global') {
      this.global.globalUpgrades[def.key as keyof GlobalSave['globalUpgrades']] = current + 1;
    } else {
      this.getCharacter(characterId).upgrades[def.key as keyof CharacterSave['upgrades']] = current + 1;
    }
    this.persist();
    return true;
  }

  recordNightResult(
    characterId: string,
    earnedPoints: number,
    remSeconds: number,
    score: number,
    won: boolean,
  ): void {
    this.global.sleepPoints += earnedPoints;
    this.global.nightsTotal += 1;
    if (won) this.global.nightsCompleted += 1;
    if (score > this.global.bestScore) this.global.bestScore = score;
    if (remSeconds > this.global.bestRemSeconds) this.global.bestRemSeconds = remSeconds;

    const c = this.getCharacter(characterId);
    if (remSeconds > c.bestRemSeconds) c.bestRemSeconds = remSeconds;
    c.masteryXp += Math.round(earnedPoints + remSeconds * 2);
    while (c.masteryXp >= c.masteryLevel * 120) {
      c.masteryXp -= c.masteryLevel * 120;
      c.masteryLevel += 1;
    }

    this.persist();
  }

  grantBonusPoints(extraPoints: number): void {
    this.global.sleepPoints += extraPoints;
    this.persist();
  }
}
