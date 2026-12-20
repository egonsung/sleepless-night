import { BALANCE } from './balance';
import { applyChaosFilter, getSprite, lerpColor } from './pixelSprites';

/**
 * 夢境家具 (Dream furniture)
 * Bedroom furniture floats in an endless dream space, generated chunk by chunk.
 *  - Blockades: wardrobe / bookshelf / nightstand. Solid for the sleeper and
 *    walking thoughts; mosquitoes fly over them.
 *  - Interactions: desk lamp (walk into it → lights off → calming blast, then
 *    recharges) and floating bed (stand on it to regain Calm).
 *  - Items: warm milk (heal), eye mask (brief invulnerability), duvet (pulls in
 *    every sleepiness orb).
 */

export type PropKind = 'wardrobe' | 'bookshelf' | 'nightstand' | 'lamp' | 'bed';
export type ItemKind = 'milk' | 'mask' | 'duvet';

export interface DreamProp {
  id: number;
  kind: PropKind;
  /** Center position (collider is axis-aligned box w × h). */
  x: number;
  y: number;
  w: number;
  h: number;
  solid: boolean;
  phase: number;
  cooldown: number;
}

export interface DreamItem {
  kind: ItemKind;
  x: number;
  y: number;
  life: number;
  phase: number;
}

/**
 * w × h is the collider / trigger zone (the prop's footprint).
 * `sprite` art (isometric Nano Banana PNG) is drawn `drawW` wide, bottom-aligned
 * to the footprint, so tall furniture rises above its collider.
 * Props without a loaded sprite use the code-drawn fallback at w × h.
 */
const PROP_SIZES: Record<PropKind, { w: number; h: number; solid: boolean; sprite?: string; drawW?: number }> = {
  wardrobe: { w: 40, h: 40, solid: true, sprite: 'prop_wardrobe', drawW: 48 },
  bookshelf: { w: 42, h: 42, solid: true, sprite: 'prop_bookshelf', drawW: 50 },
  nightstand: { w: 30, h: 26, solid: true, sprite: 'prop_nightstand', drawW: 38 },
  // Lamp swaps to prop_lamp_off while recharging (see renderProps)
  lamp: { w: 22, h: 34, solid: false, sprite: 'prop_lamp_on', drawW: 22 },
  bed: { w: 70, h: 48, solid: false, sprite: 'prop_bed', drawW: 82 },
};

const ITEM_SPRITES: Record<ItemKind, string> = {
  milk: 'item_milk',
  mask: 'item_mask',
  duvet: 'item_duvet',
};

const PROP_WEIGHTS: Array<[PropKind, number]> = [
  ['wardrobe', 0.2],
  ['bookshelf', 0.2],
  ['nightstand', 0.18],
  ['lamp', 0.24],
  ['bed', 0.18],
];

export const ITEM_LABELS: Record<ItemKind, { 'zh-TW': string; en: string }> = {
  milk: { 'zh-TW': '溫牛奶・平靜回復', en: 'Warm Milk · Calm restored' },
  mask: { 'zh-TW': '眼罩・暫時無敵', en: 'Eye Mask · Invulnerable' },
  duvet: { 'zh-TW': '羽絨被・吸取所有睡意', en: 'Duvet · All orbs pulled in' },
};

for (const spec of Object.values(PROP_SIZES)) if (spec.sprite) getSprite(spec.sprite);
getSprite('prop_lamp_off');
for (const name of Object.values(ITEM_SPRITES)) getSprite(name);

/** Deterministic 0..1 hash for chunk generation. */
function hash01(ix: number, iy: number, seed: number, salt: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 2147483647 + salt * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

export class DreamWorld {
  private chunks = new Map<string, DreamProp[]>();
  private seed = 1;
  private nextId = 1;
  items: DreamItem[] = [];

  reset(seed: number): void {
    this.chunks.clear();
    this.items = [];
    this.seed = seed;
    this.nextId = 1;
  }

  /** Make sure every chunk around (px, py) exists, and drop far-away ones. */
  ensureAround(px: number, py: number): void {
    const size = BALANCE.dream.chunkSize;
    const cx = Math.floor(px / size);
    const cy = Math.floor(py / size);
    for (let ix = cx - 2; ix <= cx + 2; ix += 1) {
      for (let iy = cy - 2; iy <= cy + 2; iy += 1) {
        const key = `${ix},${iy}`;
        if (!this.chunks.has(key)) this.chunks.set(key, this.generateChunk(ix, iy));
      }
    }
    if (this.chunks.size > 64) {
      for (const key of this.chunks.keys()) {
        const [ix, iy] = key.split(',').map(Number);
        if (Math.abs(ix - cx) > 3 || Math.abs(iy - cy) > 3) this.chunks.delete(key);
      }
    }
  }

  private generateChunk(ix: number, iy: number): DreamProp[] {
    const size = BALANCE.dream.chunkSize;
    const props: DreamProp[] = [];
    const roll = hash01(ix, iy, this.seed, 1);
    const count = roll < 0.3 ? 0 : roll < 0.78 ? 1 : 2;
    for (let n = 0; n < count; n += 1) {
      const kRoll = hash01(ix, iy, this.seed, 10 + n);
      let acc = 0;
      let kind: PropKind = 'nightstand';
      for (const [k, w] of PROP_WEIGHTS) {
        acc += w;
        if (kRoll < acc) {
          kind = k;
          break;
        }
      }
      const dims = PROP_SIZES[kind];
      const margin = 50;
      const x = ix * size + margin + hash01(ix, iy, this.seed, 20 + n) * (size - margin * 2);
      const y = iy * size + margin + hash01(ix, iy, this.seed, 30 + n) * (size - margin * 2);
      if (Math.hypot(x, y) < BALANCE.dream.safeRadius) continue;
      if (props.some((p) => Math.abs(p.x - x) < (p.w + dims.w) / 2 + 30 && Math.abs(p.y - y) < (p.h + dims.h) / 2 + 30)) continue;
      props.push({
        id: this.nextId++,
        kind,
        x,
        y,
        w: dims.w,
        h: dims.h,
        solid: dims.solid,
        phase: hash01(ix, iy, this.seed, 40 + n) * Math.PI * 2,
        cooldown: 0,
      });
    }
    return props;
  }

  /** All props within `range` of (px, py). */
  propsNear(px: number, py: number, range: number): DreamProp[] {
    const out: DreamProp[] = [];
    for (const list of this.chunks.values()) {
      for (const p of list) {
        if (Math.abs(p.x - px) < range + p.w && Math.abs(p.y - py) < range + p.h) out.push(p);
      }
    }
    return out;
  }

  /** Push a circle out of any solid prop. Returns the corrected position. */
  resolveCircle(x: number, y: number, r: number, nearby: DreamProp[]): { x: number; y: number } {
    let nx = x;
    let ny = y;
    for (const p of nearby) {
      if (!p.solid) continue;
      const hw = p.w / 2;
      const hh = p.h / 2;
      const qx = Math.max(p.x - hw, Math.min(nx, p.x + hw));
      const qy = Math.max(p.y - hh, Math.min(ny, p.y + hh));
      const dx = nx - qx;
      const dy = ny - qy;
      const d = Math.hypot(dx, dy);
      if (d < r) {
        if (d > 0.001) {
          nx = qx + (dx / d) * r;
          ny = qy + (dy / d) * r;
        } else {
          // Center is inside the box: push out along the shallowest axis.
          const left = nx - (p.x - hw);
          const right = p.x + hw - nx;
          const top = ny - (p.y - hh);
          const bottom = p.y + hh - ny;
          const m = Math.min(left, right, top, bottom);
          if (m === left) nx = p.x - hw - r;
          else if (m === right) nx = p.x + hw + r;
          else if (m === top) ny = p.y - hh - r;
          else ny = p.y + hh + r;
        }
      }
    }
    return { x: nx, y: ny };
  }

  update(dt: number): void {
    for (const list of this.chunks.values()) {
      for (const p of list) {
        p.phase += dt;
        if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
      }
    }
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const it = this.items[i];
      it.life -= dt;
      it.phase += dt;
      if (it.life <= 0) this.items.splice(i, 1);
    }
  }

  dropItem(kind: ItemKind, x: number, y: number): void {
    if (this.items.length >= BALANCE.dream.maxItems) this.items.shift();
    this.items.push({ kind, x, y, life: BALANCE.dream.itemLifeSec, phase: Math.random() * 6 });
  }

  // ---------- Rendering (world space; caller has translated the camera) ----------

  renderProps(ctx: CanvasRenderingContext2D, props: DreamProp[], chaos: number, time: number): void {
    for (const p of props) {
      const bob = Math.round(Math.sin(p.phase * 1.3) * 3);
      const x = Math.round(p.x - p.w / 2);
      const y = Math.round(p.y - p.h / 2) + bob;

      // Soft dream shadow, detached from the floating prop
      ctx.fillStyle = `rgba(0, 0, 0, ${0.22 - chaos * 0.06})`;
      ctx.fillRect(x + 4, Math.round(p.y + p.h / 2) + 6, p.w - 8, 4);

      const spec = PROP_SIZES[p.kind];
      const lampLit = p.kind === 'lamp' && p.cooldown <= 0;
      const spriteName = p.kind === 'lamp' && !lampLit ? 'prop_lamp_off' : spec.sprite;
      const img = spriteName ? getSprite(spriteName) : null;
      if (img && spec.drawW) {
        const dw = spec.drawW;
        const dh = Math.round((dw * img.naturalHeight) / Math.max(1, img.naturalWidth));
        const bottom = Math.round(p.y + p.h / 2) + 2 + bob;
        if (p.kind === 'bed') {
          const pulse = 0.1 + Math.sin(time * 2 + p.phase) * 0.04;
          ctx.fillStyle = `rgba(185, 205, 255, ${pulse})`;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 4, p.w / 2 + 10, p.h / 2 + 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (lampLit) {
          const glow = 0.16 + Math.sin(time * 3 + p.phase) * 0.05;
          ctx.fillStyle = `rgba(255, 214, 140, ${glow})`;
          ctx.beginPath();
          ctx.arc(p.x, bottom - dh + 10, 30, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (p.kind === 'lamp' && !lampLit) {
          // Unlit and recharging: dimmer, so a ready lamp stands out
          ctx.globalAlpha = 0.8;
        }
        applyChaosFilter(ctx, chaos, 45, 85);
        ctx.drawImage(img, Math.round(p.x - dw / 2), bottom - dh, dw, dh);
        ctx.restore();
        if (p.kind === 'bed') {
          const zy = Math.round(bottom - dh - 4 - ((time * 10 + p.phase * 7) % 14));
          ctx.fillStyle = 'rgba(220, 228, 250, 0.55)';
          ctx.font = '700 10px monospace';
          ctx.fillText('z', Math.round(p.x + dw / 2 - 12), zy);
        }
        if (p.kind === 'lamp' && !lampLit) this.drawLampRecharge(ctx, p, bottom);
        continue;
      }

      if (p.kind === 'bed') {
        this.drawBed(ctx, p, x, y, chaos, time);
      } else if (p.kind === 'lamp') {
        this.drawLamp(ctx, p, x, y, chaos, time);
      } else {
        this.drawCabinet(ctx, p, x, y, chaos);
      }
    }
  }

  private drawCabinet(ctx: CanvasRenderingContext2D, p: DreamProp, x: number, y: number, c: number): void {
    const body = lerpColor('#3a3f55', '#7b3f9e', c * 0.8);
    const edge = lerpColor('#565d7a', '#f15bb5', c * 0.7);
    const dark = lerpColor('#272a3a', '#3a1450', c * 0.7);
    const knob = lerpColor('#aab3cf', '#ffd166', c);
    ctx.fillStyle = edge;
    ctx.fillRect(x, y, p.w, p.h);
    ctx.fillStyle = body;
    ctx.fillRect(x + 2, y + 2, p.w - 4, p.h - 4);
    ctx.fillStyle = dark;
    if (p.kind === 'wardrobe') {
      ctx.fillRect(x + Math.floor(p.w / 2) - 1, y + 4, 2, p.h - 8);
      ctx.fillRect(x + 2, y + p.h - 8, p.w - 4, 2);
      ctx.fillStyle = knob;
      ctx.fillRect(x + Math.floor(p.w / 2) - 5, y + Math.floor(p.h / 2), 2, 4);
      ctx.fillRect(x + Math.floor(p.w / 2) + 3, y + Math.floor(p.h / 2), 2, 4);
    } else if (p.kind === 'bookshelf') {
      const shelfH = Math.floor((p.h - 4) / 2);
      ctx.fillRect(x + 2, y + 2 + shelfH, p.w - 4, 2);
      const books = ['#8d99ae', '#6c7a96', '#a3aac4', '#59627d'];
      const booksChaos = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4'];
      for (let row = 0; row < 2; row += 1) {
        let bx = x + 5;
        let i = row * 3;
        while (bx < x + p.w - 8) {
          const bw = 4 + (i % 3);
          ctx.fillStyle = lerpColor(books[i % 4], booksChaos[i % 4], c);
          ctx.fillRect(bx, y + 4 + row * (shelfH + 2), bw, shelfH - 4);
          bx += bw + 1;
          i += 1;
        }
      }
    } else {
      ctx.fillRect(x + 2, y + Math.floor(p.h / 2), p.w - 4, 2);
      ctx.fillStyle = knob;
      ctx.fillRect(x + Math.floor(p.w / 2) - 1, y + 6, 3, 2);
      ctx.fillRect(x + Math.floor(p.w / 2) - 1, y + Math.floor(p.h / 2) + 5, 3, 2);
    }
  }

  private drawLamp(ctx: CanvasRenderingContext2D, p: DreamProp, x: number, y: number, c: number, time: number): void {
    const lit = p.cooldown <= 0;
    if (lit) {
      const glow = 0.16 + Math.sin(time * 3 + p.phase) * 0.05;
      ctx.fillStyle = `rgba(255, 214, 140, ${glow})`;
      ctx.beginPath();
      ctx.arc(p.x, y + 10, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    const shade = lit ? lerpColor('#f2dcae', '#ffd166', c) : lerpColor('#4a5068', '#5a2a6e', c);
    ctx.fillStyle = shade;
    ctx.fillRect(x + 2, y, p.w - 4, 4);
    ctx.fillRect(x, y + 4, p.w, 10);
    ctx.fillStyle = lerpColor('#6b7391', '#c77dff', c);
    ctx.fillRect(x + Math.floor(p.w / 2) - 1, y + 14, 3, p.h - 20);
    ctx.fillRect(x + 4, y + p.h - 6, p.w - 8, 4);
    if (!lit) {
      // Recharge bar under the lamp
      const k = 1 - p.cooldown / BALANCE.dream.lamp.cooldownSec;
      ctx.fillStyle = 'rgba(200, 210, 235, 0.25)';
      ctx.fillRect(x, y + p.h + 2, p.w, 2);
      ctx.fillStyle = 'rgba(255, 214, 140, 0.8)';
      ctx.fillRect(x, y + p.h + 2, Math.round(p.w * k), 2);
    }
  }

  private drawLampRecharge(ctx: CanvasRenderingContext2D, p: DreamProp, bottom: number): void {
    const k = 1 - p.cooldown / BALANCE.dream.lamp.cooldownSec;
    const w = 24;
    const x = Math.round(p.x - w / 2);
    ctx.fillStyle = 'rgba(200, 210, 235, 0.25)';
    ctx.fillRect(x, bottom + 3, w, 2);
    ctx.fillStyle = 'rgba(255, 214, 140, 0.8)';
    ctx.fillRect(x, bottom + 3, Math.round(w * k), 2);
  }

  private drawBed(ctx: CanvasRenderingContext2D, p: DreamProp, x: number, y: number, c: number, time: number): void {
    const pulse = 0.1 + Math.sin(time * 2 + p.phase) * 0.04;
    ctx.fillStyle = `rgba(185, 205, 255, ${pulse})`;
    ctx.fillRect(x - 6, y - 6, p.w + 12, p.h + 12);
    ctx.fillStyle = lerpColor('#4d5470', '#6a3d9a', c * 0.8); // frame
    ctx.fillRect(x, y, p.w, p.h);
    ctx.fillStyle = lerpColor('#8892b0', '#ff8fab', c * 0.8); // blanket
    ctx.fillRect(x + 2, y + 14, p.w - 4, p.h - 16);
    ctx.fillStyle = lerpColor('#a6aecb', '#ffc8dd', c * 0.8); // blanket fold
    ctx.fillRect(x + 2, y + 14, p.w - 4, 4);
    ctx.fillStyle = lerpColor('#dfe5f2', '#ffffff', c); // pillow
    ctx.fillRect(x + 6, y + 3, 22, 9);
    ctx.fillRect(x + p.w - 28, y + 3, 22, 9);
    // Drifting Z
    const zy = Math.round(y - 8 - ((time * 10 + p.phase * 7) % 14));
    ctx.fillStyle = 'rgba(220, 228, 250, 0.5)';
    ctx.font = '700 10px monospace';
    ctx.fillText('z', x + p.w - 10, zy);
  }

  renderItems(ctx: CanvasRenderingContext2D, chaos: number): void {
    for (const it of this.items) {
      const bob = Math.round(Math.sin(it.phase * 4) * 2);
      const blink = it.life < 4 && Math.floor(it.life * 6) % 2 === 0;
      if (blink) continue;
      const x = Math.round(it.x);
      const y = Math.round(it.y) + bob;
      ctx.fillStyle = `rgba(255, 236, 170, ${0.18 + Math.sin(it.phase * 5) * 0.06})`;
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fill();
      const img = getSprite(ITEM_SPRITES[it.kind]);
      if (img) {
        const size = 26;
        const k = size / Math.max(img.naturalWidth, img.naturalHeight);
        const dw = Math.round(img.naturalWidth * k);
        const dh = Math.round(img.naturalHeight * k);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        applyChaosFilter(ctx, chaos, 60, 70);
        ctx.drawImage(img, x - Math.round(dw / 2), y - Math.round(dh / 2), dw, dh);
        ctx.restore();
        continue;
      }
      if (it.kind === 'milk') {
        ctx.fillStyle = lerpColor('#d8dceb', '#ffffff', chaos);
        ctx.fillRect(x - 5, y - 6, 10, 12);
        ctx.fillStyle = lerpColor('#8f9bbd', '#9bf6ff', chaos);
        ctx.fillRect(x - 5, y - 8, 10, 2);
        ctx.fillRect(x + 5, y - 3, 3, 5);
      } else if (it.kind === 'mask') {
        ctx.fillStyle = lerpColor('#6c7aa0', '#b5179e', chaos);
        ctx.fillRect(x - 9, y - 3, 18, 7);
        ctx.fillStyle = lerpColor('#b8c1dc', '#ffccf9', chaos);
        ctx.fillRect(x - 6, y - 1, 4, 2);
        ctx.fillRect(x + 2, y - 1, 4, 2);
        ctx.fillRect(x - 11, y, 2, 2);
        ctx.fillRect(x + 9, y, 2, 2);
      } else {
        ctx.fillStyle = lerpColor('#a3b1d6', '#cdb4db', chaos);
        ctx.fillRect(x - 9, y - 6, 18, 12);
        ctx.fillStyle = lerpColor('#e4e9f5', '#ffffff', chaos);
        ctx.fillRect(x - 9, y - 6, 18, 3);
        ctx.fillRect(x - 3, y - 1, 2, 2);
        ctx.fillRect(x + 3, y + 2, 2, 2);
      }
    }
  }
}
