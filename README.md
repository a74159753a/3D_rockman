# SKY RELAY ｜ 月蝕回聲

《洛克人 X8》非官方後日談，使用 Three.js 與 Vite 製作的 2.5D 橫向動作遊戲原型。

月球決戰後第七夜，雅各電梯停駛。艾克賽爾剛從昏迷中醒來，傷口裡取出的碎片就傳出八段求救訊號。每一段都用他的聲音說：「別讓我醒來。」

![任務和角色選擇](docs/campaign.png)

[艾克斯出擊](docs/launch.png) · [傑洛的光劍](docs/saber.png) · [艾克賽爾出擊](docs/gunner.png) · [冶煉爐實機畫面](docs/foundry.png)

## 第三階段｜戰鬥動作與實機整合

[預覽上挑斬與五連斬（60 fps MP4）](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/docs/models/edge-motion.mp4) · [下載遊戲 ZIP](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/downloads/SkyRelay-Blue.zip)

三名角色的骨架模型已接入關卡和過場。在遊戲中選傑洛，按住 J 連斬，搭配方向鍵可邊跑邊攻擊。停在平台邊緣出劍時，前腳踏出，後腳支撐，收勢後回到原位。五段命中時間與傷害維持原設定。展示間可單看上挑斬，或選「五連斬」再按「½×」慢放。

## 第二階段｜3D 模型與骨架

[下載離線角色檢視器 ZIP](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/downloads/SkyRelay-Studio.zip) · [Blender 原檔、GLB 和動作說明](art/characters/README.md)

在 Windows 對 ZIP 按右鍵，選「解壓縮全部」，再用 Chrome 或 Edge 開啟新資料夾裡的 `SkyRelay-Studio.html`。可旋轉三名角色、顯示骨架、拖曳時間軸檢視七段動作。若畫面空白，按展示區左下角的「改用相容模式」。展示間使用 CPU 繪製 3D 模型，遊戲的相容模式則使用預先渲染的角色動畫。

![新版角色的 GLB 渲染畫面](docs/models/lineup.png)

## 第一階段｜角色概念設計

[三人全身圖與建模說明](docs/concepts/README.md) · [四頁設計冊 PDF](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/docs/concepts/SkyRelay-Characters.pdf)

第一階段的寫實造型提案包含三名角色的正面、側面、背面與配色色票。

## 直接試玩

[下載試玩 ZIP](https://github.com/a74159753a/3D_rockman/raw/refs/heads/main/downloads/SkyRelay-Blue.zip)，在 Windows 對 ZIP 按右鍵選「解壓縮全部」，再用 Chrome 或 Edge 開啟新資料夾裡的 `SkyRelay-Blue.html`。單檔版使用系統字型，無須安裝 Node.js。

選擇任務和一名出擊角色，按「開始任務」。遊戲會優先使用 WebGL 2，若無法啟動會自動切換為相容模式。若啟動很慢或畫面空白，可重新開啟檔案，直接按「相容模式出擊」。相容模式以 Canvas 2D 顯示預先渲染的角色、小怪和首領，光影及過場較簡化。兩種模式共用關卡、戰鬥、操作與存檔。

看完過場，或按右上角「跳過過場」，按 D 或 → 開始移動。向右穿越平台，落在終點的競技場就會觸發首領戰。每三枚晶片補一格生命，進入首領戰時補滿。擊破首領即可過關，無須收齊晶片。若在競技場陣亡，可直接重試首領戰。最終首領重試時從第一階段開始。

遊戲使用瀏覽器的 localStorage 保存已完成的任務與角色選擇。回到選關畫面按「劇情紀錄」可重讀序章、調查隊檔案和已通關的劇情。存檔不含關卡中的即時位置。無痕模式、清除網站資料或移動本機 HTML 檔案都可能令進度無法保留。

| 操作 | 鍵盤 |
| --- | --- |
| 移動、轉向 | A / D 或 ← / → |
| 跳躍 | 空白鍵，艾克斯和傑洛也能用 ↑ 或 W |
| 攻擊 | J，依武器點按、長按或放開 |
| 雙槍瞄準 | 方向鍵或 WASD，兩鍵組合可斜射 |
| 跳過過場 | Enter、空白鍵、Esc 或畫面上的跳過按鈕 |
| 地面或空中衝刺 | Shift |
| 暫停、換關、重新挑戰、靜音 | Esc 或右上角暫停鍵 |

手機可橫放，同時按住移動和攻擊按鈕。進入下一關前可重新選擇角色。

| 調查員 | 武裝 | 戰術 |
| --- | --- | --- |
| 艾克斯 RAY | 蓄能臂砲 | 按下 J 開一砲，按住 0.8 秒蓄滿後放開，射出重砲。 |
| 傑洛 EDGE | 碧光劍 | 連按或按住 J 依序下劈、平砍收刀、上挑、由左至右橫掃、向前重劈。可削除敵彈與二段跳。 |
| 艾克賽爾 KITE | 雙脈衝槍 | 按住 J 交替射擊。沒有方向輸入時朝面向直射，手機可按住「拖射」滑動瞄準。空中按住跳躍可短暫懸停。 |

### 語音和過場

在「劇情紀錄」按「朗讀序章」。出擊、抵達首領、最終戰換階段和通關時，鏡頭會切換到即時 3D 過場。演出期間戰鬥暫停，按「下一句」可提前換到下一段。暫停選單可以分開開關音效和配音。

三名調查員採用露臉機械裝甲造型，藍甲以玩家提供的圖片為參考，另兩套為原創設計。臉部使用生成式圖像製成貼圖。39 段華語配音使用 [sherpa-onnx 的 VITS AISHELL-3 模型](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models) 合成，包含三種出擊與結局台詞。離線版已內嵌所有語音。過場使用攝影機運動和角色動作，尚未製作逐字嘴型。

## 戰役路線

前八關可任意排序。每一關的小怪和首領共用當地的設備特徵，例如風電場的渦輪、攔截壩的水翼、輸電塔的線圈和採掘坑的鑽頭。

[查看十組敵方機體，含隱藏關卡](docs/guardians.png)

| 任務 | 環境 | 首領 | 攻擊方式 |
| --- | --- | --- | --- |
| 01 雲海風電場 | 高空順風 | 裂風翼 | 高低換位與扇形風刃 |
| 02 赤鋼冶煉爐 | 週期性火柱 | 熔核重錘 | 三種落點的拋射彈 |
| 03 潮汐攔截壩 | 潮水倒灌 | 深潮潛鰩 | 雙層地浪與追射 |
| 04 極光凍土站 | 冰面滑行 | 霜脊獵犬 | 突進後反向射擊 |
| 05 雨林培養艙 | 孢子噴口 | 棘冠母巢 | 旋轉放射彈幕 |
| 06 雷暴輸電塔 | 追蹤落雷 | 雷弧祭司 | 鎖定玩家的五連落雷 |
| 07 流沙採掘坑 | 正反輸送帶 | 鑽地巨顎 | 地裂、落彈與衝撞 |
| 08 霓虹記憶城 | 間歇光柵 | 幻光迴路 | 雙側交叉射擊 |

<details>
<summary>隱藏任務與最終戰提示（含劇透）</summary>

八段訊號拼成通行證，解鎖 **09 雅各外環**。低重力會延長滯空時間。擊破小王「第九號・守閘者」的控制環，取得離線鑰匙，解鎖 **10 方舟最深處**。

「方舟・歸零意志」在同一場戰鬥中重組兩次。每次轉階段會清除場上子彈，並回復兩格生命。

1. **外殼・守序** 以扇形彈幕搭配地面震波。
2. **鏡核・同化** 交替使用兩側夾擊、突進與落彈。
3. **原點・歸零** 加速展開扇形彈幕，交替疊加落彈和地浪。

[查看最終戰實機畫面](docs/ark.png)

</details>

## 本機開發

建議使用 Node.js 22.12 以上的 LTS 版本。

```sh
npm ci
npm run dev
```

- `src/campaign.js` 定義角色、任務、地形、劇情和解鎖規則。`src/hangar.js` 處理選關、通關紀錄和存檔。
- `src/game.js` 以每秒 120 步模擬操作與碰撞。`src/weapons.js` 控制武器，`src/combo.js` 將每次命中對應到揮劍動作。`src/encounter.js` 處理環境危險與首領階段。
- `src/rig.js` 載入所選角色，混合跑跳、衝刺和武器動作。模型讀取失敗時使用 `src/pilot.js` 的輕量角色。`src/models.js` 建立 3D 場景、雜兵和首領。
- `src/canvasView.js` 負責相容模式。修改角色或敵人模型後，可先執行 `npm run dev`，再用已安裝 Playwright 與 Chromium 的 Python 執行 `python3 tools/characters/bake_atlas.py http://localhost:5173/` 重建 `public/battle.webp`。連接埠依 Vite 輸出調整。
- `src/view.js` 管理相機與繪製，`src/sky.js` 讀取靜態遠景貼圖，`src/lighting.js` 和 `src/effects.js` 處理材質、光影和戰鬥特效。
- `src/main.js` 處理鍵盤、觸控及遊戲迴圈。audio.js 合成音效，cinema.js 排定過場與播放配音。介面使用 Rajdhani 和 Noto Sans TC。
- `npm test` 執行邏輯測試，含三名角色在十關中以模擬輸入收齊晶片並通關。
- `npm run build` 建置靜態網站，可用 `npm run preview` 檢查。
- `npm run offline` 建立 `dist/SkyRelay-Blue.html` 並更新試玩 ZIP。需要安裝 `zip` 指令。
