import sys, os
# 擴充（五十一）：小修包——承接句引擎、真名埋點、人情帳、守護者引用池、動作去重
MARK = "擴充（五十一）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix51.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    # fix51 是覆寫層，插在主程式 </script> 前（在五十之後）；錨點確認結構未漂移
    assert s.count("擴充（五十）") >= 1, "prev-mark 擴充（五十） not found"
    s = rep(s, "var Story50 = (function(){", "var Story50 = (function(){", name="Story50")
    s = rep(s, "var Flow49 = (function(){", "var Flow49 = (function(){", name="Flow49")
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
