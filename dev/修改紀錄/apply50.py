import sys, os
# 擴充（五十）：故事系統包——功能標籤配比、狀態銜接、伏筆帳本、人物聲音、疏密、三路線
MARK = "擴充（五十）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix50.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    # fix50 是覆寫層，插在主程式 </script> 前（在四十九之後）；錨點確認結構未漂移
    assert s.count("擴充（四十九）") >= 1, "prev-mark 擴充（四十九） not found"
    s = rep(s, "var Flow49 = (function(){", "var Flow49 = (function(){", name="Flow49")
    s = rep(s, "var Plot = (function(){", "var Plot = (function(){", name="Plot")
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
