import type { ThoughtKind } from './types';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function lerpColor(hexA: string, hexB: string, t: number): string {
  const k = clamp01(t);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const bl = Math.round(ab + (bb - ab) * k);
  return `rgb(${r}, ${g}, ${bl})`;
}

// Preload animated 2-frame Nano Banana 3 pixel sprites (relative paths for base: './')
interface SpriteFrames {
  frames: HTMLImageElement[];
  ready: boolean[];
}

function loadPair(baseName: string, count = 2): SpriteFrames {
  const entry: SpriteFrames = { frames: [], ready: new Array(count).fill(false) };
  for (let i = 0; i < count; i += 1) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      entry.ready[i] = true;
    };
    img.src = `./assets/${baseName}_${i}.png`;
    entry.frames.push(img);
  }
  return entry;
}

const SPRITE_ASSETS: Record<'meeting' | 'mosquito' | 'scroll' | 'pillow' | 'sheep' | 'cringe', SpriteFrames> = {
  meeting: loadPair('meeting'),
  mosquito: loadPair('mosquito'),
  scroll: loadPair('scroll'),
  pillow: loadPair('pillow'),
  sheep: loadPair('sheep'),
  cringe: loadPair('cringe'),
};

function getReadyFrame(
  key: keyof typeof SPRITE_ASSETS,
  frameIdx: number,
): HTMLImageElement | null {
  const entry = SPRITE_ASSETS[key];
  const idx = frameIdx % entry.frames.length;
  if (entry.ready[idx]) return entry.frames[idx];
  if (entry.ready[0]) return entry.frames[0];
  return null;
}

// 6-frame sleepwalking cycle for 失眠上班族 (art faces left)
const SLEEPER_FRAMES = loadPair('sleeper', 6);

// Single-image sprites: furniture, items. Missing files fall back to code drawing.
const SINGLE_SPRITES = new Map<string, { img: HTMLImageElement; ready: boolean }>();
export function getSprite(name: string): HTMLImageElement | null {
  let entry = SINGLE_SPRITES.get(name);
  if (!entry) {
    const img = new Image();
    img.decoding = 'async';
    const created = { img, ready: false };
    img.onload = () => {
      created.ready = true;
    };
    img.src = `./assets/${name}.png`;
    SINGLE_SPRITES.set(name, created);
    entry = created;
  }
  return entry.ready ? entry.img : null;
}

/** Calm mono-tone → vivid chaos filter shared by all PNG sprites. */
export function applyChaosFilter(ctx: CanvasRenderingContext2D, chaos: number, satMin = 30, satRange = 90): void {
  if (!SUPPORTS_CANVAS_FILTER) return;
  const sat = Math.round(satMin + chaos * satRange);
  const bright = Math.round(94 + chaos * 14);
  ctx.filter = `saturate(${sat}%) brightness(${bright}%)`;
}

const SUPPORTS_CANVAS_FILTER =
  typeof document !== 'undefined' &&
  'filter' in (document.createElement('canvas').getContext('2d') || {});

/** Draw a crisp integer-aligned pixel matrix centered at (cx, cy). */
function drawMatrix(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  palette: Record<string, string>,
  cx: number,
  cy: number,
  px: number,
): void {
  const h = rows.length;
  const w = rows[0].length;
  const ox = Math.round(cx - (w * px) / 2);
  const oy = Math.round(cy - (h * px) / 2);
  for (let r = 0; r < h; r += 1) {
    const row = rows[r];
    for (let c = 0; c < w; c += 1) {
      const ch = row[c];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + c * px, oy + r * px, px, px);
    }
  }
}

const SLEEPER_SPRITE = [
  '..BBBB..',
  '.BMMMMB.',
  '.BSSSSB.',
  '.BSEEBS.',
  '.BSSSSB.',
  '.PPPPPP.',
  'PPWWWWPP',
  'PPWWWWPP',
  '.PP..PP.',
  '.BB..BB.',
];

const SHEEP_SPRITE = [
  '..WWWW..',
  '.WWWWWW.',
  'WWKKKKWW',
  'WWKWWKWW',
  '.WWWWWW.',
  '..K..K..',
];

const PILLOW_SPRITE = [
  'BWWWWWWB',
  'WCCCCCCW',
  'WCCWWCCW',
  'WCCCCCCW',
  'BWWWWWWB',
];

const MOSQUITO_A = [
  'W..KK..W',
  '.W.KK.W.',
  '..KRRK..',
  '...KK...',
  '..K..K..',
];

const MOSQUITO_B = [
  '...KK...',
  'WW.KK.WW',
  '..KRRK..',
  '...KK...',
  '.K....K.',
];

const MEETING_SPRITE = [
  '.RRRRRR.',
  'RWWWWWW.',
  'RWWKKWWR',
  'RWWKKWWR',
  'RWKKKKWR',
  'RWWKKWWR',
  'RWWWWWW.',
  '.RRRRRR.',
];

const CRINGE_SPRITE = [
  'Y..YY..Y',
  '.YYYYYY.',
  'YYKYYKYY',
  'YYYYYYYY',
  'YYKKKKYY',
  'Y.Y..Y.Y',
];

const SCROLL_SPRITE = [
  '.DDDDDD.',
  'DBBBBBBD',
  'DBWWWWBD',
  'DBBBBBBD',
  'DBCCCCBD',
  'DBWWWWBD',
  'DBBBBBBD',
  '.DDDDDD.',
];

export function drawSleeper(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  chaos: number,
  hurtFlash: boolean,
  bob: number,
  moving = false,
  faceRight = false,
  time = 0,
): void {
  // Nano Banana sleepwalk cycle: frame 2 (feet together) when standing still.
  const frameIdx = moving ? Math.floor(time * 9) % 6 : 2;
  const img = SLEEPER_FRAMES.ready[frameIdx] ? SLEEPER_FRAMES.frames[frameIdx] : null;
  if (img) {
    const h = 40;
    const w = Math.round((h * img.naturalWidth) / Math.max(1, img.naturalHeight));
    ctx.fillStyle = `rgba(0, 0, 0, ${0.3 - chaos * 0.08})`;
    ctx.fillRect(Math.round(x - 10), Math.round(y + 17), 20, 4);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y + (moving ? 0 : bob * 0.5)));
    if (faceRight) ctx.scale(-1, 1);
    if (SUPPORTS_CANVAS_FILTER) {
      ctx.filter = hurtFlash
        ? 'brightness(2.4) saturate(0)'
        : `saturate(${Math.round(70 + chaos * 70)}%) brightness(${Math.round(98 + chaos * 10)}%)`;
    }
    ctx.drawImage(img, -Math.round(w / 2), -Math.round(h / 2) - 2, w, h);
    ctx.restore();
    return;
  }

  const monoBg = '#2b2f40';
  const monoSkin = '#cfd5e6';
  const monoPj = '#6c748f';
  const monoTrim = '#e4e9f5';
  const palette: Record<string, string> = hurtFlash
    ? { B: '#fff', M: '#fff', S: '#fff', E: '#ff4d6d', P: '#fff', W: '#fff' }
    : {
        B: lerpColor(monoBg, '#1d1633', chaos),
        M: lerpColor('#7c86a6', '#ff5c8a', chaos),
        S: lerpColor(monoSkin, '#ffd8be', chaos),
        E: '#151821',
        P: lerpColor(monoPj, '#6a5acd', chaos),
        W: lerpColor(monoTrim, '#ffeaa7', chaos),
      };

  ctx.fillStyle = `rgba(0, 0, 0, ${0.32 - chaos * 0.08})`;
  ctx.fillRect(Math.round(x - 10), Math.round(y + 12), 20, 4);

  drawMatrix(ctx, SLEEPER_SPRITE, palette, x, y + bob, 3);
}

export function drawSheep(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  chaos: number,
): void {
  const frameIdx = Math.floor(performance.now() * 0.007 + x * 0.04) % 2;
  const img = getReadyFrame('sheep', frameIdx);
  if (img) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (SUPPORTS_CANVAS_FILTER) {
      const sat = Math.round(30 + chaos * 90);
      const bright = Math.round(94 + chaos * 14);
      ctx.filter = `saturate(${sat}%) brightness(${bright}%)`;
    }
    ctx.drawImage(img, Math.round(x - 14), Math.round(y - 14), 28, 28);
    ctx.restore();
    return;
  }
  drawMatrix(
    ctx,
    SHEEP_SPRITE,
    {
      W: lerpColor('#dfe5f2', '#fff8e8', chaos),
      K: lerpColor('#474d63', '#3b2f4d', chaos),
    },
    x,
    y,
    2.5,
  );
}

export function drawSpinningPillow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  chaos: number,
): void {
  const frameIdx = Math.floor(Math.abs(angle) * 1.4) % 2;
  const img = getReadyFrame('pillow', frameIdx);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (img) {
    ctx.imageSmoothingEnabled = false;
    if (SUPPORTS_CANVAS_FILTER) {
      const sat = Math.round(35 + chaos * 95);
      const bright = Math.round(96 + chaos * 18);
      ctx.filter = `saturate(${sat}%) brightness(${bright}%)`;
    }
    ctx.drawImage(img, -15, -15, 30, 30);
    ctx.filter = 'none';
  } else {
    drawMatrix(
      ctx,
      PILLOW_SPRITE,
      {
        B: lerpColor('#7d8db0', '#4cc9f0', chaos),
        W: lerpColor('#eef3ff', '#ffffff', chaos),
        C: lerpColor('#9fb7db', '#72efdd', chaos),
      },
      0,
      0,
      2.5,
    );
  }
  ctx.restore();
}

export function drawThought(
  ctx: CanvasRenderingContext2D,
  kind: ThoughtKind,
  x: number,
  y: number,
  chaos: number,
  time: number,
  hitFlash: number,
  chilled: number,
): void {
  if (hitFlash > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(x - 10), Math.round(y - 10), 20, 20);
    return;
  }

  // Calm mono-tone when peaceful -> bright vivid colors when chaotic!
  const vibe = clamp01(chaos * 1.15 + 0.08);
  const chillMix = chilled > 0 ? 0.65 : 0;

  if (kind === 'mosquito' || kind === 'meeting' || kind === 'scroll' || kind === 'cringe') {
    const fps = kind === 'mosquito' ? 16 : kind === 'cringe' ? 9 : kind === 'meeting' ? 7 : 5;
    const frameIdx = Math.floor(time * fps + (x * 0.05)) % 2;
    const img = getReadyFrame(kind, frameIdx);
    if (img) {
      const drawSize = kind === 'scroll' ? 38 : kind === 'cringe' ? 36 : kind === 'mosquito' ? 34 : 32;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (SUPPORTS_CANVAS_FILTER) {
        if (kind === 'scroll') {
          // Doom-scrolling phone always stays slightly brighter blue!
          const sat = Math.round(55 + vibe * 95);
          const bright = Math.round(92 + vibe * 28);
          ctx.filter = chilled > 0
            ? 'saturate(60%) hue-rotate(18deg) brightness(95%)'
            : `saturate(${sat}%) brightness(${bright}%)`;
        } else {
          const sat = Math.round(18 + vibe * 135);
          const bright = Math.round(86 + vibe * 30);
          ctx.filter = chilled > 0
            ? 'saturate(45%) hue-rotate(155deg) brightness(102%)'
            : `saturate(${sat}%) brightness(${bright}%)`;
        }
      }
      ctx.drawImage(
        img,
        Math.round(x - drawSize / 2),
        Math.round(y - drawSize / 2),
        drawSize,
        drawSize,
      );
      ctx.restore();
      return;
    }
  }

  // Procedural fallback (used for cringe + before PNGs finish loading)
  if (kind === 'mosquito') {
    const sprite = Math.floor(time * 22 + x) % 2 === 0 ? MOSQUITO_A : MOSQUITO_B;
    drawMatrix(
      ctx,
      sprite,
      {
        W: lerpColor('#8b93a8', '#e0fbfc', vibe),
        K: lerpColor('#2d3140', '#1f1126', vibe),
        R: lerpColor('#9aa3bd', '#ff4d6d', vibe),
      },
      x,
      y,
      2.6,
    );
  } else if (kind === 'meeting') {
    drawMatrix(
      ctx,
      MEETING_SPRITE,
      {
        R: chillMix > 0 ? '#72efdd' : lerpColor('#788099', '#ff595e', vibe),
        W: lerpColor('#c7cede', '#ffffff', vibe),
        K: lerpColor('#2b3040', '#2b193d', vibe),
      },
      x,
      y,
      2.6,
    );
  } else if (kind === 'cringe') {
    const pulse = Math.sin(time * 14 + y * 0.2) * 0.5 + 0.5;
    drawMatrix(
      ctx,
      CRINGE_SPRITE,
      {
        Y: chillMix > 0 ? '#72efdd' : lerpColor('#9fa7bf', pulse > 0.5 ? '#ffbe0b' : '#ff006e', vibe),
        K: '#1b1126',
      },
      x,
      y,
      3,
    );
  } else {
    drawMatrix(
      ctx,
      SCROLL_SPRITE,
      {
        D: '#1d2233',
        B: lerpColor('#6387c4', '#00bbf9', vibe),
        W: '#e8f7ff',
        C: lerpColor('#8ab0de', '#f15bb5', vibe),
      },
      x,
      y,
      2.6,
    );
  }
}
