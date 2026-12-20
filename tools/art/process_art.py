"""Key out backgrounds from Nano Banana renders and export game PNGs.
usage: python3 -I process_art.py <src_dir> <out_dir> <preview_png>
"""
import sys, os
from collections import deque
import numpy as np
from PIL import Image

SRC, OUT, PREVIEW = sys.argv[1], sys.argv[2], sys.argv[3]
WORK = 500  # working resolution for dark-bg flood fill

JOBS = [
    ("1.jpg", "green", "sleeper", "frames"),
    ("2.jpg", "green", "prop_bed", "single"),
    ("3.jpg", "dark", "icon_bluelight", "single"),
    ("4.jpg", "green", "prop_bookshelf", "single"),
    ("5.jpg", "green", "item_mask", "single"),
    ("6.jpg", "green", "item_duvet", "single"),
    ("7.jpg", "dark", "icon_melatonin", "single"),
    ("8.jpg", "dark", "icon_tea", "single"),
    ("9.jpg", "green", "prop_wardrobe", "single"),
    ("10.jpg", "green", "item_milk", "single"),
    ("11.jpg", "dark", "icon_whitenoise", "single"),
]

def key_green(rgb):
    arr = rgb.astype(np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    excess = g - np.maximum(r, b)
    alpha = np.clip((90.0 - excess) / 50.0, 0.0, 1.0)
    alpha[(g > 150) & (r < 110) & (b < 110)] = 0.0
    spill = (excess > 5) & (alpha > 0)
    g2 = g.copy()
    g2[spill] = np.minimum(g[spill], np.maximum(r, b)[spill] + 6)
    out = np.dstack([r, g2, b, alpha * 255.0])
    return np.clip(out, 0, 255).astype(np.uint8)

def key_dark(rgb):
    """Gradient-aware flood fill from the border: removes the navy backdrop and its
    soft vignette but stops at the object's dark outline (a sharp step)."""
    h, w, _ = rgb.shape
    a = rgb.astype(np.int16)
    corners = np.concatenate([a[:8, :8].reshape(-1, 3), a[:8, -8:].reshape(-1, 3), a[-8:, :8].reshape(-1, 3), a[-8:, -8:].reshape(-1, 3)])
    bg = np.median(corners, axis=0)
    bgmask = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        q.append((0, x)); q.append((h - 1, x))
    for y in range(h):
        q.append((y, 0)); q.append((y, w - 1))
    for (y, x) in q:
        bgmask[y, x] = True
    while q:
        y, x = q.popleft()
        c = a[y, x]
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and not bgmask[ny, nx]:
                n = a[ny, nx]
                if np.abs(n - c).max() <= 9 and np.abs(n - bg).max() <= 55:
                    bgmask[ny, nx] = True
                    q.append((ny, nx))
    alpha = np.where(bgmask, 0, 255).astype(np.uint8)
    return np.dstack([rgb, alpha])

def load(name, mode):
    img = Image.open(os.path.join(SRC, name)).convert("RGB")
    if mode == "green":
        return key_green(np.array(img))
    small = img.resize((WORK, WORK), Image.BOX)
    return key_dark(np.array(small))

def bbox(rgba, thr=40):
    ys, xs = np.where(rgba[..., 3] > thr)
    return ys.min(), ys.max() + 1, xs.min(), xs.max() + 1

def drop_specks(rgba, min_px):
    """Remove tiny disconnected alpha blobs (JPEG noise); keeps sparkles above min_px."""
    m = rgba[..., 3] > 40
    h, w = m.shape
    seen = np.zeros_like(m)
    for y0 in range(h):
        for x0 in range(w):
            if m[y0, x0] and not seen[y0, x0]:
                comp = []
                q = deque([(y0, x0)]); seen[y0, x0] = True
                while q:
                    y, x = q.popleft(); comp.append((y, x))
                    for ny, nx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
                        if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True; q.append((ny, nx))
                if len(comp) < min_px:
                    for (y, x) in comp:
                        rgba[y, x, 3] = 0
    return rgba

def to_size(rgba, longest=128):
    im = Image.fromarray(rgba, "RGBA").convert("RGBa")
    h, w = rgba.shape[:2]
    s = longest / max(w, h)
    im = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.BOX).convert("RGBA")
    arr = np.array(im)
    al = arr[..., 3]
    al[al < 60] = 0
    al[al > 190] = 255
    arr[..., 3] = al
    return arr

def pad(rgba, frac=0.04):
    h, w = rgba.shape[:2]
    p = int(max(h, w) * frac)
    out = np.zeros((h + 2 * p, w + 2 * p, 4), np.uint8)
    out[p:p + h, p:p + w] = rgba
    return out

results = []
for src, mode, name, kind in JOBS:
    rgba = load(src, mode)
    if mode == "dark":
        rgba = drop_specks(rgba, 6)
    if kind == "single":
        y0, y1, x0, x1 = bbox(rgba)
        out = to_size(pad(rgba[y0:y1, x0:x1]))
        Image.fromarray(out).save(os.path.join(OUT, f"{name}.png"), optimize=True)
        results.append((name, [out]))
        print(name, out.shape[1], "x", out.shape[0])
    else:
        # Split a horizontal sprite strip on fully transparent columns
        col = (rgba[..., 3] > 40).any(axis=0)
        segs, inside = [], False
        for x, v in enumerate(col):
            if v and not inside: start, inside = x, True
            if not v and inside:
                if x - start > 40: segs.append((start, x))
                inside = False
        if inside: segs.append((start, len(col)))
        y0, y1, _, _ = bbox(rgba)
        frames = []
        heads = []
        for (sx, ex) in segs:
            fr = rgba[y0:y1, sx:ex]
            top = fr[: int(fr.shape[0] * 0.4)]
            xs = np.where((top[..., 3] > 40).any(axis=0))[0]
            heads.append(sx + (xs.min() + xs.max()) / 2)  # head center in strip coords
            frames.append((sx, ex))
        # Align every frame on its head center, common width
        half_left = max(hc - sx for (sx, ex), hc in zip(frames, heads))
        half_right = max(ex - hc for (sx, ex), hc in zip(frames, heads))
        W = int(np.ceil(half_left + half_right)) + 2
        outs = []
        for i, ((sx, ex), hc) in enumerate(zip(frames, heads)):
            canvas = np.zeros((y1 - y0, W, 4), np.uint8)
            dx = int(round(half_left - (hc - sx)))
            canvas[:, dx:dx + (ex - sx)] = rgba[y0:y1, sx:ex]
            out = to_size(pad(canvas, 0.02))
            Image.fromarray(out).save(os.path.join(OUT, f"{name}_{i}.png"), optimize=True)
            outs.append(out)
        results.append((name, outs))
        print(name, len(outs), "frames", outs[0].shape[1], "x", outs[0].shape[0])

# Preview sheet on a magenta-checker (to spot leftover fringe) and on the game's dark bg
cell = 150
items = [(n, im) for n, ims in results for im in ims]
cols = 6
rows = (len(items) + cols - 1) // cols
sheet = Image.new("RGBA", (cols * cell, rows * cell * 2), (0, 0, 0, 255))
for i, (n, im) in enumerate(items):
    cx, cy = (i % cols) * cell, (i // cols) * cell * 2
    chk = Image.new("RGBA", (cell, cell), (255, 0, 255, 255))
    dark = Image.new("RGBA", (cell, cell), (20, 22, 32, 255))
    pim = Image.fromarray(im)
    ox, oy = (cell - pim.width) // 2, (cell - pim.height) // 2
    chk.alpha_composite(pim, (ox, oy)); dark.alpha_composite(pim, (ox, oy))
    sheet.alpha_composite(chk, (cx, cy)); sheet.alpha_composite(dark, (cx, cy + cell))
sheet.save(PREVIEW)
print("preview", PREVIEW)
