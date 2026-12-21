# 失眠夜 Asset Checklist

Status of every visual in **Survivor mode** (updated 2026-12-20, batch 2).
Conventions: animated sprites are `public/assets/<name>_<frame>.png`; single images are `public/assets/<name>.png`. Longest side 128 px, transparent.
Source renders are keyed with `tools/art/process_art.py` (green screen, or dark-background flood fill for icons). Every PNG has a code-drawn fallback, so a missing file never breaks the game.

Legend: ✅ AI art (Nano Banana 3) · ❌ drawn in code, needs art · 🟡 drawn in code, fine to keep (effect) · 😀 system emoji (looks different on iOS / Android)

## 1. Characters and thoughts

| Status | Thing | Where it's drawn | File(s) | Notes |
|---|---|---|---|---|
| ✅ | **失眠上班族** (the player) | `drawSleeper` in `pixelSprites.ts` | `sleeper_0…5.png` | 6-frame sleepwalk cycle at 9 fps while moving, frame 2 when standing. Art faces left; mirrored when moving right. 40 px tall on screen. |
| ✅ | 蚊子 | `drawThought` | `mosquito_0/1.png` | |
| ✅ | 明天的會議 | `drawThought` | `meeting_0/1.png` | Also used, scaled 1.9×, for the 3 AM mini-boss |
| ✅ | 2014年的黑歷史 | `drawThought` | `cringe_0/1.png` | |
| ✅ | 再滑五分鐘 | `drawThought` | `scroll_0/1.png` | |
| ✅ (decided) | 3 AM mini-boss | `survivorMode.ts` (boss branch) | reuses `meeting_0/1.png` at 1.9× | Kept as the scaled-up meeting sprite for now; `boss_meeting_0/1.png` is an optional upgrade. |

## 2. Sleep habits (weapons)

| Status | Habit | In-game visual | Notes |
|---|---|---|---|
| ✅ | 數羊 | `sheep_0/1.png` | |
| ✅ | 冰涼枕頭面 | `pillow_0/1.png` | |
| 🟡 | 洋甘菊茶 | soft circle aura | An effect; fine as code (icon done, see §5) |
| 🟡 | 白噪音 | expanding ring | An effect; fine as code |
| 🟡 | 褪黑激素 | laser line | An effect; fine as code |
| 🟡 | 濾藍光 | amber sweep band | An effect; fine as code |

## 3. Dream furniture (new, all drawn in code in `dreamWorld.ts`)

Isometric art is drawn bottom-aligned on the collider, so tall furniture rises above its footprint (sizes in `PROP_SIZES`, `dreamWorld.ts`). They bob in code and get their own shadow.

| Status | Prop | Role | Size on screen | File(s) |
|---|---|---|---|---|
| ✅ | 衣櫃 wardrobe | blocker | drawn 48 wide · collider 40 × 40 | `prop_wardrobe.png` |
| ✅ | 書架 bookshelf | blocker | drawn 50 wide · collider 42 × 42 | `prop_bookshelf.png` |
| ✅ | 床頭櫃 nightstand | blocker | drawn 38 wide · collider 30 × 26 | `prop_nightstand.png` |
| ✅ | 檯燈 floor lamp | walk in → calming blast | drawn 22 wide · zone 22 × 34 | `prop_lamp_on.png` (ready) / `prop_lamp_off.png` (recharging, dimmed). Code adds the glow ring and recharge bar. The lit render's halo was dropped; it reuses the unlit cutout. |
| ✅ | 漂浮的床 floating bed | stand on it → regain Calm | drawn 82 wide · zone 70 × 48 | `prop_bed.png` |

## 4. Pickup items (new, drawn in code in `dreamWorld.ts`)

Drawn 26 px (longest side) inside a soft glow.

| Status | Item | Effect | File |
|---|---|---|---|
| ✅ | 溫牛奶 warm milk | +25% Calm | `item_milk.png` |
| ✅ | 眼罩 eye mask | 3.5 s invulnerable | `item_mask.png` |
| ✅ | 羽絨被 duvet | pulls in every orb | `item_duvet.png` |
| optional | 睡意 XP orb | 6 px square today | `orb_zzz.png` (a tiny Z or star; only worth doing if time allows) |

## 5. UI icons

Habit icons are `HabitDef.iconImg` in `types.ts`, shown at 32 px in level-up cards and 16 px in HUD chips (falls back to the emoji if the PNG fails). Shop icons are still emoji.

| Status | Where | Emoji now | Suggested file |
|---|---|---|---|
| ✅ | Habit: 數羊 | 🐑 | reuses `sheep_0.png` |
| ✅ | Habit: 洋甘菊茶 | 🍵 | `icon_tea.png` |
| ✅ | Habit: 白噪音 | 〰️ | `icon_whitenoise.png` (cropped to the machine; reads small at 16 px) |
| ✅ | Habit: 褪黑激素 | ✨ | `icon_melatonin.png` |
| ✅ | Habit: 冰涼枕頭面 | 🛏️ | reuses `pillow_0.png` |
| ✅ | Habit: 濾藍光 | 🌙 | `icon_bluelight.png` |
| 😀 | Shop: 記憶床墊 / 隔音耳塞 / 睡前儀式 / 好眠體質 | 🛏️ 🎧 🕯️ ⭐ | `icon_shop_*.png` (lower priority: the shop is outside the main loop) |
| 😀 | Shop: 準時下班 / 咖啡戒斷 / 深層呼吸 | 🧦 ☕ 🫁 | `icon_shop_*.png` (lower priority) |
| 😀 | Simulated ad screen | 📺 | `ad_visual.png` (optional) |
| 😀 | Sleep points / mute | ⭐ 🔊 🔇 | fine to keep |

## 6. Music

One track, *Midnight Blue*, generated with Google Flow Music from the prompts in [`docs/BGM_PROMPTS.md`](docs/BGM_PROMPTS.md).

| Status | File | Plays | Notes |
|---|---|---|---|
| ✅ | `public/audio/bgm_calm.mp3` | Everywhere: title, rounds, summary | Trimmed, loudness-normalized, 112 kbps. Plays very low, 0.08 (`BGM_SINGLE_VOL` in `src/game/audio.ts`), softer as chaos rises, quieter on level-up, silent during ads |
| optional | `public/audio/bgm_title.mp3` | Title, summary, shop | |
| optional | `public/audio/bgm_restless.mp3` | In-round, fades in as Calm drops | Same key and tempo as calm. Adding it switches the game to two crossfading layers |

To enable a track, list its key in `public/audio/manifest.json` (now `{"tracks": ["calm"]}`). Unlisted tracks are never requested.

## 7. Other

| Status | Thing | Notes |
|---|---|---|
| 🟡 | Background (gradient, grid, drifting dots) | Fine as code; an optional dreamy tile would add atmosphere |
| ❌ | App icon `public/icon.svg` | A code-made pixel moon. Fine for a demo; a Nano Banana icon would help on the home screen or itch page. |
| optional | Title logo or key art | Useful for the design doc's first page and the video thumbnail |
| — | Descent mode (深潛模式) visuals | Test mode; not worth new art |

## Still to make (in order)

All gameplay art is done. Optional extras:

1. App icon / title key art: for the design doc cover and video thumbnail.
2. A dedicated 3 AM boss (`boss_meeting_0/1.png`).
3. Shop icons: lowest priority.

Green screen (#00FF00) is preferred. Dark backgrounds also work through the flood fill, but soft glows get cut.

All art credits go in the README and the design doc as **Nano Banana 3**.
