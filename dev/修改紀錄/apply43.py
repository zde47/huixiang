import sys, os
# 擴充（四十三）：守護者路線分流（挑戰／承諾／答題／閒聊／同伴）、推理認定、事實與記憶只引用真的發生過的事、輸入鎖、放棄本輪、手機側欄
MARK = "擴充（四十三）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix43.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

SAL = [
    ('title:"獨眼獵人"', 'title:"老獵人"'),
    ('name:"獨眼獵人"', 'name:"老獵人"'),
    ('薩爾的獨眼沒離開前方', '薩爾的目光沒離開前方'),
    ('獨眼看了你最後一眼', '他看了你最後一眼'),
    ('一個獨眼的獵人', '一個鬢角花白的獵人'),
    ('weak:["箭","獨眼"]', 'weak:["箭","獵人"]'),
    ('獨眼瞇成一條縫', '眼睛瞇成一條縫'),
    ('薩爾的獨眼在那上面停了很久', '薩爾的目光在那上面停了很久'),
    ('那隻獨眼已經轉向另一條路', '他的目光已經轉向另一條路'),
    ('薩爾的獨眼轉過來', '薩爾的目光轉過來'),
    ('{n}的獨眼瞇了起來', '{n}瞇起了眼睛'),
    ('薩爾的獨眼瞇起來', '薩爾瞇起眼睛'),
    ('薩爾的獨眼掃了一圈', '薩爾的目光掃了一圈'),
]

def client(s):
    # 成因一：守護者面前，挑戰與承諾不是「答錯謎題」，也不是「拒絕」
    s = rep(s, 'if (Stance.negative(parse.stance) && parse.stance !== "hostile" && intent.id !== "attack" && intent.id !== "threaten"){',
            'if (Stance.negative(parse.stance) && parse.stance !== "hostile" && intent.id !== "attack" && intent.id !== "threaten" && !(typeof GuardianPath !== "undefined" && GuardianPath.answering(text))){', name="refuse")
    # 成因三：動作分類，「翻身、滾進」是移動，不是搜索
    s = rep(s, '[/(翻|找|查看|檢查|搜|觀察|端詳|打量|摸索)/, "search"]',
            '[/(翻身|翻滾|滾進|滾到|撲進|跳進|跳到|爬上|攀上|翻過)/, "move"], [/(躲進|躲到|藏進|藏到)/, "sneak"], [/(翻找|翻看|翻開|翻閱|翻動|翻出|翻遍|找|查看|檢查|搜|觀察|端詳|打量|摸索)/, "search"]', name="verb")
    # 成因四：結局只寫真的發生的事
    s = rep(s, '"\\n那一頁的灰，有時會在你的夢裡飄一下。"][S.acts[3].idx];',
            '"\\n那一頁的灰，有時會在你的夢裡飄一下。"][S.acts[3].idx];\n      if (!S.acts[3].ok) homeLine = ["\\n你回家後一直想著那個名字，不確定當時那句承諾，霧那頭的人聽見了沒有。",\n                      "\\n那個名字你只拼出了一半，另一半留在了霧裡。",\n                      "\\n指尖那道燙傷好了很久，那一頁上的話卻一直沒忘。"][S.acts[3].idx];', name="home")
    # 文字截斷改在標點處，加刪節號
    s = rep(s, '"「" + String(cfg.input).slice(0, 30) + "」"', '"「" + clipWords(cfg.input, 40) + "」"', name="keychoice")
    s = rep(s, 'String(S.charBg).slice(0, 8)', 'bgShort(S.charBg)', name="bg")
    # 薩爾：文字與立繪一致（立繪是雙眼）
    for a, b in SAL:
        s = rep(s, a, b, name="sal:" + a)
    i = s.rfind("\n</script>")
    assert i > 0
    return s[:i] + "\n" + MOD + s[i:]

def core(s):
    old = s[s.index('    "8. template 裡已經寫到'):]
    line = old[:old.index("\n") + 1]
    s = rep(s, line, line + '    "9. 人物外貌只照描述寫，不要自己加傷疤、獨眼、眼罩等特徵。",\n', name="srv9")
    return s

def main():
    idx, web, srv = sys.argv[1], sys.argv[2], sys.argv[3]
    for path, is_web in ((idx, False), (web, True)):
        s = open(path, encoding="utf-8").read()
        assert MARK not in s, "already applied: " + path
        s = client(s)
        if is_web: s = core(s)
        open(path, "w", encoding="utf-8").write(s)
    s = open(srv, encoding="utf-8").read()
    assert '"9. 人物外貌' not in s
    s = core(s)
    open(srv, "w", encoding="utf-8").write(s)
    print("ok")

if __name__ == "__main__":
    main()
