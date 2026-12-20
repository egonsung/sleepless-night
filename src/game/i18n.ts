export type Locale = 'zh-TW' | 'en';

const LOCALE_KEY = 'sleepless-night:v1:locale';

export function detectDefaultLocale(): Locale {
  const saved = localStorage.getItem(LOCALE_KEY);
  if (saved === 'zh-TW' || saved === 'en') return saved;
  const lang = (navigator.language || 'en').toLowerCase();
  return lang.startsWith('zh') ? 'zh-TW' : 'en';
}

export function saveLocale(locale: Locale): void {
  localStorage.setItem(LOCALE_KEY, locale);
}

export interface LocalizedText {
  'zh-TW': string;
  en: string;
}

export function t(locale: Locale, text: LocalizedText): string {
  return text[locale];
}

export const UI_COPY = {
  title: { 'zh-TW': '失眠夜', en: 'Sleepless Night' },
  subtitle: { 'zh-TW': 'Sleepless Night', en: '失眠夜' },
  tagline: {
    'zh-TW': '單指拖曳閃避胡思亂想，自動助眠撐到 7:00 AM 天亮。',
    en: 'Drag with one finger to dodge thoughts. Auto-soothe until 7:00 AM.',
  },
  taglineDescent: {
    'zh-TW': '單指拖曳左右閃避，點擊或長按釋放深呼吸沉入深眠。',
    en: 'Drag to steer & tap/hold to exhale calm as you sink into sleep.',
  },
  startBtn: { 'zh-TW': '閉眼開始', en: 'Close Eyes' },
  shopBtn: { 'zh-TW': '好眠點數商店', en: 'Sleep Upgrades' },
  pointsLabel: { 'zh-TW': '好眠點數', en: 'Sleep Pts' },
  bestLabel: { 'zh-TW': '最佳熟睡', en: 'Best' },
  modeSurvivor: { 'zh-TW': '生存模式（推薦）', en: 'Survivor (Main)' },
  modeDescent: { 'zh-TW': '深潛模式（測試）', en: 'Descent (Test)' },
  hintSurvivor: { 'zh-TW': '拖曳任意處移動・技能自動施放', en: 'Drag anywhere · Auto-cast habits' },
  hintDescent: { 'zh-TW': '拖曳移動・按住向下釋放深呼吸', en: 'Drag to steer · Hold to exhale' },
  hpLabel: { 'zh-TW': '平靜值', en: 'Calm' },
  remLabel: { 'zh-TW': '熟睡', en: 'REM' },
  stageAwake: { 'zh-TW': '清醒', en: 'Awake' },
  stageLight: { 'zh-TW': '淺眠', en: 'Light' },
  stageDeep: { 'zh-TW': '深眠', en: 'Deep' },
  stageRem: { 'zh-TW': 'REM 熟睡', en: 'REM Sleep' },
  levelUpEyebrow: { 'zh-TW': '睡意加深', en: 'GETTING SLEEPY' },
  levelUpTitle: { 'zh-TW': '選一個助眠習慣', en: 'Pick a Sleep Habit' },
  levelPrefix: { 'zh-TW': 'Lv.', en: 'Lv.' },
  newBadge: { 'zh-TW': '新習得', en: 'NEW' },
  adBadge: { 'zh-TW': '廣告（模擬）', en: 'AD (SIMULATED)' },
  adCloseWait: { 'zh-TW': '秒後可關閉', en: 's to close' },
  adCloseReady: { 'zh-TW': '關閉並領取獎勵', en: 'Close & Claim' },
  adSnoozeDesc: {
    'zh-TW': '模擬獎勵影片：看完 5 秒後可按下「貪睡」，恢復 60% 平靜值並清除周圍念頭，繼續挑戰 7:00 AM。',
    en: 'Simulated rewarded ad: after 5s, hit Snooze to restore 60% Calm, clear nearby thoughts, and keep sleeping.',
  },
  adDoubleDesc: {
    'zh-TW': '模擬獎勵影片：看完 5 秒後，本局獲得的好眠點數將翻倍（x2），可用於跨局與角色升級。',
    en: 'Simulated rewarded ad: after 5s, double the Sleep Points earned this night (x2).',
  },
  wakeEyebrow: { 'zh-TW': '鬧鐘響了', en: 'ALARM RINGING' },
  wakeTitle: { 'zh-TW': '你驚醒了', en: 'Woke Up!' },
  wakeDesc: {
    'zh-TW': '還沒睡著鬧鐘就響了…要按下貪睡鍵再睡 5 分鐘嗎？',
    en: 'The alarm beat you to sleep. Hit Snooze to stay in bed?',
  },
  snoozeAdBtn: { 'zh-TW': '看廣告・貪睡續命', en: 'Watch Ad · Snooze' },
  skipWakeBtn: { 'zh-TW': '直接結算', en: 'End Night' },
  winEyebrow: { 'zh-TW': '安穩到天亮', en: 'MADE IT TO DAWN' },
  winTitle: { 'zh-TW': '自然睡著了', en: 'Peaceful Sleep' },
  loseEndEyebrow: { 'zh-TW': '今晚結束', en: 'NIGHT ENDED' },
  loseEndTitle: { 'zh-TW': '失眠結算', en: 'Night Summary' },
  statTime: { 'zh-TW': '撐到時間', en: 'Time' },
  statRem: { 'zh-TW': 'REM 時間', en: 'REM Time' },
  statDefeated: { 'zh-TW': '驅散念頭', en: 'Thoughts Cleared' },
  statPoints: { 'zh-TW': '獲得點數', en: 'Points Earned' },
  doubleAdBtn: { 'zh-TW': '看廣告・點數 x2', en: 'Watch Ad · 2x Pts' },
  doubledTag: { 'zh-TW': '已翻倍 x2！', en: 'Doubled x2!' },
  retryBtn: { 'zh-TW': '再睡一晚', en: 'Sleep Again' },
  backTitleBtn: { 'zh-TW': '回主畫面', en: 'Title Screen' },
  shopGlobalTitle: { 'zh-TW': '跨局永久升級（所有角色共用）', en: 'Global Upgrades (All Characters)' },
  shopCharTitle: { 'zh-TW': '角色專屬升級', en: 'Character Upgrades' },
  shopRunNote: {
    'zh-TW': '單局內的等級與助眠習慣不會跨局保留。',
    en: 'In-round level & habits reset every night.',
  },
  closeBtn: { 'zh-TW': '返回', en: 'Back' },
  maxedBtn: { 'zh-TW': '已滿級', en: 'MAX' },
  charNameWorker: { 'zh-TW': '失眠上班族', en: 'Insomniac Worker' },
  charDescWorker: {
    'zh-TW': '11 點才剛放下筆電，腦袋還在開會。初始技能：數羊。',
    en: 'Closed the laptop at 11 PM, still thinking about work. Starts with Counting Sheep.',
  },
  interstitialHint: {
    'zh-TW': '本示範僅在「貪睡續命」與「結算雙倍」放置自願獎勵廣告。',
    en: 'Optional rewarded ads appear on Snooze revive & 2x settlement.',
  },
} as const;
