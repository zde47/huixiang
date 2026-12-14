# apply21 之後的手動修正（未寫進 apply21.py 本體）

以下三處是套完 apply21 後，用一次性的 Python 小腳本直接改在 index.html 與 web/index.html 上的，apply21.py 本身沒有包含：

1. `clearFactor` 回傳的 `mult` 改為 `prevN > 0 ? 0.3 : 1`，失敗時也乘上去（避免「故意失敗」比「重複通過」拿得多）。
2. 新增 `clearNote()`：已通過過的試煉再失敗時，結算顯示「這位旅人早已通過這場試煉，這次恩賜只算三成。」
3. 酒館委託失敗的恩賜改為 `Math.max(1, Math.round(4 * clr.mult))`。

若要從舊版重新套用，請在 apply21.py 之後手動補上這三處，再接著套 apply22～24。
