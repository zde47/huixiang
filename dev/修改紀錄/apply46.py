import sys, os
# 擴充（四十六）：結果不複誦輸入、守護者成功句分池、開場合併、泡泡冷卻依成敗反應、升級/營火輪替
MARK = "擴充（四十六）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix46.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    # fix46 全是覆寫層，插在主程式 </script> 前；錨點確認上一版已套用、結構未漂移
    assert s.count("擴充（四十五）") >= 1, "prev-mark 擴充（四十五） not found"
    s = rep(s, "function wovenOpening()", "function wovenOpening()", name="wovenOpening")
    s = rep(s, "function guardianTrialOutcome(text, R)", "function guardianTrialOutcome(text, R)", name="guardianTrialOutcome")
    s = rep(s, "function npcLineFor(id)", "function npcLineFor(id)", name="npcLineFor")
    i = s.rfind("\n</script>")
    assert i > 0
    return s[:i] + "\n" + MOD + s[i:]

def main():
    idx, web = sys.argv[1], sys.argv[2]
    for path in (idx, web):
        s = open(path, encoding="utf-8").read()
        assert MARK not in s, "already applied: " + path
        s = client(s)
        open(path, "w", encoding="utf-8").write(s)
    print("ok")

if __name__ == "__main__":
    main()
