# apply26／apply27 說明（2026-12-14）

## apply26：第 10 項「另一段時光」（本機版和網頁版都有）
- 走完一次主線（任何旅人 `clears.main > 0`）後，他界之門多出「三十年前的回響大陸」和「鏡之彼岸」。
- `ERA_DEFS`：每段時光的名稱、世界異象（三十年前固定 harvest、鏡之彼岸固定 fog）、開場、結局最後一句、六區地名、三位霧中之人的稱號與台詞。
- `ERA_SUBS`＋`eraDeep`：把區域資料、區域線索裡的原本字句（沉沒王城、灰燼集市、水淹到腳踝……）換成那段時光的版本。
- `applyEra(era)`：開局時換掉 REGIONS、REGION_CLUES、NPCS；`applyEra(null)` 還原。讀檔時依 `S.era` 重套。
- 通關紀錄記成 `main-past`／`main-mirror`；圖鑑新增 `eras` 類別「另一段時光」（8 格）。舊存檔沒有這些欄位也能讀。
- 用法：`python3 apply26.py index.html web/index.html`

## apply27：第 9 項「說書人之席」（只在本機版）
- `apply27.py`：在本機版大廳加圖示與設定面板；遇到 `web/` 路徑會自動跳過，網頁版不含這段程式。
- `apply27_server.py`：`server.js` 改成可在執行中換說書人；新增 `/api/teller/config`、`/api/teller/config/test`，只接受本機。
- 之後另外手動在 `server.js` 加上讀 `.env` 的區塊和檔頭說明（與 `llm/server.groq.js` 相同寫法）。
- 用法：`python3 apply27.py index.html web/index.html`、`python3 apply27_server.py server.js`

## apply28_web.py（網頁版說書人之席）
把網頁版原本「一律關閉說書人」的覆寫，換成 WebTeller：在 claude.ai 頁面用 `sample` 能力呼叫玩家自己的 Claude，提示詞與檢查從 server.js 複製；失敗、拒絕授權、額度用完都退回規則引擎。發布時頁面要先宣告 `capabilities: {sample:{}}`。
