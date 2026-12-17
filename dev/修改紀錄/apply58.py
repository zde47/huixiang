# v58 全遊戲介面共用規格：版號 v57->v58 + fix58。勿重跑。
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix58.js"), encoding="utf-8").read()
for path in sys.argv[1:]:
    s = open(path, encoding="utf-8").read()
    assert 'GAME_VERSION = "v57"' in s, path
    assert "v58 全遊戲介面共用規格" not in s, path
    s = s.replace('GAME_VERSION = "v57"', 'GAME_VERSION = "v58"')
    i = s.rfind("\n</script>")
    assert i > 0, path
    s = s[:i] + "\n" + MOD + s[i:]
    open(path, "w", encoding="utf-8").write(s)
    print("ok", path)
