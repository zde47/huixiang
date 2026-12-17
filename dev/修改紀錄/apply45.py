import sys, os
# 擴充（四十五）：實際呈現才算見過（過場/回顧不提沒見過的人）、同一語意句子去重（離開類）
MARK = "擴充（四十五）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix45.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    # fix45 全是覆寫層，插在主程式 </script> 前；錨點確認上一版已套用、結構未漂移
    s = rep(s, "擴充（四十四）", "擴充（四十四）", count=s.count("擴充（四十四）"), name="prev-mark")
    assert s.count("擴充（四十四）") >= 1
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
