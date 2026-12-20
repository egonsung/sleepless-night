/**
 * Headless environment for the balance simulator.
 * Imported FIRST so these stubs exist before the game modules load.
 */
declare const process: { argv: string[] };

// pixelSprites.ts preloads PNGs at import time; Node has no Image.
(globalThis as Record<string, unknown>).Image = class {
  decoding = '';
  onload: (() => void) | null = null;
  set src(_value: string) {}
};

// Seeded Math.random so runs are reproducible: `npm run sim -- --seed 7`
const seedArg = process.argv.indexOf('--seed');
const seed = seedArg >= 0 ? Number(process.argv[seedArg + 1]) || 1 : 20261220;
let state = seed >>> 0;
Math.random = () => {
  // mulberry32
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const SIM_SEED = seed;
