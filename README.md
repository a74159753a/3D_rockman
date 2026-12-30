# 3D_rockman

## SKY RELAY ｜ 雲海接力

以 Three.js 與 Vite 製作的 2.5D 橫向動作射擊原型。角色和敵機在 XY 平面上移動，透視相機從側面追蹤角色。第一關「雲海風電場」包含 11 座平台、7 架巡邏敵機、18 枚能量晶片。

![雲海風電場實機畫面](docs/wind-farm.png)

[查看空中射擊畫面](docs/combat.png)

## 直接試玩

[下載遊戲 ZIP](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/downloads/SkyRelay-Blue.zip)，解壓縮後用 Chrome 或 Edge 開啟 `SkyRelay-Blue.html`。此單檔版使用系統字型，無須安裝 Node.js。

## 開始遊戲

使用 Node.js 22.12 以上的 LTS 版本（已測試 Node.js 24）及支援 WebGL 2 的瀏覽器。

```sh
npm ci
npm run dev
```

開啟終端機列出的網址，按下任一遊戲操作鍵開始。手機可橫放使用畫面按鈕，同時按住移動和射擊。音效透過 Web Audio API 合成。

| 動作 | 按鍵 |
| --- | --- |
| 移動、轉向 | A / D 或 ← / → |
| 跳躍 | 空白鍵或 ↑ |
| 連續射擊 | 按住 J |
| 地面或空中衝刺 | Shift |
| 暫停、繼續 | Esc 或右上角按鈕 |

從平台邊緣向右跳，利用空中衝刺補足距離。敵機眼睛閃爍時即將射擊，可以跳起或衝刺避開。左上方藍綠格代表生命，黃色條代表衝刺冷卻。落下會扣兩格生命並回到已抵達的最遠平台。抵達最右側的發光傳送門即可過關，收集晶片為額外挑戰。可在暫停選單重新挑戰或關閉音效。

## 開發

- `src/game.js` 定義關卡資料與每秒 120 步的模擬邏輯。`platforms` 各列依序為左端、右端、頂面高度。調整平台數量時，同步檢查 `createGame` 中的晶片和敵機索引、終點 `goal` 與出生位置。
- `src/pilot.js` 建立藍甲戰士的頭盔、面罩、手臂砲和戰靴，控制待機、跑跳、衝刺和射擊姿勢。頭像使用同一模型渲染，檔案為 `public/pilot.png`。
- `src/models.js` 建立敵機、風場、平台等 3D 物件及關節動作。
- `src/sky.js` 載入生成的高山雲海遠景 `public/alpine.jpg`。`src/view.js` 管理相機和 3D 場景。
- `src/lighting.js` 控制環境反射、太陽投影與金屬表面。`src/effects.js` 處理火花、煙霧和瞬間照明。
- `src/main.js` 處理鍵盤與多點觸控、音效、遊戲迴圈及介面狀態。`index.html` 和 `src/style.css` 負責介面結構與樣式。
- `npm test` 執行 Node.js 遊戲邏輯測試，包含從起點收齊晶片並抵達終點的模擬。
- `npm run build` 輸出靜態網站到 `dist/`，可用 `npm run preview` 在本機檢查。
- `npm run offline` 產生可離線開啟的 `dist/SkyRelay-Blue.html` 並更新試玩 ZIP，需要安裝 `zip` 指令。

目前是一關的玩法原型，重開網頁會重置進度。近景模型由程式建立，遠景為靜態影像，字型使用 Fontsource 的 Rajdhani 與 Noto Sans TC。
