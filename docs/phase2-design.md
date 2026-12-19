# Phase 2 設計：通關紀錄、Supabase 登入與跨端安全合併

> 基線：`main` `7f25570`（v63）｜分支：`feat/phase2-auth-history`｜依據：《Phase 2 技術規格書》
> 本文件是實作前寫下的架構契約，實作與測試以此為準；與規格書衝突時以規格書為準。

## 1. 新增模組與 MANIFEST 插入順序

| 順序位置（插在誰之後） | 模組 | 職責 | 可依賴 |
|---|---|---|---|
| `core/hooks.js` 之後 | `config/supabase.js` | 只放 `SUPABASE_URL`、`SUPABASE_ANON_KEY`（公開 publishable key）與 `supabaseConfigOk()` 檢查 | 無 |
| `state/store.js` 之後 | `state/history.js` | `RunHistory`：`huixiang_runs_v1` 本機通關紀錄（正規化、去重、倒序、上限 50、配額防爆）與 dev 記憶體紀錄 | `StorageAdapter` |
| `state/traveler.js` 之後 | `cloud/merge.js` | `CloudMerge`：純函式合併邏輯（圖鑑聯集、紀錄聯集、meta／存檔合併計畫、三方基準判斷）。無 DOM／網路／儲存 | 無 |
| 同上 | `cloud/supabaseClient.js` | `makeSupabaseClient(opts)`：原生 `fetch` 的 Auth（`/auth/v1/*`）＋ PostgREST（`/rest/v1/*`）、PKCE、callback 解析、session 自動續期 | 注入 `fetch`／`storage` |
| 同上 | `cloud/sync.js` | `makeCloudSync(opts)` 與全域 `CloudSync`：同步狀態機、套用合併結果、離線降級 | `CloudMerge`、`RunHistory`、`StorageAdapter` |
| 同上 | `ui/history.js` | 大廳「旅途史冊」彈窗：篩選、清單、單筆細節、複製文字／JSON | `RunHistory` |
| 同上 | `ui/account.js` | 大廳「旅人帳號」彈窗、狀態列、衝突「同步合併選擇」彈窗、`init` hook 開機處理 OAuth callback | `CloudSync` |

`core/installHooks.js` 仍是最後一個。新模組全部用行首單行 `import`／`export`，串接後的頂層名稱以 `RunHistory`、`CloudMerge`、`CloudSync`、`makeSupabaseClient`、`openRunHistory`、`openAccount` 等不與既有名稱衝突（`top-level-duplicates.js` 驗證）。刻意不用 `history` 這個名字（會遮蔽 `window.history`）。

分層：`src/engine/`、`src/data/` 不動；所有持久化經 `StorageAdapter`；網路只在 `src/cloud/`。

## 2. 介面契約

### 2.1 通關紀錄（`state/store.js`、`state/history.js`）

- `newClientRunId()`：`crypto.randomUUID()`，無則 `"r" + 時間36進位 + 亂數`。
- `newRun()`：`S.runId = newClientRunId()`；`loadGameCore()` 對沒有 `runId` 的舊存檔補發一次（下次 `saveGame` 寫回）。找貓局另有 `questRun.runId`，`S.runId` 仍是紀錄鍵。
- `buildRunRecord(state)` 新增 `clientRunId`（`state.runId` → `state.questRun.runId` → 舊存檔以種子＋旅人＋幕數＋結局雜湊出的穩定值），其餘欄位不變；不含 `log`、`story`、圖資。
- `onRunEnded(record)`：
  - 一律保存於 `lastRunRecord`（`?dev=1` 檢視用）。
  - `record.devDirty === true` → 只進 `RunHistory.devRuns`（記憶體、上限 20），**不寫** `huixiang_runs_v1`、**不上傳**。
  - 否則 `RunHistory.add(record)`；新增成功且 `CloudSync` 存在時 `CloudSync.afterRunEnded(record)`（未登入是 no-op）。
- `RunHistory`：
  - `list()`：讀 `huixiang_runs_v1`，過濾壞資料，依 `endedAt` 倒序。
  - `add(rec)` → `{ added, reason }`：拒收 `devDirty`／缺 `clientRunId`；同 `clientRunId` 不重複；寫入前 `normalize`（字串截長、抉擇與回響各留 12 筆）；保留 50 筆；`setItem` 失敗（`QuotaExceededError`）時逐步砍半重試，仍失敗回 `reason:"quota"`，不拋錯。
  - `mergeIn(list)`：雲端拉回的紀錄聯集進本機（同一套去重與上限）。
  - `get(id)`、`devRuns()`、`pushDev(rec)`。

### 2.2 三個結算點

| 結算點 | 呼叫 | 冪等保證 |
|---|---|---|
| `endRunCore` | 既有 `onRunEnded(buildRunRecord(S))` | `SettlementStages.endRunGate` ＋ `clientRunId` 去重 |
| `endTavernCore` | 既有 | `SettlementStages.endTavernGate` ＋ 去重 |
| 找貓 `creditResult` | **新增**：只在第一次寫入 `meta.questSettlements[id]` 的分支呼叫 `onRunEnded(buildRunRecord(state))` | `questSettlements` 收據（`finish()` 重試、`beforeNewRun()` 補結算、讀檔重進結算頁都不會再記）＋ 去重 |

### 2.3 Supabase 用戶端（`cloud/supabaseClient.js`）

`makeSupabaseClient({ url, key, fetch, storage, now, location })` 回傳：

- `configured()`：URL 為 `https://*.supabase.co`（或 https 自架）且 key 存在；key 含 `sb_secret_`、或為 JWT 且 payload `role === "service_role"` 時視為**未設定**（拒用）。
- Header 規範（必守）：每個請求 `apikey: <publishable key>`；只有持有使用者 `access_token` 的請求才帶 `Authorization: Bearer <access_token>`；publishable key 永遠不進 `Authorization`。
- Auth：`signUp(email, pw, redirectTo)`、`signInPassword(email, pw)`、`sendOtp(email, redirectTo)`、`verifyOtp(email, token)`、`resetPassword(email, redirectTo)`、`updatePassword(pw)`、`googleUrl(redirectTo)`（產生 PKCE verifier 存本機、回傳 authorize URL）、`handleCallback(href)` → `{ handled, cleanUrl, error, recovery }`、`signOut()`（只清本機 session，伺服器登出盡力而為）、`session()`（到期前 60 秒自動 refresh，失敗回 null）、`user()`。
- REST：`rest(method, path, { body, prefer })`，未登入直接回 `{ ok:false, reason:"signed-out" }`，不發請求。
- 所有網路錯誤回 `{ ok:false, reason:"offline" | "http-4xx/5xx" }`，不拋錯。

### 2.4 同步（`cloud/sync.js`）

`makeCloudSync({ client, storage, merge, history, now, hooks })`；全域 `CloudSync` 以真實依賴建立，`hooks` 由 UI 提供：

- `available()`：非網頁版（`typeof WebTeller === "undefined"`）且 `client.configured()`。
- `status()` → `{ available, signedIn, email, state, lastSyncAt, message, pendingConflict }`。
- `syncNow({ reason })` → `Promise<{ ok, state, reason? }>`；同一時間只跑一個。
- `resolveConflict(choice)`：`choice = { save:"local"|"remote", travelerIds:[...] }` 或 `null`（稍後再決定）。
- `afterRunEnded(record)`：已登入時上傳該筆並排一次 `syncNow`（失敗不影響本機）。
- `signOut()`：清 session 與同步基準，不刪本機資料。

## 3. 首次登入／跨裝置安全合併狀態機

本機保存同步基準 `huixiang_sync_v1`：`{ userId, remoteAt, localHash, saveId, lastSyncAt }`。
`localHash` = meta＋active_save＋prev 序列化後的 FNV-1a；`remoteAt` = 上次同步時雲端 `client_updated_at`。

```
          ┌───────────┐ 未登入/未設定/網頁版
 idle ───►│ available?│──────────────────────────► local-only（不發請求）
          └────┬──────┘
               ▼
            pulling  ── 網路失敗/401 ──► error(offline)：低調提示，回 local-only，本機不動
               │ 取 player_profiles（自己的一列）＋ run_records
               ▼
            merging-union：codex 聯集、run_records 依 client_run_id 聯集（立即寫回本機）
               │
               ▼
            planning（三方基準）
               ├─ 無基準（首次）或 雲端變了＋本機也變了 ─► CloudMerge.planProfile()
               ├─ 雲端沒變、本機變了 ─────────────────► push-local
               ├─ 雲端變了、本機沒變 ─────────────────► pull-remote
               └─ 都沒變 ────────────────────────────► noop
               │
     planProfile 結果：
               ├─ local-only（雲端空）─► push-local
               ├─ remote-only（本機空）─► pull-remote
               ├─ auto（無衝突）───────► 套用合併後 meta/save，再 push
               └─ conflict ────────────► awaiting-choice（彈窗「同步合併選擇」）
                                              ├─ 選定 ─► resolving ─► push
                                              └─ 稍後再決定 ─► 本機不動、不 push meta/save，
                                                 保留 pendingConflict，下次同步再問
               ▼
            pushing：upsert player_profiles、補傳缺少的 run_records（ignore-duplicates）
               ▼
            synced：寫入新基準、刷新大廳
```

### 3.1 合併規則（`CloudMerge`）

- **codex**：`endings/npcs/guardians/regions/identities/eras/items/foes/sides`（以及其他物件型子分類）取聯集；`runs` 取大；`bestScore` 取大，`bestGrade` 跟著分數較高的一方（同分取等第較高）。
- **run_records**：依 `clientRunId` 聯集；本機保留最新 50 筆，雲端缺的全部補傳。
- **prev_run**：本機有則用本機，否則用雲端。
- **meta（無衝突時自動合併）**：旅人依 `id` 聯集，同 `id` 取進度高者（等級 → 經驗 → 技能數）；`quests` 每件取 `done` 大者與較佳判語；`questSettlements`、`catRouteHistory` 聯集；`grace`、`graceEarned`、`safebox.cap` 取大；`safebox.items`、`queue` 取「主側」（`graceEarned` 較高者，同分取本機）；`activeId` 優先本機、不存在則取第一位。
- **空判定**：meta 為 null，或沒有旅人、恩賜為 0、匣與佇列皆空、沒有委託紀錄。
- **active_save**：
  - 存檔的 `runId`（或 `questRun.runId`）已出現在通關紀錄 → 視為已結束的舊存檔，丟棄（避免把打完的局從雲端拉回來）。
  - 本機沒有存檔、但雲端存檔就是本機上次同步上去的那一局（`saveId` 相同）→ 本機已結束或刪除，推 null。
  - 兩邊同一 `runId` → 取進度較後者（`turnsUsed`、`questRun.revision`）。
  - 兩邊都有且 `runId` 不同 → **衝突**。
- **衝突條件**：存檔衝突，或旅人聯集後超過 3 位。

### 3.2 「同步合併選擇」彈窗

- 兩欄摘要（本機／雲端）：旅人姓名與等級、進行中存檔（旅人、主試煉或委託、第幾幕、碎片）、恩賜點數。
- 存檔衝突時：單選「保留雲端進行中進度」／「以本機進行中進度覆蓋」。
- 旅人超過 3 位時：勾選恰好 3 位；所選存檔的旅人自動勾選且鎖定，避免留下沒有旅人的存檔。
- 「確認合併」在選擇有效前停用；「稍後再決定」不改本機、不推送 meta／存檔。
- 圖鑑與通關紀錄的聯集在彈窗前已完成，不受選擇影響。
- 所有選項列 ≥ 44px；彈窗沿用 `#home-modal-body` 單層捲動。

## 4. 降級與安全

- 未設定（URL 或 key 空）、key 疑似密鑰、網頁版（`WebTeller` 存在）→ 帳號彈窗只顯示說明，不發任何請求，不報錯。
- `file:` 協定或無 `crypto.subtle` → 隱藏 Google 登入，Email 仍可用。
- 網路錯誤、Supabase 休眠、token 過期（refresh 失敗）→ 狀態「同步暫時失敗」，一次低調 toast，遊戲不受影響。
- 進行中的一局（`S.phase !== "ended"` 且在遊戲畫面）時，同步只做圖鑑與紀錄聯集，meta／存檔延後。
- 登出只清 session 與同步基準。
- `server.js` CSP `connect-src` 加 `https://*.supabase.co`。

## 5. 大廳 UI

- `.hall-icons` 由 7 格改 8 格（新增「旅途史冊」），桌機 4×2、手機 2×4，維持對稱。
- 「旅人帳號」做成圖示列下方的一條獨立按鈕（`#btn-account`），顯示「未登入 · 僅本機」或「信箱 · 同步狀態」；不放進圖示格，避免第 9 格破壞對稱。
- 旅途史冊：篩選「全部／主試煉／酒館委託」，每列顯示局數、旅人、判語等第與分數、結局、碎片、日期；點開看細節並可複製文字或 JSON。

## 6. 測試案例（`tests/phase2.test.mjs`）

1. `clientRunId`：`newRun` 風格狀態產出穩定 id；同一筆 `add` 兩次只存一筆；倒序與 50 筆上限；配額錯誤不拋。
2. `devDirty`：`onRunEnded` 不寫 `huixiang_runs_v1`、不呼叫雲端上傳，只進 dev 記憶體。
3. 找貓：在 vm 中載入 `catActions.js`，用待結算存檔跑 `beforeNewRun()`，`onRunEnded` 只被呼叫一次；重放同一收據不再呼叫。
4. 合併：codex 聯集、紀錄聯集、空側直接同步、同 runId 取較後、不同 runId 衝突、旅人超過 3 位衝突、已結束存檔丟棄、三方基準 push／pull／noop。
5. Header：未登入請求有 `apikey`、沒有 `Authorization`；登入後 `Authorization` 是使用者 token；publishable key 從不出現在 `Authorization`。
6. 降級：未設定不發請求、`sb_secret_` 被拒、離線回 `offline` 且本機資料不變。
7. PKCE：RFC 7636 範例向量；callback 解析與網址清理。
8. 靜態：`src/engine`、`src/data` 純淨；`src` 只有 `storage.js` 碰 `localStorage`／`sessionStorage`；`src` 與兩份建置產物沒有 `sb_secret_`、`service_role`、`GOCSPX`。

## 7. 上線前需要在後台確認的設定（程式碼無法代勞）

- Supabase → Authentication → URL Configuration：Site URL 與 Redirect URLs 要包含 `https://zde47.github.io/huixiang/`（Google 回跳、Email 確認、重設密碼都回到這個網址）。本機 `http://localhost:8787/` 若要測登入也要加進去。
- Supabase → Authentication → Providers → Google：填 Google 的 Client ID／Client Secret（只放在 Supabase 後台，不進前端）。
- Supabase → Authentication → Email Templates：若要用「驗證碼登入」，Magic Link 範本需含 `{{ .Token }}`；只有連結時，玩家點信中連結回到遊戲也會登入。
- `run_records` 的 `unique(user_id, client_run_id)` 與兩張表的 RLS 已依規格書建立；前端以 `on_conflict=user_id,client_run_id` 與 `Prefer: resolution=ignore-duplicates` 去重。
- `privacy.html` 聯絡信箱已填入（2026-12-19），可作為 OAuth 同意畫面的隱私權政策網址。

## 8. 已知取捨

- 恩賜點數在「兩邊都改過」的合併取較大值（不相加），避免同一筆點數在兩台裝置各算一次；代價是兩台各自新賺的點數不會疊加。
- 登入 session（access／refresh token）存在 `StorageAdapter`（localStorage），與官方 SDK 做法相同；登出即清除。
- 版號維持 `v63`（既有 ui59 以版號檢查建置），由審查端決定何時升版。
