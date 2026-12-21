# 失眠夜：Sleepless Night

一款專為直式手機單指操作設計的 90 秒像素風 Roguelike HTML5 遊戲 Demo。  
從 **11:00 PM** 撐到 **7:00 AM** 天亮：當你越平靜（高血量），畫面越接近柔和的單色像素與安靜的白噪音；當你快被念頭吵醒（低血量），畫面與音效會變得更吵雜、更鮮豔、更混亂。

## 特色與功能

- **單局 90 秒（11:00 PM → 7:00 AM）**：完整一局包含開始畫面、30 秒內上手引導、升級三選一、鬧鐘驚醒/安穩睡著結算、重玩與 REM 熟睡加分。
- **雙模式測試切換**：
  - **生存模式（推薦）**：單指浮動搖桿閃避，6 種助眠習慣自動施放，對應廣告變現代表作的類 *Survivor.io（噠噠特攻）* 核心循環。
  - **深潛模式（測試）**：垂直墜落版型原型，用於對照不同操作手感。
- **6 種差異化助眠習慣**：
  - 🐑 **數羊**：像素小羊繞身護體
  - 🍵 **洋甘菊茶**：溫熱茶氣光環＋緩慢回復平靜值
  - 〰️ **白噪音**：擴散脈衝減緩與擊退念頭（同步影響音景）
  - ✨ **褪黑激素**：自動瞄準的穿透**雷射光束**
  - 🛏️ **冰涼枕頭面**：**旋轉枕頭迴旋鏢**冰鎮沿途念頭
  - 🌙 **濾藍光**：暖光掃描壓制躁動色彩，重創「再滑五分鐘」
- **4 種具象化念頭敵人**：蚊子、明天的會議、2014年的黑歷史、再滑五分鐘（手機藍光吸引）。
- **三層進度架構（已分離設計）**：
  1. **跨局永久進度（`GlobalSave`）**：好眠點數、記憶床墊、隔音耳塞、睡前儀式、好眠體質
  2. **角色專屬進度（`CharacterSave`）**：以 `characterId` 獨立儲存（Demo 內含 1 名角色：`失眠上班族`）
  3. **單局暫時進度（記憶體）**：等級、睡意 XP、單局助眠習慣（每晚重置）
- **雙語切換（繁中台灣用語為主）**：依裝置語系自動預設（中文裝置預設繁中），可一鍵切換 `繁中 / EN`。
- **模擬獎勵廣告（5 秒倒數）**：
  1. **鬧鐘響了 → 貪睡續命**（每局 1 次，恢復 60% 平靜值並震退周圍念頭）
  2. **結算畫面 → 好眠點數 x2**

## 在本機啟動

需求：Node.js 18+

```bash
npm install
npm run dev
```

啟動後 Vite 會印出本機與區網網址（`--host` 已開啟），可直接在同一個 Wi-Fi 的 iOS Safari / Android Chrome 開啟測試。

## 線上試玩

- Demo：https://egonsung.github.io/sleepless-night/（push 到 `main` 後由 GitHub Actions 自動部署）
- 設計說明：[`docs/DESIGN.md`](docs/DESIGN.md)

## 數值調整與模擬

所有生存模式的數值（速度、生怪曲線、凌晨 3 點／6 點事件、經驗曲線、REM 條件、計分）都集中在 `src/game/balance.ts`。

調整後執行數值模擬器，用三種機器人（放著不動／只會逃跑／一般玩家）各跑 40 晚，並對照目標難度曲線：

```bash
npm run sim                 # 每種機器人 40 晚
npm run sim -- 100          # 每種機器人 100 晚
npm run sim -- 40 --seed 7  # 換一組（可重現的）隨機數
```

心流曲線圖：`npm run sim -- 100 --trace trace.json` 輸出每秒平均資料，再用 `python3 tools/sim/flowChart.py trace.json docs/img/flow_curve.png <中文字型.ttf>` 畫成 `docs/img/flow_curve.png`。

美術素材的替換進度請見 `ASSETS.md`。

## 打包部署

```bash
npm run build
npm run preview
```

`vite.config.ts` 已設定 `base: './'`，可將 `dist/` 直接部署到 GitHub Pages、Vercel、Netlify、Cloudflare Pages 或 itch.io。

## 素材與授權聲明

- **美術（像素精靈與圖示）**：
  - 由 **Nano Banana 3** 原創生成，經 `tools/art/process_art.py` 去背、裁切並縮放至最長邊 128 px 透明 PNG（存放於 `public/assets/`）：
    - 角色：`sleeper`（失眠上班族，6 格夢遊動畫）；念頭 `meeting`（明天的會議）、`mosquito`（蚊子）、`scroll`（再滑五分鐘）、`cringe`（2014年的黑歷史）；技能 `sheep`（數羊）、`pillow`（冰涼枕頭面）雙格動畫。
    - 夢境家具：`prop_wardrobe`（衣櫃）、`prop_bookshelf`（書架）、`prop_nightstand`（床頭櫃）、`prop_bed`（漂浮的床）、`prop_lamp_on` / `prop_lamp_off`（檯燈亮／暗兩種狀態）。
    - 道具：`item_milk`（溫牛奶）、`item_mask`（眼罩）、`item_duvet`（羽絨被）。
    - 助眠習慣圖示：`icon_tea`、`icon_whitenoise`、`icon_melatonin`、`icon_bluelight`。
  - 其餘元素（特效、背景、`public/icon.svg`）由程式碼原創繪製；3 AM 小頭目沿用「明天的會議」精靈放大 1.9 倍。未使用任何原作或外部第三方素材。
- **背景音樂**：「Midnight Blue」由 **Google Flow Music** 生成（prompt 見 `docs/BGM_PROMPTS.md`），存放於 `public/audio/bgm_calm.mp3`。
- **音效與音景**：全部由 Web Audio API 即時合成（`src/game/audio.ts`）。
- **API 金鑰與憑證**：本專案為純前端靜態遊戲，不包含任何 API 金鑰、帳號或後端憑證。
