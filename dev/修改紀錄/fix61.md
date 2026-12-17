# v61 Antigravity 問題文件全排查修復（2026-12-18，基於 v60 封面桌面石門）
文件 upload-70cdba1d.md 逐項驗證後修復，兩份 html 同步、存檔相容、版號 v61。整合 apply61.py（冪等）。

已修（屬實）：
- 守護者明確答題（我的回答是：）亂答不擲骰、走失敗結算不給碎片；承諾等其他路線仍可擲骰。
- 拒絕洛恩：song 只在入隊種、重建依 companion-join、營火查在隊；門前凱恩查 faction 發生、洛恩查在隊；結局洛恩查曾入隊。
- 否定句：明確拒絕清 unknown 走 disengage 不印沒說清；真 unknown 澄清不結算不耗回合。
- 推理：liar 靴子/裙襬乾+沒涉溪+說謊型式直過，否定不直過；提示文案真謎題幕保留、其餘改證據+決定。
- 繼續鎖輸入（無 NPC 提問對象）；awaiting 提示改 toast；道具/換裝改 item 類型不覆蓋主敘事。
- 權柄次數下限按鈕禁用明示；Lv1 cap=0 文案三處+大廳副標分流。
- 放棄確認 6 秒改 15 秒+「再按一次」明示；卸下鈕+equipOff 狀態不自動裝回；羈絆標籤改「與這片土地的牽絆」；創角空值先提示再確認；靜態網域不打 /api（health/config/novel，localhost 才探，BYOK 不受影響）。
- UI：守護者/主角寬受舞台高約束、狀態列與小按鈕 44px（html body 權重壓舊層）、屬性鈕 44px+手機 3 欄、overflow-x clip 保 sticky、toast z120、返回鈕手機獨立頂列、avatar-row 不內捲、孤字 nowrap/balance、舞台 dim 減輕、scrollDialogue 不搶舞台、propArt 未知不貼背景圖。

不屬實/文件需修正：
- 「求求你告訴我真相吧」雙重輸出規則模式不重現（只有魅力擲骰），未修；LLM 模式未驗。
- 進場自動捲到底部輸入框不屬實（進場 scrollIntoView 舞台）；真問題是 scrollDialogue 搶畫面，已修。
- 雙捲軸文件過時（v58 已單層）；返回鈕壓金菱形幾何不成立，仍改獨立頂列。
- config 自動 404 不屬實（只有手動其他請法），一併加門檻。
- 權重數字文件寫錯，結論屬實。

驗證：regression61 兩份各 20/20、boundary61 兩份 31/31、ui61 兩份 36/36（桌面1100+手機390結構）、full61 三輪見回報。
未驗：真瀏覽器/真手機目視與 sticky/fixed、LLM 模式求求你、找貓完整一輪、真金鑰。
