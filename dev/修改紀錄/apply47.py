import sys, os
# 擴充（四十七）：自帶金鑰（BYOK）直連說書人（Groq/Gemini/OpenRouter/Anthropic，金鑰只存 sessionStorage）
MARK = "擴充（四十七）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix47.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    # fix47 全是覆寫層，插在主程式 </script> 前；錨點確認上一版已套用、結構未漂移
    assert s.count("擴充（四十六）") >= 1, "prev-mark 擴充（四十六） not found"
    s = rep(s, "var Teller = {", "var Teller = {", name="Teller")
    s = rep(s, "function openHomeModal(", "function openHomeModal(", name="openHomeModal")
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
