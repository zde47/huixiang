# v63-world 新世界觀改寫＋全事件線索尋找系統（大家來找碴）

基於 v63 模組化架構（`src/` → `scripts/build.mjs`），兩份 html（`index.html`、`web/index.html`）同步建置，版號維持 v63。
腳本：`dev/修改紀錄/apply63-world.py`（冪等驗證模組完整度、同步建置兩份 html、執行全套測試，並支援 `--art-dir` 一鍵替換日後補齊的 AI 畫布）。

## 成因與目標
- 將《回響大陸》主線由奇幻異世界全面改寫為**現代雨夜台灣／白霧遺憾世界觀**，同時完整保留原本機制與**酒館模式**（找貓／採藥／史萊姆／送信 4 件委託與 27 張受保護美術圖資）。
- 將全站網頁風格與主線美術對齊為雨夜藍灰水彩墨線調性（深夜水氣、暖黃街燈、白霧淡影）。
- 將主線「尋找線索」升級為**大家來找碴式放大搜證畫布**（方式二：先搜證、再決定），並涵蓋全主線 6 座地區遺物與全部 44 個事件，讓每幕都能透過觀察畫面找線索、重要線索擲 `d20 + 感知` 判定。

## 修改內容

### 一、新世界觀改寫（主線全面替換，功能架構不變）
- **創角與身份**（`src/data/character.js`、`src/ui/charCreate.js`、`src/main.js`）：
  - 7 種現代身分（學生／上班族／護理師／便利店員／外送員／畫家／自由業者），屬性總和維持 60、各具固定專屬技能與男女預設姓名（留空自動套用）。
  - 靈魂三問（各 5 選項）加權抽取 7 張回響卡（含隱藏「空白卡」：寂靜／停駐路線進入卡池，心神上限 +20、心神傷害 -3），搭配 5 種現代穿越契機。
- **心神值與六種反應傾向**（`src/state/store.js`、`src/state/mutations.js`、`src/ui/status.js`、`src/story/supplement.js`）：
  - 新增 `mind` / `maxMind` 與 `adjustMind`，追蹤 6 種反應傾向（面對／放手／逃避／沉溺／改寫／彌補），由 `dominantReaction()` 決定霧的盡頭主要走向。
- **六座現代台灣遺憾地區與三位核心 NPC**（`src/data/regions.js`、`src/data/npcs.js`、`src/data/events.js`、`src/data/endings.js`）：
  - 6 座地區與對應執念魘：童年霧林（失約的背影魘）、停診醫院長廊（停跳的病床魘）、打烊夜市巷弄（空攤的算盤魘）、雨夜末班月台（末班車倒影魘）、停電公寓樓梯間（反鎖的門縫魘）、黃昏空教室（空座的課桌魘）。
  - 3 位核心 NPC：江萊（渡口寫信人）、小滿（渡口少年，拒寫「我會回來」）、林姐（街角攤販）；4 位現代同行者：阿哲、陳叔、小葵、阿凱。
  - 結局分流：持有「灰色舊帳本」解鎖真結局（`true-wake` / `true-dream`），搭配 6 種反應結局與 3 種提早／心神歸零結局。
- **現代寫實判讀與禁詞過濾**（`src/engine/intent.js`、`src/teller/prompts.js`、`src/teller/webTeller.js`、`server.js`）：
  - 現代物件（手機、手電筒、門牌等）判為合法寫實行動，奇幻魔法詞彙（火球術、唸咒等）改由規則層攔截。
  - 玩家可見模板與說書人系統全面移除舊稱禁詞「主神」，並納入 `META_WORDS` 過濾防線。

### 二、網頁風格與水彩墨線美術更新
- **視覺風格**（`src/styles/base.css`、`src/styles/hall.css`、`src/styles/stage.css`）：轉為雨夜深藍灰底色、暖街燈琥珀強調色與濕紙水彩光影，涵蓋封面書桌、大廳、創角、主舞台與放大搜證彈窗。
- **AI 水彩墨線實圖與暗房構圖**（`scripts/import-art.py`、`scripts/build-event-canvases.py`、`scripts/art-manifest.json`）：
  - 共完成 **28 張 AI 水彩墨線實繪**（含封面、書桌、迷失結局、6 位人物肖像、2 位守護者、全部 6 座地區底圖，以及 11 個高頻／關鍵事件 16:9 搜證畫布：`ferry`、`runes`、`altar`、`eyrie`、`courier`、`merchant`、`ambush`、`traveler`、`faction`、`echo`、`hollow`）。
  - 其餘 33 個事件因生圖額度觸發 429 限制，改以既有 20 張真實手繪 AI 水彩場景做專屬暗房構圖（獨特裁切景別、鏡像、色溫光影、VHS 掃描線錯位、白霧裂縫光、斜射強光手電、霧白溶解等），不疊加平塗幾何色塊；已於 `scripts/art-manifest.json` 記錄 `pendingEventCanvases`，額度恢復後可一鍵替換。
  - 主舞台圖資同步升級：`ART_BG` 補齊 `lake` / `mountain` / `city`，`ART_EV` 更新 12 張、`ART.extra` 更新 14 張、`ART.extra2` 更新 9 張；**嚴格保護 27 張酒館圖資（`TAVERN_PROTECTED`）零改動**。

### 三、大家來找碴「尋找線索」系統（全主線 6 區＋44 事件）
- **互動模式（方式二：先搜證、再決定）**（`src/ui/hotspots.js`、`src/ui/choices.js`、`src/ui/present.js`、`src/index.template.html`）：
  - 行動區新增獨立按鈕 **「🔍 尋找線索 · 細看現場畫面」**，開啟 16:9 放大搜證視窗，**不消耗本幕回合、不結束本幕**。
  - 未點中前物件自然融入場景、**不顯示任何文字標籤**，僅帶極微弱閃光（`.inv-glint`）；點到空處呈現水波紋與尋查提示文字。
  - 點中物件後才高亮並揭曉名稱：一般物件立即給予線索／零錢／心神／判定加值；`important: true` 重要線索在畫布內直接擲 **`d20 + 感知`** 檢定，失敗時給予模糊提示並於後續降低難度（不鎖死線索）。
  - 主線過場不再自動發放地區遺憾線索，改由搜證畫布點擊地區遺物取得；酒館模式與路線分岔頁完全不顯示該按鈕。
- **全事件線索與實體校準**（`src/data/hotspots.js`、`src/assets/hotspotArt.js`、`src/assets/eventCanvases.js`）：
  - 涵蓋 **6 座地區遺憾遺物＋全主線 44 個事件共 71 個事件線索＝77 個隱藏物件**，每個物件皆具專屬透明背景水彩墨線 SVG 圖層（其中與底圖實物重疊之處採微光勾邊融入，如 `act1` 書桌實繪馬克杯與手機）。
  - 50 張 16:9 WebP 畫布（6 區＋44 事件）自動註冊進 `HOTSPOT_IMG_SLOTS.scenes`，全數經視覺校對拼圖逐張目測校準，確保物件落在真實桌面、長椅、台階、門把、鐵門框、牆面、積水或貨箱表面，且同幕互不碰撞。

## 異動檔案總覽
- **新增（7）**：`src/data/hotspots.js`、`src/assets/hotspotArt.js`、`src/assets/eventCanvases.js`、`src/ui/hotspots.js`、`scripts/import-art.py`、`scripts/build-event-canvases.py`、`scripts/art-manifest.json`。
- **修改（50）**：詳見 `apply63-world.py` 之 `MODIFIED_FILES`（涵蓋 `src/data/`、`src/engine/`、`src/state/`、`src/story/`、`src/ui/`、`src/styles/`、`src/teller/`、`src/assets/`、`src/main.js`、`src/index.template.html`、`server.js`、`scripts/build.mjs`、`tests/engine.test.mjs`）並同步重產 `index.html`、`web/index.html`。

## 保留
- 酒館模式 4 項委託（找貓／採藥／史萊姆／送信）劇情、流程與 27 張受保護圖資完整不動，且酒館模式不顯示「尋找線索」按鈕。
- 既有核心機制（16 幕節奏、自由輸入判讀、推理免判定、擲骰與權柄系統、旅人多檔案、封存之匣、殘響圖鑑、BYOK 說書人、Phase 2 雲端同步與本機存檔相容）。

## 驗證
- `npm run build`：`index.html` 與 `web/index.html` 通過嚴格模式語法驗證並同步產出。
- `npm test`（`tests/engine.test.mjs`＋`tests/phase2.test.mjs`）：**54 / 54 全數通過**（含 7 種身分、靈魂三問與空白卡、心神值、現代詞規則、禁詞「主神」掃描、6 區＋44 事件＝50 畫布／77 物件完整度與防重疊檢查、酒館隔離、`src/data` 分層純淨檢查）。
- 雙包煙霧測試（`smoke_check.mjs`）：驗證 `index.html` 與 `web/index.html` 開局、創角、NPC 對話、霧的盡頭真結局選項、酒館 4 委託隔離、50 張搜證畫布載入與 `d20 + 感知` 搜證流程全數通過。
- 33 張暗房構圖畫布經 3 頁校對拼圖逐格目測校準；17 張 AI 實繪畫布逐張目測校準。
- v64 審查回饋修正（卡關一＋卡關二＋`?dev=1` 開發者工具）：
  - `src/state/storage.js` 新增 `migrateLegacySaveState`，於載入 v63 舊存檔時自動將 `nova`/`rim`/`kain` 遷移為 `jianglai`/`xiaoman`/`lin`（含 `current`、`schedule`、`attitudes`、`metNpc`、`npcMem`、`echoes`、`log`）並遷移舊身分、重掛新版事件與地區定義；清除 `drawer.js`／`resolver.js` 殘留 `rng.pick(["rim","kain"])` 並補齊全部 `NPCS[...]` 存取防呆。
  - `src/engine/intent.js` 補齊現代戰鬥／守護者動作詞彙（擊退、逼退、打散、硬闖、撞開、頂開、硬撐、揮動、出手、削弱等），`src/ui/present.js` 在守護者階段補上 `guardianTrialMatch`／`GuardianPath` 補底，6 區全部 18 張守護者建議卡不再回「霧把你的話吞了半句」。
  - `src/dev/devPanel.js` 補上 `document.readyState` 備援並同步至本機工作區，確保 `?dev=1` 開發者快捷列、浮動「Dev 工具」鈕與寬版面板正常顯示。
- 屬性與技能判定表全面對齊（力：運動／硬闖；敏：隱匿／靈巧；智：調查／拆解；魅：說服／安撫／欺瞞；感：察覺／洞察／急救；酒館模式保留不動）：
  - `src/engine/intent.js`：`heal` 改為 `感`、`move` 改為 `力`、`ATTR_INTENT["敏"]` 改為 `sneak`。
  - `src/data/regions.js`：6 座地區守護者全面統一為 `[力（硬闖）, 感（洞察）, 魅（安撫）]`。
  - `src/data/events.js`：修正 `traveler`／`eyrie`／`campfire`（急救／照護→`感`）、`disaster`／`bridge`／`belltower`（運動／硬闖→`力`，躲避→`敏`）、`liar`／`comp_bard`／`comp_mason`／`chain_gang`（說服／安撫→`魅`）、`lostpack`／`chain_liar2`／`chain_faction2`／`act2`（調查／拆解→`智`）、`dicestall`（靈巧→`敏`）、`wolves`／`comp_thief`（洞察→`感`）、`altar`（靜坐與留零錢改免判定）。
  - `src/ui/present.js`：主動冒險（攀爬跳躍）改為 `力`，守護者答題補底改為 `感`。
  - `tests/engine.test.mjs` 新增「屬性與技能判定表對齊」回歸測試，全套 **63 / 63** 測試通過。
- 動漫風格動畫式戰鬥系統（`src/ui/battleFx.js`＋`src/styles/base.css`；酒館模式維持原貌）：
  - 主線打怪事件（`ambush`／`wolves`／`revenant`／`bandits`／`chain_revenge`／`chain_faction3`／`act3`）與 6 座地區之魘自動切換動漫戰鬥舞台：斜切 `VS` 血條／心神條／執念條 HUD、速度線暗角、出招斜切 Cut-In 橫幅與鏡頭震動。
  - 五大專屬動漫風 SVG 動畫演出：**打**（拳印衝擊敵人＋衝擊波與火星）、**看穿**（覺醒之眼睜開＋雷射掃描與準星鎖定）、**說**（發聲嘴巴＋三層擴散音波與暖金光暈）、**防守**（能量盾牌格擋＋彈飛波紋，並新增「🛡️ 防守・舉盾格擋」戰術鈕與 `defend` 自由輸入意圖）、**逃跑**（全畫面速度線＋奔跑殘影＋漫畫煙塵逃跑分鏡）。

## 未驗
- 真瀏覽器／真手機實機觸控與響應式捲動目視未在本輪實測。
- 33 張暗房構圖畫布尚待生圖額度重置後補成獨立 AI 實繪（可透過 `apply63-world.py --art-dir <資料夾>` 一鍵更新）。
