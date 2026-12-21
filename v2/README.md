# 迴響大陸 新版（v2）

舊版程式留在這個分支的根目錄，沒有動；新版的東西都放在 `v2/` 裡。

| 位置 | 內容 |
|---|---|
| `config/balance.json` | 所有數值（身分、心印、憶獸、地區、價格、機率、目標範圍）。遊戲和模擬都讀這一份 |
| `config/proposals/` | 模擬後的數值調整建議，只是建議，沒有改進 `balance.json` |
| `engine/` | 規則引擎：擲骰、判定、戰鬥、一局的流程。玩家的選擇交給「策略」物件（遊戲裡是真人，模擬裡是自動打法） |
| `sim/` | 整局模擬：四種打法、計畫檔、統計、報告產生器 |
| `docs/模擬報告.md` | 2026-12-21 的整局模擬報告 |

跑模擬（需要 Node 18 以上）：

```
node v2/sim/make-plans.mjs
node v2/sim/simulate.mjs v2/sim/plans/main.json out/main.json
```

同樣的設定檔和種子，跑出來的數字一模一樣。
