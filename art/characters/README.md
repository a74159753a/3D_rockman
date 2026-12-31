# 月蝕回聲｜第二階段角色模型

[下載離線 3D 檢視器 ZIP](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/downloads/SkyRelay-Studio.zip) · [回看第一階段三視圖](../../docs/concepts/README.md)

![三份 GLB 同場實際渲染](../../docs/models/lineup.png)

## 查看模型

在 Windows 對新版 ZIP 按右鍵，選「解壓縮全部」，再用 Chrome 或 Edge 開啟新資料夾裡的 `SkyRelay-Studio.html`。三份 GLB 都隨檔附上，無須啟動伺服器。

啟動時會先顯示合照，接著出現可旋轉的艾克斯。若 WebGL 2 無法啟動，展示間會自動改用 CPU 繪製相同的模型。若畫面空白，也能按展示區左下角的「改用相容模式」。按鈕顯示「相容模式」時已完成切換，光影較簡化，動畫可能較慢。若出現錯誤提示，請按「重新載入」。

切換角色後，拖曳畫面旋轉、滾輪縮放、右鍵拖曳平移，或使用上方的鏡頭按鈕。選擇武器動作後可拖曳時間軸暫停，打開「骨架」檢查關節。按「下載 GLB」可另存目前的角色。

![檢視器操作畫面](../../docs/models/studio.png)

| 角色 | 可編輯來源 | 即時模型 | 骨數 | 三角面 | 除待機外的測試動作 |
| --- | --- | --- | ---: | ---: | --- |
| 艾克斯 | [ray.blend](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/art/characters/ray.blend) | [ray.glb](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/art/characters/ray.glb) | 33 | 68,580 | [蓄力開砲](../../docs/models/ray.png) |
| 傑洛 | [edge.blend](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/art/characters/edge.blend) | [edge.glb](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/art/characters/edge.glb) | 43 | 70,108 | [上挑斬與骨架](../../docs/models/edge.png) |
| 艾克賽爾 | [kite.blend](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/art/characters/kite.blend) | [kite.glb](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/art/characters/kite.glb) | 46 | 71,122 | [懸停射擊](../../docs/models/kite.png) |

## 製作與整合備註

- 使用 Blender 4.3.2 製作。每份來源檔包含一個 Armature、分件網格、材質、兩張已封裝的影像與兩段 30 fps 動作。用材質預覽檢查完整外觀，選取骨架後可在 Action Editor 切換動作。
- 模型以公尺為單位，Blender 中 Z 朝上，人物面向 −Y。匯出 GLB 後 Y 朝上，人物面向 +Z。左右依角色本人為準，轉身要旋轉整個場景根節點以保留黑紅分色。
- 身體沿三視圖輪廓建立立體截面，頭部使用既有臉部圖集。軀幹、腿甲和肩甲使用概念圖局部 UV，其他零件使用金屬度、粗糙度和自發光材質。部分光影保留在色彩貼圖中，側面與近景仍可見拉伸和材質交界。髮束為幾何造型，眼口仍由貼圖表現。
- `root` 位於地面，`pelvis` 帶動身體。內襯在腰、髖與肘部混合骨重。手指每根兩節，硬甲隨四肢運動。艾克斯使用 `barrel` 控制砲管，傑洛使用 `weapon.R` 控制劍柄，艾克賽爾另有 `weapon.L` 和兩個 `jet` 關節。
- 這版用於檢查輪廓、骨架與動作範圍。尚未加入完整跑跳、五連斬、表情嘴型、粒子、音效或遊戲碰撞，亦未遷移引擎。尚需在戰鬥鏡頭驗證甲片穿插、材質效能與遠景簡化。

## 重建與檢查

在專案根目錄執行。第一行會重新產生三組角色，覆寫同名的 Blender 和 GLB 檔案。若已手動雕修模型，請先另存。可在第一行尾端加上 `-- edge` 只重建傑洛。

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/characters/build.py
blender -b --factory-startup --python-exit-code 1 -P tools/characters/check.py
npm ci
node tools/characters/pack.js
```

檢查程式會重開來源檔，檢查貼圖封裝、權重總和、每格頂點與腳底高度，再比對 GLB 的關節、動作與網格。離線檢視器輸出到 `dist/SkyRelay-Studio.html` 和 `downloads/SkyRelay-Studio.zip`。開發時也可執行 `npm run dev`，瀏覽 `/tools/characters/view.html`。

若已安裝 Python Playwright 與 Chromium，可在打包後執行 `python3 tools/characters/check_studio.py`。它會離線讀取 ZIP，測試 WebGL 啟動、手動切換、停用 WebGL 時的三名角色繪製，以及模型損壞時的錯誤提示。
