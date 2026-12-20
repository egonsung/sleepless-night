import type { LocalizedText } from './i18n';

export const ROUND_DURATION_SEC = 90; // 11:00 PM -> 7:00 AM (8 in-game hours = 480 minutes)
export const GAME_START_MIN = 23 * 60; // 11:00 PM
export const TOTAL_GAME_MIN = 8 * 60; // 480 minutes

export type GameMode = 'survivor' | 'descent';
export type GamePhase =
  | 'title'
  | 'playing'
  | 'levelup'
  | 'wakePrompt'
  | 'ad'
  | 'summary';

export type SleepStage = 'awake' | 'light' | 'deep' | 'rem';

export type HabitId =
  | 'sheep'
  | 'tea'
  | 'whitenoise'
  | 'melatonin'
  | 'pillow'
  | 'bluelight';

export interface HabitDef {
  id: HabitId;
  icon: string;
  /** Pixel-art icon in public/assets (shown instead of the emoji when it loads). */
  iconImg?: string;
  name: LocalizedText;
  desc: LocalizedText;
  levelNote: LocalizedText;
  maxLevel: number;
}

export const HABIT_DEFS: HabitDef[] = [
  {
    id: 'sheep',
    icon: '🐑',
    iconImg: 'sheep_0',
    name: { 'zh-TW': '數羊', en: 'Counting Sheep' },
    desc: { 'zh-TW': '像素小羊繞身護體，撞開周圍念頭。', en: 'Orbiting pixel sheep bump away nearby thoughts.' },
    levelNote: { 'zh-TW': '+1 隻小羊，傷害與轉速提升', en: '+1 sheep, faster & stronger' },
    maxLevel: 5,
  },
  {
    id: 'tea',
    icon: '🍵',
    iconImg: 'icon_tea',
    name: { 'zh-TW': '洋甘菊茶', en: 'Chamomile Tea' },
    desc: { 'zh-TW': '溫熱茶氣光環持續安撫近身念頭。', en: 'Warm steam aura gently damages close thoughts.' },
    levelNote: { 'zh-TW': '光環更寬，並緩慢回復平靜值', en: 'Wider aura & gentle Calm regen' },
    maxLevel: 5,
  },
  {
    id: 'whitenoise',
    icon: '〰️',
    iconImg: 'icon_whitenoise',
    name: { 'zh-TW': '白噪音', en: 'White Noise' },
    desc: { 'zh-TW': '擴散聲波推開並減緩蚊子與念頭。', en: 'Expanding wave pushes back & slows thoughts.' },
    levelNote: { 'zh-TW': '脈衝更頻繁、範圍與擊退增強', en: 'Faster pulse, bigger knockback' },
    maxLevel: 5,
  },
  {
    id: 'melatonin',
    icon: '✨',
    iconImg: 'icon_melatonin',
    name: { 'zh-TW': '褪黑激素', en: 'Melatonin Laser' },
    desc: { 'zh-TW': '自動射出穿透雷射，直線清空念頭。', en: 'Auto-fires a piercing sleep laser at the densest lane.' },
    levelNote: { 'zh-TW': '雷射更粗、傷害更高、多一道光束', en: 'Wider beam, higher dmg, extra ray' },
    maxLevel: 5,
  },
  {
    id: 'pillow',
    icon: '🛏️',
    iconImg: 'pillow_0',
    name: { 'zh-TW': '冰涼枕頭面', en: 'Cool Side of Pillow' },
    desc: { 'zh-TW': '擲出旋轉枕頭迴旋鏢，冰鎮沿途念頭。', en: 'Throws a spinning pillow boomerang that chills foes.' },
    levelNote: { 'zh-TW': '+1 顆枕頭，飛行更快更痛', en: '+1 pillow, faster spin & damage' },
    maxLevel: 5,
  },
  {
    id: 'bluelight',
    icon: '🌙',
    iconImg: 'icon_bluelight',
    name: { 'zh-TW': '濾藍光', en: 'Blue Light Filter' },
    desc: { 'zh-TW': '定期暖光掃描壓制躁動色彩，重創「再滑五分鐘」。', en: 'Warm dimmer sweep calms chaotic color & melts doom-scrolling.' },
    levelNote: { 'zh-TW': '降低畫面躁動感，提升對手機傷害', en: 'Calms palette more & boosts phone dmg' },
    maxLevel: 5,
  },
];

export type ThoughtKind = 'mosquito' | 'meeting' | 'cringe' | 'scroll';

export interface CharacterDef {
  id: string;
  name: LocalizedText;
  desc: LocalizedText;
  starterHabit: HabitId;
  baseHp: number;
  baseSpeed: number;
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'worker',
    name: { 'zh-TW': '失眠上班族', en: 'Insomniac Worker' },
    desc: {
      'zh-TW': '11 點才剛放下筆電，腦袋還在開會。初始技能：數羊。',
      en: 'Closed the laptop at 11 PM, still in a meeting mentally. Starts with Counting Sheep.',
    },
    starterHabit: 'sheep',
    baseHp: 100,
    baseSpeed: 124, // keep in sync with BALANCE.player.speed
  },
];

export type AdPurpose = 'snooze' | 'doublePoints';

export interface LevelUpChoice {
  habit: HabitDef;
  nextLevel: number;
}

export interface RunSummary {
  won: boolean;
  mode: GameMode;
  elapsedSec: number;
  remSeconds: number;
  thoughtsCleared: number;
  basePoints: number;
  remBonusPoints: number;
  totalPoints: number;
  doubled: boolean;
  sleepScore: number; // 0..100
  stars: number; // 1..3
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  hp: number;
  maxHp: number;
  chaos: number; // 0 (calm mono) -> 1 (loud colorful chaotic)
  elapsedSec: number;
  durationSec: number;
  clockText: string;
  sleepStage: SleepStage;
  remSeconds: number;
  level: number;
  xp: number;
  xpToNext: number;
  thoughtsCleared: number;
  snoozeUsed: boolean;
  levelUpChoices: LevelUpChoice[];
  summary: RunSummary | null;
  adPurpose: AdPurpose | null;
  adSecondsLeft: number;
  hintVisible: boolean;
  activeHabits: Array<{ id: HabitId; icon: string; level: number }>;
}

export interface ActiveModeController {
  startNewRun(): void;
  step(dt: number): void;
  render(ctx: CanvasRenderingContext2D, width: number, height: number): void;
  applyHabit(id: HabitId): void;
  reviveAfterSnooze(): void;
  getHudState(): {
    hp: number;
    maxHp: number;
    chaos: number;
    elapsedSec: number;
    sleepStage: SleepStage;
    remSeconds: number;
    level: number;
    xp: number;
    xpToNext: number;
    thoughtsCleared: number;
    activeHabits: Array<{ id: HabitId; icon: string; level: number }>;
  };
  getLevelUpChoices(): LevelUpChoice[];
  triggerWon(): boolean;
  triggerWakeUp(): boolean;
  setInput(dx: number, dy: number, actionHeld: boolean, actionPressed: boolean): void;
}
