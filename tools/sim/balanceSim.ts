/**
 * 失眠夜 數值模擬器 (Balance simulator)
 * ------------------------------------------------------------
 * Plays many Survivor-mode nights headlessly with three bot styles and
 * checks the results against the target difficulty curve.
 *
 *   npm run sim                 # 40 nights per bot, default seed
 *   npm run sim -- 100          # 100 nights per bot
 *   npm run sim -- 40 --seed 7  # different (but reproducible) randomness
 *
 * Tune numbers in src/game/balance.ts, then re-run this.
 * Bots are not humans: real players land between 「只會逃跑」 and 「一般玩家」.
 */
import { SIM_SEED } from './simEnv';
import type { SleepAudio } from '../../src/game/audio';
import { BALANCE } from '../../src/game/balance';
import type { RunBonuses } from '../../src/game/storage';
import { SurvivorMode } from '../../src/game/survivorMode';
import { CHARACTERS, ROUND_DURATION_SEC } from '../../src/game/types';

declare const process: { argv: string[]; exitCode?: number };

type Policy = 'idle' | 'flee' | 'player';

const POLICY_LABEL: Record<Policy, string> = {
  idle: '放著不動 Idle',
  flee: '只會逃跑 Flee',
  player: '一般玩家 Player',
};

/** Pass/warn targets for each bot. Edit these if the design intent changes. */
const TARGETS = {
  idle: { maxWinRate: 0.35 },
  flee: { minWinRate: 0.3, maxWinRate: 0.75, maxThreeStarRate: 0.5 },
  player: { minWinRate: 0.8, minLevelUps: 6, maxLevelUps: 9, minThreeStarRate: 0.7 },
};

const silentAudio = new Proxy({}, { get: () => () => {} }) as unknown as SleepAudio;
const noBonuses = (): RunBonuses => ({
  bonusMaxHp: 0,
  damageTakenMult: 1,
  xpGainMult: 1,
  pointMult: 1,
  moveSpeedMult: 1,
  cooldownMult: 1,
  remBonusMult: 1,
});

/* eslint-disable @typescript-eslint/no-explicit-any */
// The bots read SurvivorMode's private state (enemies, orbs, props) directly.
function decide(m: any, policy: Policy, t: number): [number, number] {
  if (policy === 'idle') return [0, 0];

  // Repulsion from nearby thoughts (closer = stronger, boss counts triple)
  let fx = 0;
  let fy = 0;
  let closest = 1e9;
  for (const e of m.enemies) {
    const dx = m.px - e.x;
    const dy = m.py - e.y;
    const d = Math.max(8, Math.hypot(dx, dy));
    closest = Math.min(closest, d - e.r);
    if (d < 170) {
      const w = e.boss ? 3 : 1;
      fx += (w * dx) / (d * d);
      fy += (w * dy) / (d * d);
    }
  }
  const fl = Math.hypot(fx, fy);
  if (policy === 'flee') return fl > 0.0002 ? [fx / fl, fy / fl] : [0, 0];

  // Player: dodge when something is close, otherwise go for orbs / items / lit lamps
  if (closest < 44 && fl > 0) return [fx / fl, fy / fl];
  const targets = [
    ...m.orbs.map((o: any) => ({ x: o.x, y: o.y, w: 1 })),
    ...m.world.items.map((i: any) => ({ x: i.x, y: i.y, w: 0.5 })),
    ...m.nearProps
      .filter((p: any) => p.kind === 'lamp' && p.cooldown <= 0)
      .map((p: any) => ({ x: p.x, y: p.y, w: 0.7 })),
  ];
  let tx = 0;
  let ty = 0;
  let best = 1e9;
  for (const o of targets) {
    const d = Math.hypot(o.x - m.px, o.y - m.py) * o.w;
    if (d < best) {
      best = d;
      tx = o.x - m.px;
      ty = o.y - m.py;
    }
  }
  let mx = 0;
  let my = 0;
  if (best < 200) {
    const l = Math.hypot(tx, ty) || 1;
    mx = tx / l;
    my = ty / l;
  }
  if (fl > 0) {
    const k = Math.min(1.2, 60 / closest);
    mx += (fx / fl) * k;
    my += (fy / fl) * k;
  }
  const l = Math.hypot(mx, my);
  return l > 0.05 ? [mx / l, my / l] : [Math.cos(t * 0.7), Math.sin(t * 0.7)];
}

interface NightResult {
  won: boolean;
  wakeAt: number;
  levelUps: number;
  rem: number;
  cleared: number;
  stars: number;
  lamps: number;
  items: number;
  hpAt3am: number;
}

/** One sample per second of a night, used by --trace to draw the flow curve. */
interface TraceSample {
  sec: number;
  calm: number;
  enemies: number;
  near: number;
  level: number;
}

function playNight(policy: Policy, trace?: TraceSample[]): NightResult {
  const m: any = new SurvivorMode(CHARACTERS[0], noBonuses, silentAudio);
  let lamps = 0;
  let items = 0;
  const lampBlast = m.lampBlast.bind(m);
  m.lampBlast = (x: number, y: number) => {
    lamps += 1;
    lampBlast(x, y);
  };
  const applyItem = m.applyItem.bind(m);
  m.applyItem = (k: string) => {
    items += 1;
    applyItem(k);
  };

  const dt = 1 / 60;
  let t = 0;
  let levelUps = 0;
  let wakeAt = -1;
  let hpAt3am = -1;
  const threeAm = BALANCE.events[0]?.at ?? 45;

  while (t < ROUND_DURATION_SEC + 2) {
    const [dx, dy] = decide(m, policy, t);
    m.setInput(dx, dy);
    m.step(dt);
    t += dt;
    const choices = m.getLevelUpChoices();
    if (choices.length > 0) {
      levelUps += 1;
      m.applyHabit(choices[Math.floor(Math.random() * choices.length)].habit.id);
    }
    if (hpAt3am < 0 && t >= threeAm) hpAt3am = Math.round((m.hp / m.maxHp) * 100);
    if (trace && Math.floor(t) > Math.floor(t - dt)) {
      const near = m.enemies.filter((e: any) => Math.hypot(e.x - m.px, e.y - m.py) < 120).length;
      trace.push({ sec: Math.floor(t), calm: m.hp / m.maxHp, enemies: m.enemies.length, near, level: m.level });
    }
    if (m.triggerWakeUp()) {
      wakeAt = t;
      break;
    }
    if (m.triggerWon()) break;
  }

  const hud = m.getHudState();
  const won = wakeAt < 0;
  const elapsed = Math.min(ROUND_DURATION_SEC, t);
  const sc = BALANCE.score;
  const score = Math.min(
    100,
    Math.round(
      (elapsed / ROUND_DURATION_SEC) * 55 + Math.min(1, hud.remSeconds / sc.remForFull) * 35 + (won ? 10 : 0),
    ),
  );
  const stars = score >= sc.stars3 ? 3 : score >= sc.stars2 ? 2 : 1;
  return { won, wakeAt, levelUps, rem: hud.remSeconds, cleared: hud.thoughtsCleared, stars, lamps, items, hpAt3am };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function clockAt(sec: number): string {
  const min = 23 * 60 + (sec / ROUND_DURATION_SEC) * 480;
  const h24 = Math.floor(min / 60) % 24;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(Math.floor(min % 60)).padStart(2, '0')}${h24 >= 12 && h24 < 24 ? 'PM' : 'AM'}`;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const pct = (x: number) => `${Math.round(x * 100)}%`;

const countArg = process.argv.slice(2).find((a) => /^\d+$/.test(a));
const N = countArg ? Number(countArg) : 40;

console.log(`\n失眠夜 balance sim · ${N} nights per bot · seed ${SIM_SEED}\n`);
let warnings = 0;
const check = (ok: boolean, text: string) => {
  if (!ok) warnings += 1;
  return `${ok ? '✓' : '⚠'} ${text}`;
};

// --trace <file>: per-second averages of the player bot, for the design doc's flow curve.
// Recorded from the same nights the summary reports, so the chart and the numbers agree.
const traceIdx = process.argv.indexOf('--trace');
const traceFile = traceIdx > 0 ? process.argv[traceIdx + 1] : undefined;
const traces: TraceSample[][] = [];

for (const policy of ['idle', 'flee', 'player'] as Policy[]) {
  const runs = Array.from({ length: N }, () => {
    const tr: TraceSample[] | undefined = traceFile && policy === 'player' ? [] : undefined;
    const r = playNight(policy, tr);
    if (tr) traces.push(tr);
    return r;
  });
  const winRate = runs.filter((r) => r.won).length / N;
  const wakes = runs.filter((r) => !r.won).map((r) => r.wakeAt);
  const stars = [1, 2, 3].map((s) => runs.filter((r) => r.stars === s).length);
  const threeStar = stars[2] / N;
  const lvUps = avg(runs.map((r) => r.levelUps));

  console.log(`■ ${POLICY_LABEL[policy]}`);
  console.log(
    `  survive ${pct(winRate)}` +
      ` · median wake ${wakes.length ? `${Math.round(median(wakes))}s (${clockAt(median(wakes))})` : '—'}` +
      ` · level-ups ${lvUps.toFixed(1)}` +
      ` · REM ${avg(runs.map((r) => r.rem)).toFixed(0)}s` +
      ` · cleared ${avg(runs.map((r) => r.cleared)).toFixed(0)}`,
  );
  console.log(
    `  stars 1★/2★/3★ = ${stars.join('/')}` +
      ` · Calm at 3 AM ${avg(runs.filter((r) => r.hpAt3am >= 0).map((r) => r.hpAt3am)).toFixed(0)}%` +
      ` · lamps ${avg(runs.map((r) => r.lamps)).toFixed(1)} · items ${avg(runs.map((r) => r.items)).toFixed(1)}`,
  );

  const lines: string[] = [];
  if (policy === 'idle') {
    lines.push(check(winRate <= TARGETS.idle.maxWinRate, `idle survive ≤ ${pct(TARGETS.idle.maxWinRate)}`));
  } else if (policy === 'flee') {
    const t = TARGETS.flee;
    lines.push(check(winRate >= t.minWinRate && winRate <= t.maxWinRate, `flee survive ${pct(t.minWinRate)}–${pct(t.maxWinRate)}`));
    lines.push(check(threeStar <= t.maxThreeStarRate, `flee 3★ ≤ ${pct(t.maxThreeStarRate)}`));
  } else {
    const t = TARGETS.player;
    lines.push(check(winRate >= t.minWinRate, `player survive ≥ ${pct(t.minWinRate)}`));
    lines.push(check(lvUps >= t.minLevelUps && lvUps <= t.maxLevelUps, `player level-ups ${t.minLevelUps}–${t.maxLevelUps} (fits a 2-min video)`));
    lines.push(check(threeStar >= t.minThreeStarRate, `player 3★ ≥ ${pct(t.minThreeStarRate)}`));
  }
  console.log(`  ${lines.join('   ')}\n`);
}

console.log(warnings === 0 ? 'All targets met.\n' : `${warnings} target(s) missed. Tune src/game/balance.ts and re-run.\n`);

if (traceFile) {
  const rows = [];
  for (let sec = 1; sec <= ROUND_DURATION_SEC; sec += 1) {
    const at = traces.map((tr) => tr.find((x) => x.sec === sec)).filter((x): x is TraceSample => !!x);
    rows.push({
      sec,
      awake: at.length / N,
      calm: avg(at.map((x) => x.calm)),
      enemies: avg(at.map((x) => x.enemies)),
      near: avg(at.map((x) => x.near)),
      level: avg(at.map((x) => x.level)),
    });
  }
  const { writeFileSync } = await import('node:fs');
  writeFileSync(traceFile, JSON.stringify({ seed: SIM_SEED, nights: N, events: BALANCE.events.map((e) => e.at), rows }, null, 1));
  console.log(`trace written to ${traceFile}`);
}
