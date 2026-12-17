# v56 說書人之席離席：版號 v55->v56 + fix56 守衛層。勿重跑。
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix56.js"), encoding="utf-8").read()
for path in sys.argv[1:]:
    s = open(path, encoding="utf-8").read()
    assert 'GAME_VERSION = "v55"' in s, path
    assert "v56 說書人之席離席" not in s, path
    s = s.replace('GAME_VERSION = "v55"', 'GAME_VERSION = "v56"')
    i = s.rfind("\n</script>")
    assert i > 0, path
    s = s[:i] + "\n" + MOD + s[i:]
    open(path, "w", encoding="utf-8").write(s)
    print("ok", path)
