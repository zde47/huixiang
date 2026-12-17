import sys, os
# 擴充（四十八）：說書人之席流程改序——先填金鑰、測試連線列模型、再選模型入座
MARK = "擴充（四十八）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix48.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    # fix48 是覆寫層，插在主程式 </script> 前（在四十七之後）；錨點確認結構未漂移
    assert s.count("擴充（四十七）") >= 1, "prev-mark 擴充（四十七） not found"
    s = rep(s, "var ByokTeller = (function(){", "var ByokTeller = (function(){", name="ByokTeller")
    s = rep(s, "/* ---- 說書人之席：BYOK 設定（延伸既有大廳入口） ---- */",
            "/* ---- 說書人之席：BYOK 設定（延伸既有大廳入口） ---- */", name="byok-seat")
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
