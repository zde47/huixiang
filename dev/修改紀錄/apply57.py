# v57 開局三卡版面重組：版號 v56->v57 + fix57。勿重跑。
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix57.js"), encoding="utf-8").read()
for path in sys.argv[1:]:
    s = open(path, encoding="utf-8").read()
    assert 'GAME_VERSION = "v56"' in s, path
    assert "v57 開局三卡版面重組" not in s, path
    s = s.replace('GAME_VERSION = "v56"', 'GAME_VERSION = "v57"')
    i = s.rfind("\n</script>")
    assert i > 0, path
    s = s[:i] + "\n" + MOD + s[i:]
    open(path, "w", encoding="utf-8").write(s)
    print("ok", path)
