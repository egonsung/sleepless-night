export interface StickInput {
  dx: number;
  dy: number;
  actionHeld: boolean;
  actionPressed: boolean;
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

/**
 * True one-finger floating virtual joystick (touch/drag anywhere on canvas)
 * with keyboard fallback (WASD / Arrow keys + Space).
 */
export class OneFingerInput {
  private readonly el: HTMLElement;
  private readonly keys = new Set<string>();
  private pointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private currentX = 0;
  private currentY = 0;
  private actionJustPressed = false;
  private readonly maxRadius = 42;
  private onInteract?: () => void;

  constructor(el: HTMLElement, onInteract?: () => void) {
    this.el = el;
    this.onInteract = onInteract;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointercancel', this.onPointerUp);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.el.removeEventListener('pointerdown', this.onPointerDown);
    this.el.removeEventListener('pointermove', this.onPointerMove);
    this.el.removeEventListener('pointerup', this.onPointerUp);
    this.el.removeEventListener('pointercancel', this.onPointerUp);
  }

  reset(): void {
    this.keys.clear();
    this.pointerId = null;
    this.actionJustPressed = false;
  }

  clearTransient(): void {
    this.actionJustPressed = false;
  }

  getState(): StickInput {
    let dx = 0;
    let dy = 0;
    let actionHeld = this.keys.has('Space') || this.keys.has('KeyZ');

    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) dy += 1;

    let active = false;
    if (this.pointerId !== null) {
      active = true;
      actionHeld = true;
      const vx = this.currentX - this.originX;
      const vy = this.currentY - this.originY;
      const dist = Math.hypot(vx, vy);
      if (dist > 4) {
        const clamped = Math.min(dist, this.maxRadius) / this.maxRadius;
        dx = (vx / dist) * clamped;
        dy = (vy / dist) * clamped;
      }
    } else if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    const vx = this.currentX - this.originX;
    const vy = this.currentY - this.originY;
    const dist = Math.hypot(vx, vy);
    const scale = dist > this.maxRadius ? this.maxRadius / dist : 1;

    return {
      dx,
      dy,
      actionHeld,
      actionPressed: this.actionJustPressed,
      active,
      originX: this.originX,
      originY: this.originY,
      knobX: this.originX + vx * scale,
      knobY: this.originY + vy * scale,
    };
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.onInteract?.();
    if (this.pointerId !== null) return;
    this.el.setPointerCapture(e.pointerId);
    const rect = this.el.getBoundingClientRect();
    this.pointerId = e.pointerId;
    this.originX = e.clientX - rect.left;
    this.originY = e.clientY - rect.top;
    this.currentX = this.originX;
    this.currentY = this.originY;
    this.actionJustPressed = true;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    const rect = this.el.getBoundingClientRect();
    this.currentX = e.clientX - rect.left;
    this.currentY = e.clientY - rect.top;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    this.pointerId = null;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.onInteract?.();
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }
    if ((e.code === 'Space' || e.code === 'KeyZ') && !this.keys.has(e.code)) {
      this.actionJustPressed = true;
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.pointerId = null;
  };
}
