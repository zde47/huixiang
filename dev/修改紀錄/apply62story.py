#!/usr/bin/env python3
"""把 fix62story.js 併入兩份 html（冪等：已套用則以現行層檔取代同一區塊，不重複插入）。
其他已套用層不重跑。版號維持 v62，不推送。"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYER = (ROOT / "dev/修改紀錄/fix62story.js").read_text(encoding="utf-8")
HEAD = "/* v62 劇情結算修復層"


# 講白/預告句改痕跡暗示（寫作十條：痕跡不結論、刪解說尾句；判定線索詞保留）
TEXT_FIXES = [
    ('label:R.guardian + " 在深處等著"', 'label:R.guardian + " · 守護者"'),
    ('"你已經深入" + R.name + "。" + R.approach + "，守護者就在深處等著。"',
     'R.approach + "。路邊的刻痕變密了，舊腳印只往一個方向去。"'),
    ('R.name + "的氣息越來越濃。" + R.approach + "，你知道深處有人在等。"',
     'R.approach + "。霧裡的聲音停了一拍，像在聽你的腳步。"'),
    ('"前方就是" + R.guardian + "的領地邊緣，空氣都變得不一樣了，你放慢腳步。"',
     '"路邊立著一塊被摸亮的石頭，刻痕朝著深處。你的腳步慢下來。"'),
    ('"你踩進" + R.guardian + "的領地邊緣，連風都先停下來看你。"',
     '"風在這裡停了一瞬。地上的灰，有一圈被掃開的痕跡。"'),
    ('"最後一段路沒有岔口。" + R.approach + "——守護者就在前面等著。"',
     'R.approach + "。岔路到此為止，腳印在霧裡排成一列。"'),
    ('"岔路到此為止。" + R.approach + "，門檻就在前方。"',
     'R.approach + "。石階一級一級往上，邊緣被踩得發亮。"'),
    ('R.guardian + "就在深處等著。";', '"";'),
    ('var hint = "守護者在等你證明自己。試煉之問："', 'var hint = "試煉之問："'),
    ('"守護者在等你證明自己——訴說、挑戰、承諾，什麼方式都可以。"',
     '"訴說、挑戰、承諾，什麼方式都可以。說出證據，再說結論。"'),
    ('return line(R.guardian + "在等你證明自己。訴說、挑戰、承諾都可以。被震退不丟人，看懂它的規律再上。");',
     'return line("訴說、挑戰、承諾都可以。被震退不丟人，看懂它的規律再上。");'),
    ('if (S.phase === "guardian") return "守護者還在等你用自己的方式證明。";',
     'if (S.phase === "guardian") return "說出證據與結論，或用承諾、挑戰、試煉證明自己。";'),
    ('var CHAIN_LURE = ["那件還沒了結的事，果然在路上等著你。", "你以為那件事已經過去了，可路又把你帶回它面前。"];',
     'var CHAIN_LURE = ["路邊有一串舊腳印，鞋紋你認得。", "霧裡飄來一點熟悉的氣味，路在前面拐了個彎。"];'),
    ('"巨石門被你推開一道縫，封印的灰塵簌簌落下。石像衛兵側身讓路，碎片在門後等著你。"',
     '"巨石門被你推開一道縫，封印的灰塵簌簌落下。石像衛兵側身讓路，門縫裡漏出一線碎片的光。"'),
    ('add("界碑最下面還刻著一行小字：「碎片是抵押。回響是利息。守門人，是還不起、拿自己抵的人。」");',
     'add("界碑最下面還刻著一行小字：「碎片壓在抵押的那一欄。回響一筆一筆記著。守門的人，名字不在碑上。」");'),
    ('debt:"碎片是抵押，名字才是要還的東西"', 'debt:"帳還沒清，名字還壓在碑上"'),
    ('toast("先把答案寫完，再開口。守護者在等你的結論。");',
     'toast("先把答案寫完，再開口。");'),
    ('"這一區該走的路，你都走過了。剩下的只有往深處去的這一條，碎片的光在前面一明一暗，你知道它要帶你去哪裡。"',
     '"這一區的路走得差不多了。剩下的那一條往深處去，碎片的光在霧裡一明一暗。"'),
]

for rel in ["index.html", "web/index.html"]:
    p = ROOT / rel
    html = p.read_text(encoding="utf-8")
    assert 'GAME_VERSION = "v62"' in html, f"{rel} 版號不是 v62"
    if HEAD in html:
        start = html.index(HEAD)
        end = html.rindex("</script>")
        html = html[:start] + LAYER + "\n" + html[end:]
        action = "已同步現行層"
    else:
        idx = html.rfind("</script>")
        assert idx > 0, f"{rel} 找不到 </script>"
        html = html[:idx] + "\n" + LAYER + "\n" + html[idx:]
        action = "已併入"
    nfix = 0
    for old, new in TEXT_FIXES:
        if old in html:
            html = html.replace(old, new); nfix += 1
    p.write_text(html, encoding="utf-8")
    print(f"{rel}: 講白句改痕跡 {nfix} 處")
    print(f"{rel}: {action} fix62story（{len(LAYER)} 字元）")
print("完成。版號維持 v62，未推送。")
