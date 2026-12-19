# 《回響大陸》第一階段重構自檢報告

版號維持 **v63**。本階段只在本地工作區完成，**未 push GitHub、未發布**。玩家可見文案不含開發工具字樣；公開面只呈現遊戲本身。

## 一、新目錄架構與職責

建置方式：`src/` 為唯一來源，`scripts/build.mjs` 依 manifest 順序串接模組、移除行首單行 `import`／`export {…}`、保留宣告本身，產出自足單檔 `index.html`（本機＋BYOK／server）與 `web/index.html`（多注入 web meta 與 `src/teller/webTeller.js`）。build 內以 `node:vm` 對串接後 script 做語法檢查。`src/package.json` 為 `{ "type": "module"}`，使 `src/**/*.js` 可被 Node 直接 import 與 `node --check`；根目錄 `server.js` 維持 CommonJS。

依賴方向：`data → engine → state → teller → ui`。`src/engine/` 與 `src/data/` 經 grep 驗證無 `document.`／`window.`／`localStorage`／`sessionStorage`／`$(` 引用；引擎需要讀輸入框、回饋文字、狀態列、choices 與額外立繪時，改經 `src/ui/status.js` 提供的 `GuardUi` 介面。

| 目錄 | 職責 | 主要模組 |
|---|---|---|
| `src/assets/` | 圖資（base64 立繪／場景） | `art.js`、`artExtra.js` |
| `src/data/` | 純資料表，禁止 DOM | `character.js`、`regions.js`、`events.js`、`npcs.js`、`items.js`、`skills.js`、`endings.js`、`quests/cat.js` |
| `src/engine/` | 純規則，禁止 DOM | `dice.js`、`intent.js`、`logicJudge.js`、`facts.js`、`authority.js`、`narrator.js`、`resolver.js`、`guard.js`、`settlementGuard.js` |
| `src/state/` | 狀態與持久化插座 | `storage.js`（`StorageAdapter`／`SessionAdapter`）、`store.js`（`buildRunRecord`／`onRunEnded`）、`mutations.js`、`traveler.js` |
| `src/teller/` | 說書人串接 | `client.js`、`prompts.js`、`byok.js`、`seat.js`、`verify.js`、`leave.js`、`novel.js`、`webTeller.js`（僅 web build） |
| `src/story/` | 故事功能層（帳本、理解、流程、橋接等） | `core.js`、`era.js`、`supplement.js`、`heal.js`、`conditions.js`、`bridge.js`、`understand.js`、`voice.js`、`flow.js`、`ledger.js` |
| `src/quests/` | 找貓行動層（保留重製） | `catActions.js`；`docs/cat-redesign/` 未更動 |
| `src/ui/` | UI 渲染 | `status.js`、`stage.js`、`dialogue.js`、`choices.js`、`drawer.js`、`hall.js`、`charCreate.js`、`present.js`、`end.js`、`recap.js`、`cover.js`、`layout.js`、`spec.js` |
| `src/dev/` | 開發者模式 | `devPanel.js`（`?dev=1`） |
| `src/styles/` | 全部 CSS | `tokens.css → base.css → mobile.css → hall.css → stage.css → fixes.css`（build 串接順序） |
| `src/core/` | 具名 hook 管線 | `hooks.js`（`HookPipeline`／`registerHookStage`）、`installHooks.js`（81 個一般目標 dispatcher 安裝點） |
| `src/main.js` | 入口：`GAME_VERSION = "v63"`、啟動註冊 | — |
| `src/index.template.html` | HTML 骨架（`{{WEB_META}}`／`{{CSS}}`／`{{JS}}`） | — |
| `scripts/build.mjs` | 建置兩份單檔＋語法檢查 | — |
| `tests/engine.test.mjs` | `node --test` 單元測試（import 真正的 `src/engine`） | — |

模組行數：除圖資與純資料表外，最大為 `quests/catActions.js`（1318 行）、`story/ledger.js`（1306）、`engine/resolver.js`（1122）、`data/events.js`（1094，資料表）、`story/bridge.js`（1087）；無數千行 legacy／core 大雜燴。

保留事項：`server.js`（`/api/teller/*`）未改行為；找貓 `QuestActions` 與 `docs/cat-redesign/` 保留；localStorage 鍵名相容 `huixiang_save_v2`、`huixiang_meta_v1`、`huixiang_codex_v1`、`huixiang_prev_v1`、`huixiang_byok_v1`、`huixiang_byok_verified_v1`、`huixiang_teller_off_v1`，全專案持久化存取改走 `StorageAdapter`／`SessionAdapter`（adapter 本體除外），Node 環境自動退記憶體後備。

## 二、修改重點

### 補丁覆寫消滅進度（第二輪清零）

- 動態 `<style>` 注入：原 21 處已全數抽成 `src/styles/*.css` 靜態樣式並移除注入陳述；built 兩份 HTML 中 `createElement("style")` 計數 **0**，`ui56-style|ui58-style|fix61-style|fix62-style|fix63-style|cover60-style` 計數 **0**。原 ui56／ui58 用 MutationObserver 維持樣式順序的機制已移除，改由 build 串接順序複刻（原 ui58 全域規格層置於 `stage.css` 尾段）。
- `!important`：**659 → 9**（occurrence 計；tokens 0、base 11→1、mobile 7→1、hall 122→0、stage 500→5、fixes 19→2）。方法：先建可重跑快照 `dev/測試工具/css-snapshot.js`（desktop-1100／390／375／360 四寬度 × 49 個關鍵 selector × 53 屬性，自寫 cascade 解析器：media 評估＋specificity＋`!important`＋inline＋順序＋`var()`＋shorthand 展開；jsdom 不評估 `@media` 且無真 layout，故 `getComputedStyle` 只存參考不參與比對），baseline 存 `css-snapshot-baseline.json`；再逐層刪輸家宣告（形式可證明輸家 574 條、宣告總數 4240→3646）與去 `!important`，少數以提高 selector 權重取代（匹配範圍不變）。每層 build 後跑快照比對＋ui59；另以全 DOM corpus（15 狀態 × 10 viewport × 全部屬性，約 224 萬組）對照清理前後 cascade 勝者。**快照最終零差異、ui59 32/32**；corpus 差異 1260 組全為刻意改善（44px min-width 保證原被 `min-width:0` 重要宣告壓死、去掉後生效；`#dev-btn[hidden]` 正確隱藏；手機輸入列補 `.big` selector 後四寬度皆 48px）。保留的 9 個逐項理由：base `[hidden]{display:none}`（壓 inline display）、mobile `.floater.stack{left:4%}`（壓 JS inline left）、stage `#view-summon h1` font-size（壓 inline 1.5rem）、stage 召喚卡 nth-child(1)/(3) grid-column ×2（ui59 以原文 regex 斷言）、stage `:focus-visible` outline/outline-offset ×2（焦點框壓元件 outline）、fixes reduced-motion `animation/transition:none` ×2（通用覆寫壓元件動畫與 inline delay）。
- 函式覆寫鏈：**清零**。實際 capture-wrap 共約 201 處（不只 `prev` 命名的 94 處，含 `var pe = presentEvent; presentEvent = function(){...pe...}` 等短名捕捉）。三路合併＋整合波次：
  - engine 守衛層（guard 14＋settlementGuard 19＋spec 5）：改具名 stage（`GuardStages` 順序鍵 48、`SpecStages` 51、`SettlementStages` 53），公開函式在原定義檔唯一定義一次、Core 在原定義處改名；story/ui 對 parse／judge／route／handleFreeInner／resolveAction／prepare 的 14 處包裝一併轉同一管線具名插槽（`IntentPipeline`／`JudgePipeline`／`VerdictPipeline`／`ResolvePipeline`／`HandleFreePipeline`），guard/spec/settlement 維持最外三層，層序與舊鏈一致。
  - teller 層（byok／verify／leave／ledger／seat 共 17 處）：`src/teller/client.js` 定義 `TellerPipeline` 具名插槽＋唯一公開函式（init/_post/ctx/narrate/routeFree/tellerState55，Core 在原物件字面量處改名）；webTeller 改註冊 `initBase/postBase` 不再覆寫；`NovelDesk.request`、`window.openTellerSeat`、`window.openHomeModal` 各只定義一次。
  - feature 層其餘 188 處（story core/bridge/ledger/supplement/voice/conditions/flow/understand/heal、ui stage/drawer/layout/hall、assets artExtra、quests catActions、state traveler、dev devPanel、teller novel）：轉 `registerHookStage("目標", "模組:目標#序", order, function(next){ return function(...){...next...}; })` 具名註冊（`src/core/hooks.js`），order＝build MANIFEST 位置（越大越外層，與舊鏈註冊順序等價），stage 清單可用 `HookPipeline.stages("目標")` 檢視。一般目標 81 個由 `src/core/installHooks.js` 在全部模組載入後統一安裝 dispatcher；已有專屬管線的 12 個目標（presentEvent/presentGate/endRun/endTavern/renderStatus/bonusBreakdown/loadGame/checkModeText/proceedNext/useItem/actorForState/handleFreeInner）由其公開定義在正確位置呼叫 `HookPipeline.around` 插入 stage，守衛/結算層維持最外。Teller ctx/narrate/_post 的 story 層接 `TellerPipeline` 插槽（ctxCompanions/ctxWorld/narrateBefore/narrateAfter/scenePrevInject）；`QuestActions.freeInput` 接 `SettlementStages.questFreeInput`；`actorForState` 公開管線在 ui/stage.js（Core 改名＋hook stage＋settlement 立繪 fallback）。
  - grep 證據：capture-wrap 掃描（`var NAME = TARGET` 後 `TARGET = function` 且體內使用 NAME）**201 → 0**（只剩 hooks.js 註解誤報 1 處）；`registerHookStage` 註冊點 188 處；殘留 `var prev/orig/old…` 27 處全為合法狀態變數（上一幕 `S._lastScene`、上一筆存檔、裝備格、DOM 元素等，非函式捕捉，逐項核對過）。
  - 轉換過程抓到並修掉一處殘留參照：voice `if (na)`（capture 移除後未改守衛）曾使載入期 ReferenceError、回歸全掛，改為 `if (Narration.apply)` 後全數恢復。

### 狀態層插座（只留插座，不做新功能）

- `src/state/storage.js`：`makeStorageAdapter(kind)`、`StorageAdapter`（local）、`SessionAdapter`（session），提供 `get/set/remove/getJSON/setJSON`；舊存檔鍵名不變。
- `src/state/store.js`：`buildRunRecord(state)` 收斂 seed、mode、quest、character、talent、anomaly、route、ending、shards、bond、turnsUsed、score、echoes、keyChoices、party、devDirty、endedAt 等乾淨欄位；`onRunEnded(record)` 目前只保存最後一筆於記憶體供開發者模式檢視，不寫正式存檔、不上傳。`src/ui/end.js` 的 `endRun`／`endTavern` 結算時呼叫 `onRunEnded(buildRunRecord(S))`。**未實作**歷史通關紀錄頁與帳號登入（Supabase），符合本階段範圍。
- `src/state/mutations.js` 新增集中狀態操作：`adjustHp`、`adjustStat`（只允許 gold／sup／shards／bond）、`addCompanion`、`removeCompanion`、`consumeSkill`。

### 開發者模式（`?dev=1`，`src/dev/devPanel.js`）

- 跳區 1–3、跳守護者試煉、跳歸還之門（碎片不足補到 3）、以事件 ID 跳幕（如 `liar`／`faction`／`chain_liar3`）。
- 強制下次 d20（20／1／自訂）：`rollCheck` 讀 `S._devForceD20`，夾在 1–20，使用一次後清除。
- 增減 HP／金幣／補給／碎片／羈絆。
- 意圖診斷：對最近輸入（或指定文字）跑 `IntentParser.parse` → `LogicJudge.judge`，並列 party、partyLeft、metNpc、shards、devDirty 等 facts。
- `devDirty` 隔離：dev 修改後 `S.devDirty = true`；`saveGame()` 直接 return 不污染正式存檔，`saveCodex`／`codexUnlock` 不寫正式圖鑑，`awardGrace` 回傳 0 不給恩賜點數。副作用：dev 跳轉後重新整理會回到 dev 前存檔，屬刻意隔離。非 `?dev=1` 不顯示。

## 三、第三節逐項對照

標示：＝本次重構中修復；＝v61–v63 已修、本次逐項驗證未改壞；＝程式面已處理、視覺需實機確認。

### 功能

| 項目 | 狀態 | 說明 |
|---|---|---|
| 守護者 answer 路徑亂答絕不掉回 `rollCheck` | | 明確答題前綴原已有 fix61 守衛；本次在 `story/understand.js` 補齊：`GuardianPath` 判為 `answer` 且未命中線索（`logicSkip` 為 false）時，結算改為 `attr:null, dc:0, guessWrong:true`，不擲骰。單元測試涵蓋亂答判 miss 與 `path:"answer"`。 |
| 拒絕洛恩（凱恩同理）後營火／歸還之門／結局不寫同行 | | 抓到真 bug：`story/ledger.js` 的 `rebuild()` 在 `comp_bard` 事件進場就種 `song` 伏筆。已改為只認 `companion-join`（實際入隊）才種。營火回收本就檢查同伴在場；結局守門事實由 `gateKeeperIds()`／`leftIds()` 推導，離隊者不算守門同行。單元測試涵蓋洛恩／凱恩。 |
| 否定句判拒絕；沒說清只澄清、原地等待、不進 `resolveAction`、不給經驗、不結束幕 | | `negationKind` 與澄清路徑在 settlementGuard／present 已存在；單元測試驗證「我不要跟你走」不判成接受。 |
| 第 3 幕 liar 乾靴子線索詞與對比句免判定 | | `LOGIC_KEYS.liar` 原缺乾靴子詞彙；已補 strong（靴子是乾的、乾靴子、裙襬是乾的、沒涉過溪等）與 weak（靴子、乾的、涉過溪、裙襬），並在 `LogicJudge.judge` 加事實對比句免判定（證據＋對比詞、長度 ≥10）。單元測試兩句皆 pass。 |
| 非謎題幕不顯示推理免判定提示 | | `ui/spec.js` PUZZLE 集合與 `checkModeText` 包裝已存在；單元測試驗證。 |
| `S.awaiting`／開場生成鎖輸入 | | `story/supplement.js` 在 awaiting 且非 NPC 提問時鎖輸入框與行動鈕；`story/understand.js` 在說書人鋪陳開場（`pendingOpening`）時鎖住並顯示「說書人正在鋪陳這一幕……」，完成後自動恢復。 |
| 道具 toast 不覆蓋敘事 | | `useItem` 以 `pushStory("item", …)` 追加敘事列並附 delta，不覆寫當前幕敘事；toast 僅用於不可用／已達上限等提示。 |
| 權柄 1 次禁用「次數-1、威力+1」 | | `ui/hall.js` 已有 `noUses` 停用與文案「次數已達下限 1 次，不能再換」；`authApplyTrades` 本就守 `uses > 1`。單元測試驗證 1 次不降、3 次正常交換。 |
| Lv.1 owned 空不顯示「放回技能庫」 | | `ui/hall.js` 已區分 Lv.1 未解鎖第一格，顯示「升至 Lv.2 後解鎖第一格隨身權柄」等文案。單元測試驗證 `authorityPoints` Lv.1 為 0、Lv.2 為 1。 |
| 武器卸下 | | `ui/spec.js` 已有 `[data-unequip]` delegation：清裝備格、寫故事與 log、重渲染並開背包。 |
| 放棄確認倒數改清楚 | | `story/understand.js` 已改 15 秒確認窗、文案「確定放棄？再按一次」，文件層攔截避免兩套處理互相覆蓋。 |
| 旅途筆記移除「羈絆（隱藏）」 | | 全專案已無「羈絆（隱藏）」字樣；本次再把筆記文案「羈絆與 NPC 好感是隱藏數值」改為「羈絆與好感不會寫成數字」、「好感為隱藏數值」改為「好感不寫成數字」，去除系統字眼。 |
| 創角空名字／來歷不靜默塞無名旅人 | | `main.js` 已有提醒 toast 與二次確認（`dataset.emptyOk`），focus 使用 `preventScroll`。 |
| 靜態網域不連打 `/api/teller/health\|config` | | `teller/client.js` 的 `Teller.init` 只在 localhost／127.0.0.1／[::1] 才打 `/api/teller/health`；說書人之席與 NovelDesk 亦有 localhost 守衛。BYOK 直連不受影響。 |

### 介面（390／375／360）

| 項目 | 狀態 | 說明 |
|---|---|---|
| 觸控目標 ≥44px（含創角 +／-） | | 原 fix61 規則已撐住頂部按鈕與創角 +／-；本次在 `styles/fixes.css` 明確保證：所有 button／select／summary `min-height:44px`、狀態列按鈕 44×44、創角 +／- 44×44、輸入列 48px。實際量測需真機／瀏覽器確認。 |
| 守護者立繪不裁切、左右底線／名牌對齊 | | `fixes.css`：舞台 actor 底線統一 `bottom:3%`；守護者大立繪寬 `min(37%,336px,35dvh)` 隨舞台高度等比縮放、`object-fit:contain` 不裁切；名牌貼牌框。視覺需實機確認。 |
| focus `preventScroll`、進場不自動捲到底 | | 全專案 `.focus()` 改為 `.focus({ preventScroll:true})`（core／flow／seat／choices／dialogue／hall／present）；移除 `presentEvent`／`presentGuardian` 進場的 `stage.scrollIntoView` 無條件捲動，保留擲骰時舞台不在視野才捲回的條件式捲動。 |
| 手機輸入列好用 | | `fixes.css`：≤640px 輸入列 sticky 貼底、含 safe-area padding、輸入與按鈕 48px。 |
| 大廳返回列不壓插畫 | | `fixes.css`：≤640px 返回鈕改為靜態獨立列，不再絕對定位壓在橫幅上。 |
| 彈窗單層捲動、toast z-index 高於彈窗 | | `fixes.css`：彈窗卡 `overflow:hidden`＋flex，捲動只在 `#home-modal-body`（含 `overscroll-behavior:contain`）；toast `z-index:200`。 |
| 舞台背景 cover 裁邊條、第 10–16 幕不過暗 | | `fixes.css`：場景圖 `object-fit:cover` 置中填滿；舞台遮罩 opacity 降至.55。實際明暗需實機確認。 |
| 〈…〉／加值 +N／狀態背包 nowrap 防孤字 | | `fixes.css`：`.nw`、`.partytag`、抽屜頁籤 `white-space:nowrap`。 |

## 四、Build／Test／回歸實際結果

- `npm run build`：成功。`index.html` 5,186,985 chars／25,438 lines；`web/index.html` 5,213,853 chars／25,900 lines；build 內含串接後 script 語法檢查。
- `node --check`：`src/**/*.js`、`scripts/*.mjs`、`server.js` 全數通過（無 FAIL 輸出）。
- `npm test`（`node --test tests/*.test.mjs`）：**13 pass、0 fail**。涵蓋骰子基礎、守護者亂答不擲骰、守護者證據句、拒絕洛恩／凱恩事實、否定句、注入攔截、乾靴子免判定、非謎題幕提示、1 次權柄、Lv.1 邊界、StorageAdapter、buildRunRecord／onRunEnded。
- jsdom 冒煙（兩份 built HTML）：載入無錯誤、`GAME_VERSION === "v63"`、模擬開局進入 interlude、hp 100、errors 0。
- CSS 快照：`node dev/測試工具/css-snapshot.js` 零差異（desktop-1100／390／375／360，49 selector × 53 屬性），exit 0。
- `boundary63.js`（built `index.html`）：31 pass、0 fail。
- built HTML 檢查：`createElement("style")` 兩份皆 0；補丁 style id 兩份皆 0；`src/engine`／`src/data` 無 DOM 引用（grep 無輸出）。

### 既有回歸（`dev/測試工具/`）

原始執行（未改斷言前）失敗原文摘要：`boundary59` 30 pass／1 fail（`FAIL 版號 v59 :: v63`）；`full59` exit 0，3/3 到結局（兩份 HTML 皆 `ending:"return-memory", turns:16, shards:3`）；`ui59` FAIL 版號 v59、FAIL ui56+ui58 style 注入，隨後因讀不到 `ui58-style` 拋 `TypeError: Cannot read properties of null (reading 'textContent')` 中止；`llm55` FAIL 版號 v55 後拋 `ReferenceError: CHEAT_RE is not defined`（此為重構抽取 `prompts.js` 命名空間時漏匯出的真 bug，已修：`TellerPrompts` 匯出 `CHEAT_RE`、`byok.js` 以別名接回）；`seat56` 13/17（版號 v56、入座真測試、session 金鑰、離席後重新入座 4 項 FAIL，後三項同因 `CHEAT_RE` bug）；`cat-intent-proxy-check` exit 1，`AssertionError`：多帶 `reward:100` 的提案預期回 `{ ok:false, error:"quest-format" }`，實際回 `ok:true` 並接受提案。此腳本測的是 `server.js` 代理驗證，`server.js` 與重構前備份 `diff -q` 無差異，屬既有行為、非本次重構造成，未擅自改 server 行為，列為已知問題待決策；`cat-core-check` exit 1，`Error: spawnSync chromium ENOENT`，本環境無 Edge／Chromium，屬環境限制。

最小更新的過時斷言（不刪弱行為斷言）：`boundary59`／`ui59`／`llm55`／`seat56` 版號斷言 v59／v55／v56 改 v63；`ui59` 的「ui56+ui58 style 注入」改為「無動態 style 注入」（斷言兩 id 不存在），CSS 內容檢查改讀全部 `<style>` 標籤文字串接（原讀 `ui58-style`／`ui57-style`），其餘 CSS 內容與 computed-style 斷言不變。

更新後重跑結果：`boundary59` **31 pass、0 fail**；`ui59` **32/32**（desktop＋mobile，choice minHeight 44px、input／send 48px，主支線同規格）；`llm55` **15/15**；`seat56` **17/17**（入座真測試、離席、重新入座、無 LLM 主線到結局零請求、找貓退規則不發請求）；`full59` 維持 exit 0、3/3 到結局；`cat-intent-proxy-check` 維持上述既有失敗；`cat-core-check` 維持環境限制（無 Chromium）。

補修（子代理逐項驗證後）：凱恩門前送行改查陣營幕 check 紀錄（幫忙分糧成功才出現，拒絕／逃離／動手不出現）；結局洛恩琴聲完整加查不在 `partyLeft`（中途離隊不寫）；營火第二段未遇凱恩不哼凱恩那段；創角表單改動清除 `emptyOk` 確認；道具使用成功補 toast 回饋（敘事列保留）；`fixes.css` 補 `.pack-detail button`／`.drawer-head button` 44px 與矮視窗（max-height:720px）立繪 dvh 上限。守護者承諾句型帶答題前綴的漏洞已由 answer 路徑守衛覆蓋（明確前綴判 answer、未命中線索不擲骰）。重構前基線對照：full59 基線曾 flaky 崩潰（alloc-avg null），重構後 3/3 到結局；ui59／llm55／seat56 基線在開頭即崩潰（版號／注入 id／全域未就緒），重構後全數通過。

dev 冒煙（jsdom，`?dev=1`）：開局後 `renderDev()` 顯示流程跳轉／強制 d20／數值增減／意圖診斷控件；`devForceD20(20)`＋`devAdjust("gold",5)` 後 `devDirty` 由 false 變 true；`devJumpEvent("liar")` 成功跳幕；errors 0。

## 五、已驗證 vs 未驗證

已驗證（程式面）：build 兩份單檔、語法檢查、單元測試 13 項、jsdom 開局冒煙、boundary59 31/31、ui59 32/32、llm55 15/15、seat56 17/17、full59 3/3 到結局、CSS 快照零差異、動態樣式與補丁 style id 清零、capture-wrap 清零、engine／data 純淨、存檔鍵名相容字串存在。

未驗證（受環境限制，不宣稱做過）：
- 真手機 390／375／360 實機排版、觸控手感、輸入法與 sticky 輸入列表現。
- 真瀏覽器視覺：守護者立繪裁切與名牌對齊、大廳返回列、舞台背景與第 10–16 幕明暗、彈窗捲動手感。
- 真模型：BYOK 真金鑰完整一輪、說書人入座／離席端到端。
- `cat-core-check.js` 需要 Edge／Chromium 執行檔，本環境未找到（`which chromium/google-chrome/microsoft-edge` 皆無），如實列為環境限制，未假裝通過。
- CSS 快照為 cascade 勝出宣告比對（jsdom 無真 layout、動態 pseudo 與暗色/reduced-motion 規則不在快照範圍，靠人工 selector 分析）；真瀏覽器 computed-style 與實機視覺仍待確認。

## 六、已知風險

1. 函式覆寫鏈已清零（capture-wrap 201→0）；feature 層行為改由具名 hook stage 組成，新增/搬移 stage 時須注意 order（MANIFEST 位置）與專屬管線插入點，並重跑冒煙與 boundary/ui/llm/seat/full 回歸。dispatcher 於全部模組載入後安裝：載入期以值捕捉公開函式引用的新程式碼會拿到 Core 而非管線（init 的 DOMContentLoaded 已改為呼叫時查全域），新增事件綁定請用 `function(){ fn(); }` 形式。
2. `!important` 已降至 9 個（逐項理由見第二節）；改 CSS 後請跑 `node dev/測試工具/css-snapshot.js` 比對，刻意變更視覺時以 `--write-baseline` 重產並在提交說明列差異。
3. 模組串接保留全域 scope 以相容既有存檔與 jsdom 回歸工具，依賴 manifest 順序；順序錯誤會在 build 後冒煙／回歸現形，不會靜默通過。
4. `devDirty` 存檔隔離為刻意行為：dev 跳轉後重新整理回到 dev 前存檔。
5. Web 版 meta 與 WebTeller 含網頁版串接所需識別字；玩家可見文案已檢查不含開發工具字樣，兩者需區分看待。
6. 本階段停在本地：未 push GitHub、未發布 Artifact、版號維持 v63，等待 Code Review 與實玩驗收。

## 七、交付前靜態檢查（2026-12-19）

- 全域重名檢查：新增 `dev/測試工具/top-level-duplicates.js`（tokenizer + brace depth 掃描 build MANIFEST 串接檔案的頂層 function/var/let/const/class）。初查發現 1 組重名：`lastStageKey` 於 `src/ui/stage.js` 重複 `var` 宣告兩次（同值初始化、無行為影響），已刪去重複宣告。複查：index 串接 58 檔、頂層宣告 627 個、唯一名稱 627、重名 0；web 串接 59 檔、628 個、唯一 628、重名 0。
- Hook 清查：`registerHookStage` 呼叫共 188 處（另 1 處為 `src/core/hooks.js` 定義本身），分布 story/core 38、story/bridge 26、story/ledger 19、story/supplement 18、story/voice 17、assets/artExtra 15、story/understand 12、story/flow 11、story/conditions 10、quests/catActions 6、ui/stage 3、story/heal 3、state/traveler 3、ui/layout 2、ui/drawer 2、ui/hall 1、teller/novel 1、dev/devPanel 1。`src/engine/` 與 `src/data/` 內 `registerHookStage` 0 處，`document.`/`window.`/`localStorage`/`sessionStorage`/`$(` 引用 0 處。
- Git/暫存清查：本地工作副本無 `.git`（zip 解壓副本），無法以 git status 查追蹤狀態；`.gitignore` 已涵蓋 `.env*`（保留 `.env.example`）、`node_modules/`、`*.zip`，`dev/測試工具/.gitignore` 涵蓋 `out/`。本地無 `.env` 檔；`dev/測試工具/node_modules/`（約 15MB）與 `dev/測試工具/out/`（約 912KB 測試輸出）存在於本地但屬忽略範圍，交付選檔明確排除。
- 交付前重跑：`npm run build` 成功（index 5,186,959 chars／web 5,213,827 chars）；`npm test` 13/13；boundary59 31/31；ui59 32/32；llm55 15/15；seat56 17/17；css-snapshot 零差異（1100/390/375/360）；full59 結果見交付回報。

## 八、Phase 1 收尾修補（2026-12-19，依驗收報告第五節）

- 問題 1 `S.shards > 3` RangeError：`status.js` 顯示夾 0..3；`adjustStat("shards")` 上限 3；三處獲得碎片（resolver 守護者勝利、mutations 血契與交易）改 `Math.min(3, …)`。
- 問題 2 devDirty 結算隔離：`clearFactor` dev 局只算倍率不寫 meta 通關次數；`syncTravelerFromRun` dev 局直接返回；`endTavernCore` dev 局不寫 m.quests、不刪 SAVE_KEY；`endRunCore` dev 局不寫 PREV_KEY、不刪 SAVE_KEY。
- 問題 3 360px 抽屜頁籤：fixes.css 新增 `@media (max-width:420px)`，頁籤欄寬 1.35fr/1fr/1fr/1fr、字級 0.78rem、letter-spacing 0、padding 8px 2px、min-height 44px 維持。css-snapshot 差異僅 mobile 390/375/360 抽屜頁籤鈕 font-size/letter-spacing/padding 共 15 處（預期內），baseline 已更新後零差異。
- 問題 4 server 白名單：`QuestIntentProtocol.normalize` 根物件／step／suggestedCheck 欄位白名單檢查，多帶 reward 等未知欄位回 null；cat-intent-proxy-check 通過。
- MANIFEST：core/installHooks.js 移至 dev/devPanel.js 之後（最後一位）。
- 新增單元測試：S.shards 上限、devDirty clearFactor 不寫正式通關次數（npm test 13→15）。
