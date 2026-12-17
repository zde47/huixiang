import sys, os
# 擴充（四十九）：文本流暢修正——開場瘦身、名號併入、補句咬合、刪代講、泡泡去填充
MARK = "擴充（四十九）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix49.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    # fix49 是覆寫層，插在主程式 </script> 前（在四十八之後）；錨點確認結構未漂移
    assert s.count("擴充（四十八）") >= 1, "prev-mark 擴充（四十八） not found"
    s = rep(s, "var SeenNpc = (function(){", "var SeenNpc = (function(){", name="SeenNpc")
    s = rep(s, "var BubbleCool = (function(){", "var BubbleCool = (function(){", name="BubbleCool")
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
