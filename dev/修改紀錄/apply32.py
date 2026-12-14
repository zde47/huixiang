#!/usr/bin/env python3
"""擴充（三十一）：手機版面檢查後的修正（讀程式推估，不是看畫面）。
- 手機寬度（640px 以下）可點的按鈕至少 44px 高：狀態／背包按鈕、抽屜分頁、道具列按鈕、屬性分配按鈕、技能與圖示標籤、抽屜關閉鈕。
- 手機上閱讀用的文字至少 14px，小標籤至少 12.5px（原本有 11px 的）。
- 召喚的三張牌在手機改成一張一列，旅人牌的長說明不必在 112px 寬的牌面裡捲動。
用法：python3 apply32.py <index.html> [<index.html> ...]"""
import sys, json

MARK = "擴充（三十一）"
CSS = r"""
@media (max-width:640px){
  html body .statusbar button{ min-height:44px; font-size:13px; padding:4px 10px; }
  html body .sub-tabs button, html body .item-row button, html body .alloc-head button,
  html body .drawer-tabs button, html body .icon-chip, html body .skill-chip{ min-height:44px; }
  html body .drawer-head button{ width:44px; height:44px; }
  html body .dialogue .d-sub, html body .dialogue .d-me, html body .choice-btn .note,
  html body .suggest-card .smeta, html body .hint-card, html body .hint, html body .story .sys,
  html body .deltas, html body .delta-chips, html body .pack-detail .pd-desc, html body .change-log,
  html body .roll-chip, html body .dungeon-card .dc-desc, html body .panel .row .k, html body .eq-v,
  html body .daytag, html body .lvl-card .desc, html body .card .front .desc{ font-size:14px !important; }
  html body .suggest-card .stag, html body .choice-btn .tag, html body .nameplate, html body .stage-plate,
  html body .sys-tag, html body .affix-chip, html body .codex-card .cd, html body .hall-icon .hi-plain,
  html body .hall-icon .hi-sub, html body .bubble .who, html body .echo-row .etype, html body .echo-row .ewhere,
  html body .eq-k, html body .card .front .kind, html body .attrs .am, html body .attrs .an,
  html body .alloc-cell .am, html body .alloc-cell .an, html body .pack-slot .cnt, html body .item-row .passive,
  html body .lvl-card .kind, html body .dialogue .d-title, html body .page-chapter, html body .page-folio,
  html body .avatar-opt small{ font-size:12.5px !important; }
  html body .cards{ grid-template-columns:1fr; gap:10px; }
  html body .card{ min-height:236px; }
  html body .card .front{ padding:12px 14px; }
}
"""

JS = ("/* " + MARK + "：手機版面修正，見 dev/修改紀錄/apply32.py */\n"
      "(function(){ var st = document.createElement(\"style\"); st.id = \"mobile-fit-32\";\n"
      "  st.textContent = " + json.dumps(CSS, ensure_ascii=False) + ";\n"
      "  function put(){ document.head.appendChild(st); }\n"
      "  if (document.readyState === \"loading\") document.addEventListener(\"DOMContentLoaded\", put); else put();\n"
      "})();\n")
ANCHOR = 'document.addEventListener("DOMContentLoaded", init);\n</script>'

def apply(path):
    s = open(path, encoding="utf-8").read()
    if MARK in s:
        print(path, "已套用過，略過"); return
    assert s.count(ANCHOR) == 1, path
    s = s.replace(ANCHOR, JS + ANCHOR)
    open(path, "w", encoding="utf-8").write(s)
    print(path, "ok")

if __name__ == "__main__":
    for p in sys.argv[1:]:
        apply(p)
