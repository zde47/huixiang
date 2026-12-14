# -*- coding: utf-8 -*-
"""擴充（三十）：評估全部項目＋三個建議（狀態併入背包頁、自動前進、失敗也有後續）。
用法：python3 apply31.py <index.html> [<index.html> ...]
每個檔案套用相同的字串替換，再把 patch31.js 插在最後的 init 之前。"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
JS = open(os.path.join(HERE, "patch31.js"), encoding="utf-8").read()

ONE = [  # (舊, 新)：每個都必須剛好出現一次
    ('"難度 <b>" + (tr.dc + 1) + "</b>（" + dcLabel(tr.dc + 1)', '"難度 <b>" + gEaseDc(tr.dc + 1) + "</b>（" + dcLabel(gEaseDc(tr.dc + 1))'),
    # 付錢湊不夠：0 枚就不要說「湊得出 0 枚」
    ('''    cfg._payNote = "你摸遍口袋，只湊得出 " + paidGold + " 枚金幣" +
      (costSup > 0 ? "和 " + paidSup + " 份補給" : "") +
      "——不夠的部分，對方把貨收回去了，成交的份量也跟著縮水。";''',
     '''    cfg._payNote = (paidGold <= 0 && paidSup <= 0)
      ? "你摸遍口袋，什麼也拿不出來。對方把貨收了回去，這筆交易只剩一句客套話。"
      : "你摸遍口袋，只湊得出" + (paidGold > 0 ? " " + paidGold + " 枚金幣" : "") +
        (costSup > 0 && paidSup > 0 ? (paidGold > 0 ? "和" : "") + " " + paidSup + " 份補給" : "") +
        "——不夠的部分，對方把貨收回去了，成交的份量也跟著縮水。";'''),
    # 守護者失敗：每次換一句
    ('(GUARDIAN_FAIL_LINE[regionNow().id] || "")', 'guardianFailText()'),
    ('威壓把你震退——猜錯的代價，落在身上。"', '威壓把你震退。那不是它要的答案。"'),
    # 命運骰子：同一幕只提醒一次，數字不寫進故事
    ('''      if (!rerollShown) pushStory("sys", "剛才擲出 " + roll.d20 + "（總計 " + roll.total + " vs 難度 " + roll.dc + "），" +
        outcomeText(roll.outcome) + "。背包裡的命運骰子正在發燙，像在等你改主意——要讓它替你重來一次嗎？");''',
     '''      var rrKey = S.phase + ":" + S.turnsUsed + ":" + (S.current && S.current.skel ? S.current.skel.id : "");
      if (!rerollShown && S._rerollAskKey !== rrKey){
        S._rerollAskKey = rrKey;
        pushStory("sys", "結果不如人意。背包裡的命運骰子正在發燙，像在等你改主意——要讓它替你重來一次嗎？");
      }'''),
    ('"，總計 " + roll.total + " vs " + roll.dc + "）"', '"，總計 " + roll.total + "，難度 " + roll.dc + "）"'),
    ('''" ＝ <b>" + lastRoll.total + "</b> vs 難度 <b>" + lastRoll.dc''', '''" ＝ <b>" + lastRoll.total + "</b>，難度 <b>" + lastRoll.dc'''),
    ('''" ＝ <b>" + e.total + "</b> vs 難度 <b>" + e.dc''', '''" ＝ <b>" + e.total + "</b>，難度 <b>" + e.dc'''),
    ('''      " vs 難度 " + roll.dc + " → "''', '''      "，難度 " + roll.dc + " → "'''),
    # 變更日誌：改叫旅途筆記，不說「不卡關」
    ('<summary>本回合變更日誌 · 判定與狀態明細</summary>', '<summary>旅途筆記 · 這一幕的判定與變化</summary>'),
    ('"失敗也推進劇情：事件結束，路往前走，不卡關"', '"失手也不會停在原地：這一幕落幕，路繼續往前"'),
    # 建議卡標籤：短一點，不教學
    ('return "<b>免判定</b> · 照做就成，收穫照算";', 'return "<b>免判定</b>";'),
    ('''  return "<b>需要判定</b> · " + ATTR_NAME[oc.attr] + "難度 <b>" + oc.dc + "</b>（" + dcLabel(oc.dc) + "）· 你的加值 <b>" +
    fmtSigned(bonus) + "</b> · 寫出推理（證據＋結論）可免判定";''',
     '''  return "<b>需判定</b> · " + ATTR_NAME[oc.attr] + " · " + dcLabel(oc.dc) + " · 加值 " + fmtSigned(bonus);'''),
    ('return "營火休整 · 消耗本回合";', 'return "營火休整 · 花掉這一幕";'),
    # 酒館委託人重複同一句
    ('想了想，又把剛才的話重說了一遍：', '想了想，壓低聲音又提醒你一句：'),
    ('"你還差 " + (6 - S.eventInRegion) + " 幕的路。"', '"還有 " + (6 - S.eventInRegion) + " 段路沒走完。"'),
    # 結局：回響去重、關鍵抉擇寫成句子
    ('''if (S.echoes.length) html += '<div class="row"><span class="k">回響紀錄</span><span>' + S.echoes.map(function(e){''',
     '''if (S.echoes.length) html += '<div class="row"><span class="k">回響紀錄</span><span>' + S.echoes.filter(function(e, i, a){
  for (var j = 0; j < i; j++) if (a[j].type === e.type && a[j].text === e.text) return false; return true; }).map(function(e){'''),
    ('["使用回合", S.turnsUsed + " / " + turnCap()]', '["走過的路", S.turnsUsed + " / " + turnCap() + " 幕"]'),
    # 手冊分頁名稱
    ('<button type="button" data-tab="pack" role="tab">背包</button>', '<button type="button" data-tab="pack" role="tab">狀態與背包</button>'),
]
MANY = [  # (舊, 新)：至少出現一次，全部替換（順序有意義）
    ("呼嚕聲大得像小引擎", "呼嚕聲大得像灶上滾開的水"),
    ('S.keyChoices.map(esc).join("<br />")', 'S.keyChoices.map(storyChoiceLine).map(esc).join("<br />")'),
    ('return "<b>免判定</b> · 日常推進（收穫打折）";', 'return "<b>免判定</b> · 收穫少一點";'),
    ('推理說得通，不必擲骰。', '想通了，就不必碰運氣。'),
    ('白話說明：', ''),
    ('不耗回合', '不花時間'),
    ('消耗回合', '花掉一幕'),
    ('本回合', '這一幕'),
    ('每回合', '每一幕'),
    ('耗回合', '耗時'),
    ('跳回合', '跳過一幕'),
    ('回合', '幕'),
]
ANCHOR = 'document.addEventListener("DOMContentLoaded", init);\n</script>'

def apply(path):
    s = open(path, encoding="utf-8").read()
    if "擴充（三十）" in s:
        print(path, "已套用過，略過"); return
    for old, new in ONE:
        n = s.count(old)
        assert n == 1, (path, n, old[:60])
        s = s.replace(old, new)
    for old, new in MANY:
        n = s.count(old)
        assert n >= 1, (path, old)
        s = s.replace(old, new)
    assert s.count(ANCHOR) == 1, path
    s = s.replace(ANCHOR, JS + "\n" + ANCHOR)
    open(path, "w", encoding="utf-8").write(s)
    print(path, "ok")

if __name__ == "__main__":
    for p in sys.argv[1:]:
        apply(p)
