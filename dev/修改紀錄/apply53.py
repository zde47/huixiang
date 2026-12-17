# v53 成因重做：舊刪改表版已廢棄，勿重跑。本檔僅保留提示詞同步紀錄；
# 源頭句池編輯與新 fix53.js 機制層已直接套入兩份 html（見接手說明 v53 段）。
import sys, os
# 擴充（五十三）：文本重整——定版十條、主題只講一次、刪解說、版號五十三
MARK = "擴充（五十三）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix53.js"), encoding="utf-8").read()
TEN = ('  "・十條：給痕跡不給結論；主題（欠條、抵押、利息）全程只點破一次；'
       '同一件事只講一次，情報須是旅人還不知道的；答案由當事人自己說，不替人轉述動機；'
       '刪解說後半句；第二人稱一致，旁白不下指令不總結；搭配自然（唱歸歌、走歸路）；結尾停在畫面。",\n')

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def prompt_sync(s, want):
    # STYLE_GUIDE 末行前插入十條；want=該檔副本數
    anchor = '  "・只借寫作手法，不模仿、不引用任何現成作品的句子或人物。"\n'
    n = s.count(anchor)
    assert n == want, "STYLE_GUIDE anchor found %d (want %d)" % (n, want)
    return s.replace(anchor, TEN + anchor)

def client(s, guides):
    assert s.count("擴充（五十二）") >= 1, "prev-mark 五十二 not found"
    s = rep(s, 'GAME_VERSION = "擴充（五十二）· 2026-12-17"',
            'GAME_VERSION = "v53"', name="version")
    s = prompt_sync(s, guides)
    i = s.rfind("\n</script>")
    assert i > 0
    return s[:i] + "\n" + MOD + s[i:]

def main():
    idx, web = sys.argv[1], sys.argv[2]
    for path, guides in ((idx, 1), (web, 2)):
        s = open(path, encoding="utf-8").read()
        assert MARK not in s, "already applied: " + path
        s = client(s, guides)
        open(path, "w", encoding="utf-8").write(s)
    if len(sys.argv) > 3:  # server.js 提示詞同步
        s = open(sys.argv[3], encoding="utf-8").read()
        assert "十條：給痕跡" not in s, "server already synced"
        s = prompt_sync(s, 1)
        open(sys.argv[3], "w", encoding="utf-8").write(s)
    print("ok")

if __name__ == "__main__":
    main()
