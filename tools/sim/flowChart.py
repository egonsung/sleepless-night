"""Draw the design doc's flow curve from `npm run sim -- 100 --trace trace.json`.
usage: python3 -I tools/sim/flowChart.py trace.json docs/img/flow_curve.png [font.ttf]
"""
import json, sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
font_path = sys.argv[3] if len(sys.argv) > 3 else None
d = json.load(open(src))
rows = d['rows']

W, H = 1600, 980
L, R, T, B = 120, 1480, 190, 740
img = Image.new('RGB', (W, H), (250, 250, 252))
g = ImageDraw.Draw(img)
def F(size, bold=False):
    if not font_path: return ImageFont.load_default()
    p = font_path.replace('Regular', 'Bold') if bold else font_path
    return ImageFont.truetype(p, size)
f_title, f_lab, f_small, f_phase = F(40, True), F(24), F(20), F(24, True)

X = lambda s: L + (R - L) * s / 90
Y = lambda v, vmax: B - (B - T) * v / vmax

phases = [
    (0, 15, '入睡・上手', (225, 236, 250)),
    (15, 45, '漸強', (234, 230, 248)),
    (45, 55, '3 AM 高潮', (252, 226, 226)),
    (55, 76, '喘息・成長', (232, 244, 234)),
    (76, 90, '6 AM 最終掙扎', (252, 226, 226)),
]
for a, b, name, col in phases:
    g.rectangle([X(a), T, X(b), B], fill=col)
    tw = g.textlength(name, font=f_phase)
    g.rectangle([X(a), T - 40, X(b), T], fill=col)
    g.text(((X(a) + X(b)) / 2 - tw / 2, T - 34), name, fill=(60, 60, 80), font=f_phase)

# grid + axes
for v in range(0, 61, 10):
    y = Y(v, 60); g.line([L, y, R, y], fill=(215, 215, 225), width=1)
    g.text((L - 46, y - 12), str(v), fill=(90, 90, 110), font=f_small)
for v in range(0, 101, 25):
    y = Y(v, 100); g.text((R + 12, y - 12), f'{v}%', fill=(90, 90, 110), font=f_small)
clock = {0: '11 PM', 11.25: '12 AM', 22.5: '1 AM', 33.75: '2 AM', 45: '3 AM', 56.25: '4 AM', 67.5: '5 AM', 78.75: '6 AM', 90: '7 AM'}
for s, lab in clock.items():
    x = X(s); g.line([x, B, x, B + 8], fill=(90, 90, 110), width=2)
    tw = g.textlength(lab, font=f_small); g.text((x - tw / 2, B + 14), lab, fill=(90, 90, 110), font=f_small)
g.text((L + (R - L) / 2 - 220, B + 46), '遊戲內時間（一局 90 秒 = 11 PM → 7 AM）', fill=(60, 60, 80), font=f_lab)
g.line([L, T, L, B], fill=(90, 90, 110), width=2); g.line([L, B, R, B], fill=(90, 90, 110), width=2)

def line(key, vmax, col, width=5, scale=1.0):
    pts = [(X(r['sec']), Y(min(vmax, r[key] * scale), vmax)) for r in rows]
    g.line(pts, fill=col, width=width, joint='curve')

line('enemies', 60, (214, 69, 80))          # thoughts on screen
line('calm', 100, (52, 104, 214), scale=100)  # average Calm of the player bot
line('awake', 100, (120, 120, 140), width=3, scale=100)

# ad markers
def marker(sec, text, col):
    x = X(sec); g.line([x, T + 50, x, B], fill=col, width=3)
    g.ellipse([x - 9, T + 41, x + 9, T + 59], fill=col)
    g.text((x + 14, T + 44), text, fill=col, font=f_small)
x90 = X(90); g.ellipse([x90 - 10, B - 10, x90 + 10, B + 10], fill=(230, 140, 20))
g.text((X(56), B - 110), '▲ 任何時刻 Calm 歸零：看廣告（模擬）→ 貪睡復活 60%', fill=(200, 110, 0), font=f_small)
g.text((X(56), B - 80), '● 7 AM 結算：看廣告（模擬）→ 本局點數 ×2', fill=(200, 110, 0), font=f_small)

g.text((L, 30), '失眠夜・一局心流曲線（模擬資料）', fill=(30, 30, 50), font=f_title)
g.text((L, 86), f'「一般玩家」機器人 {d["nights"]} 局平均・seed {d["seed"]}・資料來源 npm run sim -- {d["nights"]} --trace', fill=(90, 90, 110), font=f_small)
# legend
lx, ly = L, B + 96
for col, name in [((214, 69, 80), '畫面上的念頭數（左軸）'), ((52, 104, 214), '平均平靜值 Calm（右軸）'), ((120, 120, 140), '還沒被吵醒的比例（右軸）')]:
    g.rectangle([lx, ly + 9, lx + 30, ly + 15], fill=col); g.text((lx + 40, ly), name, fill=(50, 50, 70), font=f_small); lx += 470
img.save(out)
print('saved', out)
