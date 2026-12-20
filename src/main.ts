import './styles.css';
import { SleepAudio } from './game/audio';
import { BALANCE } from './game/balance';
import { DescentMode } from './game/descentMode';
import { detectDefaultLocale, saveLocale, t, UI_COPY, type Locale } from './game/i18n';
import { OneFingerInput } from './game/input';
import {
  CHAR_UPGRADE_DEFS,
  GLOBAL_UPGRADE_DEFS,
  ProgressionStore,
  type UpgradeItemDef,
} from './game/storage';
import { SurvivorMode } from './game/survivorMode';
import {
  CHARACTERS,
  HABIT_DEFS,
  GAME_START_MIN,
  ROUND_DURATION_SEC,
  TOTAL_GAME_MIN,
  type ActiveModeController,
  type AdPurpose,
  type GameMode,
  type GamePhase,
  type LevelUpChoice,
  type RunSummary,
  type SleepStage,
} from './game/types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const titleTopbar = document.getElementById('title-topbar') as HTMLElement;
const topPoints = document.getElementById('top-points') as HTMLElement;
const btnLang = document.getElementById('btn-lang') as HTMLButtonElement;
const btnMuteTitle = document.getElementById('btn-mute-title') as HTMLButtonElement;
const btnMuteHud = document.getElementById('btn-mute-hud') as HTMLButtonElement;

const hud = document.getElementById('hud') as HTMLElement;
const hudHpLabel = document.getElementById('hud-hp-label') as HTMLElement;
const hudHpText = document.getElementById('hud-hp-text') as HTMLElement;
const hudHpFill = document.getElementById('hud-hp-fill') as HTMLElement;
const hudHabits = document.getElementById('hud-habits') as HTMLElement;
const hudClock = document.getElementById('hud-clock') as HTMLElement;
const hudStage = document.getElementById('hud-stage') as HTMLElement;
const hudLv = document.getElementById('hud-lv') as HTMLElement;
const hudXpFill = document.getElementById('hud-xp-fill') as HTMLElement;
const playHint = document.getElementById('play-hint') as HTMLElement;

const screenTitle = document.getElementById('screen-title') as HTMLElement;
const titleSub = document.getElementById('title-sub') as HTMLElement;
const titleMain = document.getElementById('title-main') as HTMLElement;
const titleTagline = document.getElementById('title-tagline') as HTMLElement;
const titleBest = document.getElementById('title-best') as HTMLElement;
const btnModeSurvivor = document.getElementById('btn-mode-survivor') as HTMLButtonElement;
const btnModeDescent = document.getElementById('btn-mode-descent') as HTMLButtonElement;
const btnStart = document.getElementById('btn-start') as HTMLButtonElement;
const btnOpenShop = document.getElementById('btn-open-shop') as HTMLButtonElement;

const screenLevelUp = document.getElementById('screen-levelup') as HTMLElement;
const levelUpEyebrow = document.getElementById('levelup-eyebrow') as HTMLElement;
const levelUpTitle = document.getElementById('levelup-title') as HTMLElement;
const levelUpList = document.getElementById('levelup-list') as HTMLElement;

const screenWake = document.getElementById('screen-wake') as HTMLElement;
const wakeEyebrow = document.getElementById('wake-eyebrow') as HTMLElement;
const wakeTitle = document.getElementById('wake-title') as HTMLElement;
const wakeDesc = document.getElementById('wake-desc') as HTMLElement;
const btnSnoozeAd = document.getElementById('btn-snooze-ad') as HTMLButtonElement;
const btnSkipWake = document.getElementById('btn-skip-wake') as HTMLButtonElement;

const screenAd = document.getElementById('screen-ad') as HTMLElement;
const adBadge = document.getElementById('ad-badge') as HTMLElement;
const adDesc = document.getElementById('ad-desc') as HTMLElement;
const adProgressFill = document.getElementById('ad-progress-fill') as HTMLElement;
const btnAdClose = document.getElementById('btn-ad-close') as HTMLButtonElement;

const screenSummary = document.getElementById('screen-summary') as HTMLElement;
const summaryEyebrow = document.getElementById('summary-eyebrow') as HTMLElement;
const summaryTitle = document.getElementById('summary-title') as HTMLElement;
const summaryStars = document.getElementById('summary-stars') as HTMLElement;
const lblStatTime = document.getElementById('lbl-stat-time') as HTMLElement;
const lblStatRem = document.getElementById('lbl-stat-rem') as HTMLElement;
const lblStatDefeated = document.getElementById('lbl-stat-defeated') as HTMLElement;
const lblStatPoints = document.getElementById('lbl-stat-points') as HTMLElement;
const valStatTime = document.getElementById('val-stat-time') as HTMLElement;
const valStatRem = document.getElementById('val-stat-rem') as HTMLElement;
const valStatDefeated = document.getElementById('val-stat-defeated') as HTMLElement;
const valStatPoints = document.getElementById('val-stat-points') as HTMLElement;
const summaryDoubled = document.getElementById('summary-doubled') as HTMLElement;
const btnDoubleAd = document.getElementById('btn-double-ad') as HTMLButtonElement;
const btnRetry = document.getElementById('btn-retry') as HTMLButtonElement;
const btnBackTitle = document.getElementById('btn-back-title') as HTMLButtonElement;

const screenShop = document.getElementById('screen-shop') as HTMLElement;
const shopHeading = document.getElementById('shop-heading') as HTMLElement;
const shopPoints = document.getElementById('shop-points') as HTMLElement;
const shopRunNote = document.getElementById('shop-run-note') as HTMLElement;
const shopGlobalTitle = document.getElementById('shop-global-title') as HTMLElement;
const shopGlobalList = document.getElementById('shop-global-list') as HTMLElement;
const shopCharTitle = document.getElementById('shop-char-title') as HTMLElement;
const shopCharDesc = document.getElementById('shop-char-desc') as HTMLElement;
const shopCharList = document.getElementById('shop-char-list') as HTMLElement;
const btnCloseShop = document.getElementById('btn-close-shop') as HTMLButtonElement;

// Core systems
const store = new ProgressionStore();
const audio = new SleepAudio();
const input = new OneFingerInput(canvas, () => audio.unlock());
const activeChar = CHARACTERS[0];

let locale: Locale = detectDefaultLocale();
let mode: GameMode = 'survivor';
let phase: GamePhase = 'title';
let shopOpen = false;
let snoozeUsed = false;
let controller: ActiveModeController = createController(mode);
let currentChoices: LevelUpChoice[] = [];
let summary: RunSummary | null = null;

// Simulated ad state (5-second countdown per brief)
let adPurpose: AdPurpose | null = null;
let adElapsed = 0;
const AD_DURATION_SEC = 5;

let hintFadeTimer: number | null = null;

function createController(m: GameMode): ActiveModeController {
  const getBonuses = () => store.getRunBonuses(activeChar.id);
  return m === 'survivor'
    ? new SurvivorMode(activeChar, getBonuses, audio, () => locale)
    : new DescentMode(activeChar, getBonuses, audio);
}

/** Pixel-art habit icon, falling back to the emoji if the PNG is missing. */
function habitIconNode(iconImg: string | undefined, emoji: string, size: number): Node {
  if (!iconImg) return document.createTextNode(emoji);
  const img = document.createElement('img');
  img.className = 'pixel-icon';
  img.src = `./assets/${iconImg}.png`;
  img.alt = '';
  img.width = size;
  img.height = size;
  img.addEventListener('error', () => img.replaceWith(document.createTextNode(emoji)), { once: true });
  return img;
}

function formatClock(elapsedSec: number): string {
  const progress = Math.max(0, Math.min(1, elapsedSec / ROUND_DURATION_SEC));
  const totalMin = Math.floor(GAME_START_MIN + progress * TOTAL_GAME_MIN);
  const hour24 = Math.floor(totalMin / 60) % 24;
  const min = totalMin % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(min).padStart(2, '0')} ${suffix}`;
}

function stageText(stage: SleepStage): string {
  if (stage === 'rem') return t(locale, UI_COPY.stageRem);
  if (stage === 'deep') return t(locale, UI_COPY.stageDeep);
  if (stage === 'light') return t(locale, UI_COPY.stageLight);
  return t(locale, UI_COPY.stageAwake);
}

function syncMuteUI(): void {
  const muted = audio.isMuted();
  const glyph = muted ? '🔇' : '🔊';
  btnMuteTitle.setAttribute('aria-pressed', String(muted));
  btnMuteHud.setAttribute('aria-pressed', String(muted));
  document.querySelectorAll('.mute-glyph').forEach((el) => {
    el.textContent = glyph;
  });
}

function syncLocaleUI(): void {
  document.documentElement.lang = locale === 'zh-TW' ? 'zh-Hant' : 'en';
  btnLang.textContent = locale === 'zh-TW' ? 'EN' : '繁中';
  document.title =
    locale === 'zh-TW' ? '失眠夜：Sleepless Night' : 'Sleepless Night · 失眠夜';

  titleMain.textContent = t(locale, UI_COPY.title);
  titleSub.textContent = t(locale, UI_COPY.subtitle);
  titleTagline.textContent =
    mode === 'survivor' ? t(locale, UI_COPY.tagline) : t(locale, UI_COPY.taglineDescent);
  btnModeSurvivor.textContent = t(locale, UI_COPY.modeSurvivor);
  btnModeDescent.textContent = t(locale, UI_COPY.modeDescent);
  btnStart.textContent = t(locale, UI_COPY.startBtn);
  btnOpenShop.textContent = t(locale, UI_COPY.shopBtn);

  hudHpLabel.textContent = t(locale, UI_COPY.hpLabel);
  levelUpEyebrow.textContent = t(locale, UI_COPY.levelUpEyebrow);
  levelUpTitle.textContent = t(locale, UI_COPY.levelUpTitle);

  wakeEyebrow.textContent = t(locale, UI_COPY.wakeEyebrow);
  wakeTitle.textContent = t(locale, UI_COPY.wakeTitle);
  wakeDesc.textContent = t(locale, UI_COPY.wakeDesc);
  btnSnoozeAd.textContent = t(locale, UI_COPY.snoozeAdBtn);
  btnSkipWake.textContent = t(locale, UI_COPY.skipWakeBtn);

  adBadge.textContent = t(locale, UI_COPY.adBadge);
  lblStatTime.textContent = t(locale, UI_COPY.statTime);
  lblStatRem.textContent = t(locale, UI_COPY.statRem);
  lblStatDefeated.textContent = t(locale, UI_COPY.statDefeated);
  lblStatPoints.textContent = t(locale, UI_COPY.statPoints);
  btnDoubleAd.textContent = t(locale, UI_COPY.doubleAdBtn);
  btnRetry.textContent = t(locale, UI_COPY.retryBtn);
  btnBackTitle.textContent = t(locale, UI_COPY.backTitleBtn);
  summaryDoubled.textContent = t(locale, UI_COPY.doubledTag);

  shopHeading.textContent = t(locale, UI_COPY.shopBtn);
  shopRunNote.textContent = t(locale, UI_COPY.shopRunNote);
  shopGlobalTitle.textContent = t(locale, UI_COPY.shopGlobalTitle);
  shopCharTitle.textContent = `${t(locale, UI_COPY.shopCharTitle)} — ${t(locale, activeChar.name)}`;
  shopCharDesc.textContent = t(locale, activeChar.desc);
  btnCloseShop.textContent = t(locale, UI_COPY.closeBtn);

  topPoints.textContent = `⭐ ${store.global.sleepPoints}`;
  shopPoints.textContent = `⭐ ${store.global.sleepPoints}`;

  if (store.global.bestScore > 0) {
    titleBest.hidden = false;
    titleBest.textContent = `${t(locale, UI_COPY.bestLabel)}: ${store.global.bestScore} · REM ${Math.round(store.global.bestRemSeconds)}s`;
  } else {
    titleBest.hidden = true;
  }

  btnModeSurvivor.classList.toggle('active', mode === 'survivor');
  btnModeDescent.classList.toggle('active', mode === 'descent');

  if (phase === 'levelup') renderLevelUpChoices();
  if (phase === 'summary' && summary) renderSummary();
  if (shopOpen) renderShop();
}

function syncScreens(): void {
  titleTopbar.hidden = phase !== 'title' || shopOpen;
  screenTitle.hidden = phase !== 'title' || shopOpen;
  screenShop.hidden = !shopOpen;
  hud.hidden = phase === 'title' || phase === 'summary';
  screenLevelUp.hidden = phase !== 'levelup';
  screenWake.hidden = phase !== 'wakePrompt';
  screenAd.hidden = phase !== 'ad';
  screenSummary.hidden = phase !== 'summary';
  playHint.hidden = phase !== 'playing';
  audio.setMusicScene(
    phase === 'title' || phase === 'summary'
      ? 'menu'
      : phase === 'playing'
        ? 'round'
        : phase === 'levelup'
          ? 'duck'
          : 'silent',
  );
}

function startRun(): void {
  audio.unlock();
  shopOpen = false;
  snoozeUsed = false;
  summary = null;
  controller = createController(mode);
  controller.startNewRun();
  input.reset();
  phase = 'playing';

  playHint.textContent =
    mode === 'survivor' ? t(locale, UI_COPY.hintSurvivor) : t(locale, UI_COPY.hintDescent);
  playHint.classList.remove('faded');
  if (hintFadeTimer !== null) window.clearTimeout(hintFadeTimer);
  hintFadeTimer = window.setTimeout(() => playHint.classList.add('faded'), 4200);

  syncScreens();
  updateHud();
}

function finishNight(won: boolean): void {
  const hudState = controller.getHudState();
  const bonuses = store.getRunBonuses(activeChar.id);
  const sc = BALANCE.score;
  const timePoints = Math.round(hudState.elapsedSec * sc.timePerSec);
  const clearPoints = Math.round(hudState.thoughtsCleared * sc.perClear);
  const winBonus = won ? sc.winBonus : 0;
  const basePoints = Math.round((timePoints + clearPoints + winBonus) * bonuses.pointMult);
  // More time in REM (calm + actively clearing thoughts) = significantly more Sleep Points!
  const remBonusPoints = Math.round(
    hudState.remSeconds * sc.remPerSec * bonuses.remBonusMult * bonuses.pointMult,
  );
  const totalPoints = Math.max(5, basePoints + remBonusPoints);

  const sleepScore = Math.min(
    100,
    Math.round(
      (hudState.elapsedSec / ROUND_DURATION_SEC) * 55 +
        Math.min(1, hudState.remSeconds / sc.remForFull) * 35 +
        (won ? 10 : 0),
    ),
  );
  const stars = sleepScore >= sc.stars3 ? 3 : sleepScore >= sc.stars2 ? 2 : 1;

  summary = {
    won,
    mode,
    elapsedSec: hudState.elapsedSec,
    remSeconds: hudState.remSeconds,
    thoughtsCleared: hudState.thoughtsCleared,
    basePoints,
    remBonusPoints,
    totalPoints,
    doubled: false,
    sleepScore,
    stars,
  };

  store.recordNightResult(activeChar.id, totalPoints, hudState.remSeconds, sleepScore, won);
  audio.updateAmbient(false, 0, 0);
  if (won) audio.playDawnWin();
  phase = 'summary';
  syncLocaleUI();
  renderSummary();
  syncScreens();
}

function renderSummary(): void {
  if (!summary) return;
  summaryEyebrow.textContent = summary.won
    ? t(locale, UI_COPY.winEyebrow)
    : t(locale, UI_COPY.loseEndEyebrow);
  summaryTitle.textContent = summary.won
    ? t(locale, UI_COPY.winTitle)
    : t(locale, UI_COPY.loseEndTitle);
  summaryStars.textContent = '★'.repeat(summary.stars) + '☆'.repeat(3 - summary.stars);
  valStatTime.textContent = formatClock(summary.elapsedSec);
  valStatRem.textContent = `${Math.round(summary.remSeconds)}s`;
  valStatDefeated.textContent = String(summary.thoughtsCleared);
  const remNote =
    summary.remBonusPoints > 0 ? ` (+${summary.remBonusPoints} REM)` : '';
  valStatPoints.textContent = `+${summary.totalPoints}${remNote}`;
  summaryDoubled.hidden = !summary.doubled;
  btnDoubleAd.hidden = summary.doubled;
}

function renderLevelUpChoices(): void {
  levelUpList.replaceChildren();
  currentChoices.forEach((choice) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-card';

    const icon = document.createElement('div');
    icon.className = 'choice-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.appendChild(habitIconNode(choice.habit.iconImg, choice.habit.icon, 32));

    const body = document.createElement('div');
    const head = document.createElement('div');
    head.className = 'choice-head';

    const name = document.createElement('strong');
    name.textContent = t(locale, choice.habit.name);

    const badge = document.createElement('span');
    badge.className = 'choice-badge';
    badge.textContent =
      choice.nextLevel === 1
        ? t(locale, UI_COPY.newBadge)
        : `${t(locale, UI_COPY.levelPrefix)}${choice.nextLevel}`;

    head.append(name, badge);

    const desc = document.createElement('div');
    desc.className = 'choice-desc';
    desc.textContent =
      choice.nextLevel === 1
        ? t(locale, choice.habit.desc)
        : t(locale, choice.habit.levelNote);

    body.append(head, desc);
    btn.append(icon, body);
    btn.addEventListener('click', () => {
      controller.applyHabit(choice.habit.id);
      const next = controller.getLevelUpChoices();
      if (next.length > 0) {
        currentChoices = next;
        renderLevelUpChoices();
      } else {
        phase = 'playing';
        input.reset();
        syncScreens();
      }
    });
    levelUpList.appendChild(btn);
  });
}

function openSimulatedAd(purpose: AdPurpose): void {
  adPurpose = purpose;
  adElapsed = 0;
  phase = 'ad';
  audio.updateAmbient(false, 0, 0);
  adDesc.textContent =
    purpose === 'snooze' ? t(locale, UI_COPY.adSnoozeDesc) : t(locale, UI_COPY.adDoubleDesc);
  btnAdClose.disabled = true;
  adProgressFill.style.width = '0%';
  btnAdClose.textContent = `${AD_DURATION_SEC}${t(locale, UI_COPY.adCloseWait)}`;
  syncScreens();
}

function finishSimulatedAd(): void {
  if (!adPurpose) return;
  const purpose = adPurpose;
  adPurpose = null;
  if (purpose === 'snooze') {
    snoozeUsed = true;
    controller.reviveAfterSnooze();
    phase = 'playing';
    input.reset();
    syncScreens();
  } else if (purpose === 'doublePoints' && summary && !summary.doubled) {
    store.grantBonusPoints(summary.totalPoints);
    summary.totalPoints *= 2;
    summary.doubled = true;
    phase = 'summary';
    syncLocaleUI();
    renderSummary();
    syncScreens();
  }
}

function renderShopGroup(container: HTMLElement, defs: UpgradeItemDef[]): void {
  container.replaceChildren();
  defs.forEach((def) => {
    const level = store.getUpgradeLevel(def, activeChar.id);
    const maxed = level >= def.maxLevel;
    const cost = store.getUpgradeCost(def, level);

    const row = document.createElement('div');
    row.className = 'shop-row';

    const icon = document.createElement('span');
    icon.className = 'shop-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = def.icon;

    const meta = document.createElement('div');
    meta.className = 'shop-meta';
    const title = document.createElement('strong');
    title.textContent = `${t(locale, def.name)} (${level}/${def.maxLevel})`;
    const desc = document.createElement('span');
    desc.textContent = t(locale, def.desc);
    meta.append(title, desc);

    const buy = document.createElement('button');
    buy.type = 'button';
    buy.className = 'buy-btn';
    buy.disabled = maxed || store.global.sleepPoints < cost;
    buy.textContent = maxed ? t(locale, UI_COPY.maxedBtn) : `⭐ ${cost}`;
    buy.addEventListener('click', () => {
      if (store.buyUpgrade(def, activeChar.id)) {
        audio.unlock();
        audio.playLevelUp();
        syncLocaleUI();
        renderShop();
      }
    });

    row.append(icon, meta, buy);
    container.appendChild(row);
  });
}

function renderShop(): void {
  shopPoints.textContent = `⭐ ${store.global.sleepPoints}`;
  renderShopGroup(shopGlobalList, GLOBAL_UPGRADE_DEFS);
  renderShopGroup(shopCharList, CHAR_UPGRADE_DEFS);
}

function updateHud(): void {
  const s = controller.getHudState();
  const ratio = Math.max(0, Math.min(1, s.hp / Math.max(1, s.maxHp)));
  hudHpText.textContent = String(s.hp);
  hudHpFill.style.transform = `scaleX(${ratio})`;
  hudHpFill.classList.toggle('warn', ratio <= 0.55 && ratio > 0.3);
  hudHpFill.classList.toggle('danger', ratio <= 0.3);

  hudClock.textContent = formatClock(s.elapsedSec);
  hudStage.textContent = stageText(s.sleepStage);
  hudStage.classList.toggle('rem', s.sleepStage === 'rem');
  hudStage.classList.toggle('awake', s.sleepStage === 'awake');

  hudLv.textContent = `Lv.${s.level}`;
  const xpPct = Math.max(0, Math.min(100, (s.xp / Math.max(1, s.xpToNext)) * 100));
  hudXpFill.style.width = `${xpPct}%`;

  const key = s.activeHabits.map((h) => `${h.id}${h.level}`).join(',');
  if (hudHabits.dataset.key !== key) {
    hudHabits.dataset.key = key;
    hudHabits.replaceChildren();
    s.activeHabits.forEach((h) => {
      const chip = document.createElement('span');
      chip.className = 'habit-chip';
      const def = HABIT_DEFS.find((d) => d.id === h.id);
      chip.append(habitIconNode(def?.iconImg, h.icon, 16), String(h.level));
      hudHabits.appendChild(chip);
    });
  }
}

function resizeCanvas(): void {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

function drawVirtualJoystick(): void {
  const st = input.getState();
  if (!st.active || phase !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const sx = canvas.width / Math.max(1, rect.width);
  const sy = canvas.height / Math.max(1, rect.height);

  ctx.save();
  ctx.strokeStyle = 'rgba(225, 232, 250, 0.34)';
  ctx.lineWidth = 3 * sx;
  ctx.beginPath();
  ctx.arc(st.originX * sx, st.originY * sy, 42 * sx, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(225, 232, 250, 0.45)';
  ctx.beginPath();
  ctx.arc(st.knobX * sx, st.knobY * sy, 18 * sx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

// Button wiring
btnLang.addEventListener('click', () => {
  locale = locale === 'zh-TW' ? 'en' : 'zh-TW';
  saveLocale(locale);
  syncLocaleUI();
});

const handleMute = () => {
  audio.unlock();
  audio.toggleMute();
  syncMuteUI();
};
btnMuteTitle.addEventListener('click', handleMute);
btnMuteHud.addEventListener('click', handleMute);

btnModeSurvivor.addEventListener('click', () => {
  mode = 'survivor';
  controller = createController(mode);
  syncLocaleUI();
});
btnModeDescent.addEventListener('click', () => {
  mode = 'descent';
  controller = createController(mode);
  syncLocaleUI();
});

btnStart.addEventListener('click', startRun);
btnRetry.addEventListener('click', startRun);
btnBackTitle.addEventListener('click', () => {
  phase = 'title';
  audio.updateAmbient(false, 0, 0);
  syncLocaleUI();
  syncScreens();
});

btnOpenShop.addEventListener('click', () => {
  shopOpen = true;
  renderShop();
  syncScreens();
});
btnCloseShop.addEventListener('click', () => {
  shopOpen = false;
  syncLocaleUI();
  syncScreens();
});

btnSnoozeAd.addEventListener('click', () => openSimulatedAd('snooze'));
btnSkipWake.addEventListener('click', () => finishNight(false));
btnDoubleAd.addEventListener('click', () => openSimulatedAd('doublePoints'));
btnAdClose.addEventListener('click', finishSimulatedAd);

// Resize observer
resizeCanvas();
new ResizeObserver(resizeCanvas).observe(canvas);
window.addEventListener('resize', resizeCanvas);

// Main loop
let last = performance.now();
let hudAcc = 0;

function loop(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (phase === 'playing') {
    const st = input.getState();
    controller.setInput(st.dx, st.dy, st.actionHeld, st.actionPressed);
    controller.step(dt);
    input.clearTransient();

    if (controller.triggerWon()) {
      finishNight(true);
    } else if (controller.triggerWakeUp()) {
      audio.playAlarm();
      audio.updateAmbient(false, 0, 0);
      if (!snoozeUsed) {
        phase = 'wakePrompt';
        syncScreens();
      } else {
        finishNight(false);
      }
    } else {
      const choices = controller.getLevelUpChoices();
      if (choices.length > 0) {
        currentChoices = choices;
        phase = 'levelup';
        audio.updateAmbient(false, 0, 0);
        renderLevelUpChoices();
        syncScreens();
      }
    }

    hudAcc += dt;
    if (hudAcc >= 0.08) {
      hudAcc = 0;
      updateHud();
    }
  } else if (phase === 'ad' && adPurpose) {
    adElapsed += dt;
    const pct = Math.min(100, (adElapsed / AD_DURATION_SEC) * 100);
    adProgressFill.style.width = `${pct}%`;
    const left = Math.max(0, Math.ceil(AD_DURATION_SEC - adElapsed));
    if (left <= 0) {
      btnAdClose.disabled = false;
      btnAdClose.textContent = t(locale, UI_COPY.adCloseReady);
    } else {
      btnAdClose.textContent = `${left}${t(locale, UI_COPY.adCloseWait)}`;
    }
  }

  controller.render(ctx, canvas.width, canvas.height);
  drawVirtualJoystick();

  requestAnimationFrame(loop);
}

syncMuteUI();
syncLocaleUI();
syncScreens();
requestAnimationFrame(loop);
