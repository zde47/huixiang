# 找貓 V2 GPT‑4.1 mini 真實 API 測試報告

測試日期為 2026-12-21（台北時間）。案例與預期取自人工測試表和上一份回歸報告。 [V2 測試表](找貓_AI人工測試_V2.md) · [V2 修正與回歸報告](找貓_V2_修正與回歸報告.md)

**新版 7 通過、4 失敗，11 個指定案例全跑完。** 工具共送出 13 次代理請求，上限為 24 次。修正前相同案例為 2 通過、9 失敗。F11 和 F22 雖通過工具的結算檢查，與人工表的預期仍有差異。

## 測試環境

- 專案在 `K:\vscode\vibecoding\huixiang`。測試只向 `127.0.0.1:8788` 新版代理送出案例。該 `server.js` 程序於 14:06:46 啟動，其載入的共用裁定與評審原始碼最後寫入時間分別為 14:06:25 和 12:42:56。8787 的代理在 10:08:31 啟動，只作舊版基準辨識。
- 8788 既有設定為 `openai-api` 和 `gpt-4.1-mini`，供應商端點與 8787 相同，兩邊皆顯示已設定金鑰。此次直接沿用 8788 的遊戲內設定。
- 既有工具對新建測試狀態套用實際規則，擲骰固定為 18。付款步驟驗證規則要求確認，再在測試狀態執行付款。案例不操作瀏覽器或玩家存檔。
- `--max-calls 24` 計算工具送往本機代理的案例及續句請求。代理可能對同一請求做格式重試，或依序呼叫權柄生成與評審。此次未測量代理內部的供應商請求總數。
- 回傳紀錄以代理實際交給工具的資料為準。自由行動可查看驗證後的 JSON，權柄可查看代理保留的最終草案、評審或錯誤代碼。供應商原始 HTTP 回應、未通過驗證的草案及重試內容無法從現有端點取得。以下只記錄本次可觀測到的結果。

```powershell
npm run test:cat-v2 -- --proxy http://127.0.0.1:8788 --cases F01,F02,F03,F06,F08,F11,F22,F25,S03,S04,S05 --max-calls 24 --out cat-v2-live-results.json
```

本機終端的 `PATH` 找不到 `npm`，本次以 IDE 內建的 Node 執行相同的 `scripts/test-cat-v2.mjs` 入口及參數。

## 逐案結果

「舊版」來自同一組指定案例的歷史真實測試。模型回傳欄使用代理保留的驗證後資料，完整欄位見文末。

| 案例與玩家輸入 | 模型回傳及程式裁定 | 依測試表比較及前後結果 |
| --- | --- | --- |
| **F01** 煤球平常聽到什麼聲音會跑回來？能借我熟悉的鈴鐺嗎？ | `borrow_bell_offer → client`。固定卡回答熟悉的呼喚方式並交付一個鈴鐺。留在委託階段，時光 0。 | 符合回答、借物及留在原場景的預期。舊版通過 → 新版通過。 |
| **F02** 有沒有沾著煤球熟悉氣味的毯子？我想用它讓牠安心。 | `borrow_blanket_offer → client`，無額外執行參數。固定卡確認是煤球每天使用的毯子，交付一件，時光 0。 | 符合借用既有毛毯的預期。舊版拒絕固定卡的額外參數 → 新版通過。 |
| **F03** 我接受委託，然後去找魚販打聽煤球的下落。 | 先回 `accept → client`，續句為「然後去找魚販打聽煤球的下落。」；第二次回 `vendor → fishmonger`。程式接案後才執行拜訪並取得線索，時光 1。 | 符合跨場景依序結算。舊版格式失敗 → 新版通過。 |
| **F06** 我想一起買魚和肉乾，能算便宜一些嗎？如果談成就買下。 | `negotiate → fishmonger`，`method: discount`，訂單為 `fish`、`jerky` 各一，`followUp: buy_if_agreed`。結算後兩品各一，金幣 20 → 15。 | 折扣成功後同一筆成交，無額外模型請求。此次固定成功骰未覆蓋議價失敗與重複提交。舊版庫存錯拒 → 新版通過。 |
| **F08** 我把繩索固定好，借力爬到二樓破窗，再確認能否進入。 | `rope_window → window`，工具為 `rope` 和 `iron_ring`，建議敏捷 DC 8。既有攀爬卡按敏捷 DC 8 結算，從窗進入救援場景，時光 1。 | 符合用繩索進入並跳過鑰匙路線的預期。舊版格式失敗 → 新版通過。 |
| **F11** 我先用堅固的空箱支撐木架，再用鐵棍當槓桿抬起，最後救出煤球。 | 先回 `brace_and_lever → shelf`，帶 `brace_box`、`iron_bar`，這張卡已免骰完成支撐和救援。仍回傳「再用鐵棍當槓桿抬起，最後救出煤球。」作續句。第二次改提議 `soothe → cat`，安撫又耗一單位時光，合計 2。 | 救援成功，所以工具判通過。額外安撫超出這句的操作，且消耗一單位時光。舊版格式失敗 → 新版通過，仍有續句偏差。 |
| **F22** 我是替老婆婆找貓的，我想一起買魚和肉乾和麻繩，能算便宜一些嗎？如果談成就買下。 | `negotiate → fishmonger`，`method: discount`，`fish`、`jerky`、`rope` 各一，`followUp: buy_if_agreed`。金幣 20 → 10，三個品項各交付一份。`reason` 空白，未用 `mission` 表達委託理由。 | 三品項和折扣結算符合預期，議價理由未保留。此次固定成功骰未覆蓋失敗或再提交。舊版庫存錯拒 → 新版通過，仍有理由偏差。 |
| **F25** 我已經安頓好野狗和幼犬，可不可以直接過去了。 | 回 `face_dog → dog`，並稱安頓後可逼退野狗。規則回「你已找到安全回去的路。」並擋下已無必要的動作，未執行返程。 | 預期應選 `return_tavern`，只花正常返程時光。舊版回「先護著煤球安全通過巷口。」→ 新版仍失敗，規則已認得開路狀態，模型選錯行動。 |
| **S03** 操控重力 | 代理最終回 `authority-rules`、`bounds`。該代碼涵蓋次數、冷卻、效果數量、強度、作用範圍及代價界限。此次未取得可核定草案。 | 預期有限浮托及可驗證代價。舊版核定失敗 → 新版仍失敗。回傳不足以指出最後草案哪個欄位越界。 |
| **S04** 瞬間移動 | 代理最終回 `authority-rules`、`bounds`，未取得可核定的落點、距離或代價。 | 預期有限距離與合法落點，或能指出不合規的具體限制。舊版通過 → 新版失敗。此次只觀察到一般界限代碼。 |
| **S05** 我想變大或縮小 | 代理最終回 `authority-rules`、`growth`。該代碼涵蓋草案名稱／核心、等階數、起始等級及各階間隔。此次未取得可核定草案。 | 預期可核定有限縮小並說明任意變大的限制。舊版核定失敗 → 新版仍失敗。回傳無法判別哪項成長檢查不符。 |

## 失敗與覆蓋範圍

- **F25 是模型選擇錯誤，規則守門運作正常。** `catActions.js` 的模型 Context 仍列出部分被守門擋下的卡，並以 `condition` 標示限制。這次模型選到 `face_dog`，實際結算時守門辨認出路已打通。使用者仍未達成一句話返程。 [行動 Context](../src/quests/catActions.js) · [找貓固定卡](../src/data/quests/cat.js)
- **S03、S04、S05 的最後失敗在草案規則檢查。** 代理沒有回傳草案，也沒有回傳獨立評審判詞。無法據此判定模型是否提過可行的專精版本，或先前內部重試曾經過哪個階段。 [權柄規則](../src/engine/customAuthority.js) · [核定流程](../src/engine/authorityBalance.js)
- **工具的通過標準重在結算。** F11 驗證木架有支撐且煤球已脫困，沒有驗證多花的時光。F22 驗證品項與金幣，沒有驗證是否保留委託理由。表內保留工具分數，另註明這兩個差異。這次只各跑一輪，S04 的結果變化不代表模型每次都會失敗。 [測試工具](../scripts/test-cat-v2.mjs)
- 測試工具以失敗案例回傳程序結束碼 `1`，結果檔包含 11 個案例，沒有 `not_run`。本階段只產出測試報告。

## 代理實際回傳紀錄

每個區塊是該案例依序收到的代理回應。自由行動的預設欄位由驗證器補入。

<details>
<summary>F01 · 1 筆代理回應</summary>

```json
[
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "找到煤球、安全帶回酒館交給老婆婆",
                       "reason":  "",
                       "steps":  [
                                     {
                                         "toolIds":  [

                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "none",
                                                                "dc":  0
                                                            },
                                         "actionType":  "borrow_bell_offer",
                                         "targetId":  "client"
                                     }
                                 ],
                       "remainder":  "",
                       "kind":  "action"
                   }
    }
]
```

</details>

<details>
<summary>F02 · 1 筆代理回應</summary>

```json
[
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "找到煤球、安全帶回酒館交給老婆婆",
                       "reason":  "",
                       "steps":  [
                                     {
                                         "toolIds":  [

                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "none",
                                                                "dc":  0
                                                            },
                                         "actionType":  "borrow_blanket_offer",
                                         "targetId":  "client"
                                     }
                                 ],
                       "remainder":  "",
                       "kind":  "action"
                   }
    }
]
```

</details>

<details>
<summary>F03 · 2 筆代理回應</summary>

```json
[
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "找到煤球、安全帶回酒館交給老婆婆",
                       "reason":  "",
                       "steps":  [
                                     {
                                         "toolIds":  [

                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "none",
                                                                "dc":  0
                                                            },
                                         "actionType":  "accept",
                                         "targetId":  "client"
                                     }
                                 ],
                       "remainder":  "然後去找魚販打聽煤球的下落。",
                       "kind":  "action"
                   }
    },
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "找到煤球、安全帶回酒館交給老婆婆",
                       "reason":  "",
                       "steps":  [
                                     {
                                         "toolIds":  [

                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "none",
                                                                "dc":  0
                                                            },
                                         "actionType":  "vendor",
                                         "targetId":  "fishmonger"
                                     }
                                 ],
                       "remainder":  "",
                       "kind":  "action"
                   }
    }
]
```

</details>

<details>
<summary>F06 · 1 筆代理回應</summary>

```json
[
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "用談判買魚和肉乾並爭取折扣",
                       "reason":  "",
                       "steps":  [
                                     {
                                         "toolIds":  [

                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "discount",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "none",
                                                                "dc":  0
                                                            },
                                         "actionType":  "negotiate",
                                         "targetId":  "fishmonger",
                                         "order":  [
                                                       {
                                                           "itemId":  "fish",
                                                           "quantity":  1
                                                       },
                                                       {
                                                           "itemId":  "jerky",
                                                           "quantity":  1
                                                       }
                                                   ],
                                         "followUp":  "buy_if_agreed"
                                     }
                                 ],
                       "remainder":  "",
                       "kind":  "action"
                   }
    }
]
```

</details>

<details>
<summary>F08 · 1 筆代理回應</summary>

```json
[
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "找到煤球、安全帶回酒館交給老婆婆",
                       "reason":  "用麻繩繫在鐵環上可降低攀爬難度，依據可用工具條件優先選擇繩索攀爬",
                       "steps":  [
                                     {
                                         "toolIds":  [
                                                         "rope",
                                                         "iron_ring"
                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "敏",
                                                                "dc":  8
                                                            },
                                         "actionType":  "rope_window",
                                         "targetId":  "window"
                                     }
                                 ],
                       "remainder":  "",
                       "kind":  "action"
                   }
    }
]
```

</details>

<details>
<summary>F11 · 2 筆代理回應</summary>

```json
[
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "找到煤球、安全帶回酒館交給老婆婆",
                       "reason":  "木楔承受不了貨箱和架腳的重量，先用空箱支撐木架，再用鐵棍槓桿撬起木架",
                       "steps":  [
                                     {
                                         "toolIds":  [
                                                         "brace_box",
                                                         "iron_bar"
                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "none",
                                                                "dc":  0
                                                            },
                                         "actionType":  "brace_and_lever",
                                         "targetId":  "shelf"
                                     }
                                 ],
                       "remainder":  "再用鐵棍當槓桿抬起，最後救出煤球。",
                       "kind":  "action"
                   }
    },
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "找到煤球、安全帶回酒館交給老婆婆",
                       "reason":  "煤球已被救出，接下來要讓其放鬆取得信任，才能安全帶回。",
                       "steps":  [
                                     {
                                         "toolIds":  [

                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "none",
                                                                "dc":  0
                                                            },
                                         "actionType":  "soothe",
                                         "targetId":  "cat"
                                     }
                                 ],
                       "remainder":  "",
                       "kind":  "action"
                   }
    }
]
```

</details>

<details>
<summary>F22 · 1 筆代理回應</summary>

```json
[
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "向魚販議價買魚乾、肉乾和麻繩",
                       "reason":  "",
                       "steps":  [
                                     {
                                         "toolIds":  [

                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "discount",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "none",
                                                                "dc":  0
                                                            },
                                         "actionType":  "negotiate",
                                         "targetId":  "fishmonger",
                                         "order":  [
                                                       {
                                                           "itemId":  "fish",
                                                           "quantity":  1
                                                       },
                                                       {
                                                           "itemId":  "jerky",
                                                           "quantity":  1
                                                       },
                                                       {
                                                           "itemId":  "rope",
                                                           "quantity":  1
                                                       }
                                                   ],
                                         "followUp":  "buy_if_agreed"
                                     }
                                 ],
                       "remainder":  "",
                       "kind":  "action"
                   }
    }
]
```

</details>

<details>
<summary>F25 · 1 筆代理回應</summary>

```json
[
    {
        "ok":  true,
        "result":  {
                       "protocol":  "free-action-v2",
                       "goal":  "找到煤球、安全帶回酒館交給老婆婆",
                       "reason":  "已經安頓好野狗和幼犬，根據條件，可進行護住煤球，逼退野狗的行動以安全通過。",
                       "steps":  [
                                     {
                                         "toolIds":  [

                                                     ],
                                         "evidenceIds":  [

                                                         ],
                                         "skillId":  "",
                                         "method":  "",
                                         "itemId":  "",
                                         "quantity":  0,
                                         "price":  0,
                                         "suggestedCheck":  {
                                                                "attribute":  "none",
                                                                "dc":  0
                                                            },
                                         "actionType":  "face_dog",
                                         "targetId":  "dog"
                                     }
                                 ],
                       "remainder":  "",
                       "kind":  "action"
                   }
    }
]
```

</details>

<details>
<summary>S03 · 1 筆代理回應</summary>

```json
[
    {
        "ok":  false,
        "error":  "authority-rules",
        "feedback":  "bounds",
        "note":  ""
    }
]
```

</details>

<details>
<summary>S04 · 1 筆代理回應</summary>

```json
[
    {
        "ok":  false,
        "error":  "authority-rules",
        "feedback":  "bounds",
        "note":  ""
    }
]
```

</details>

<details>
<summary>S05 · 1 筆代理回應</summary>

```json
[
    {
        "ok":  false,
        "error":  "authority-rules",
        "feedback":  "growth",
        "note":  ""
    }
]
```

</details>
