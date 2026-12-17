# v54 判定五層：套 fix54.js 守衛層到兩份 html，版號 v53 -> v54。勿重跑。
import sys, os
MARK = "v54 判定五層"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix54.js"), encoding="utf-8").read()

def main():
    for path in sys.argv[1:]:
        s = open(path, encoding="utf-8").read()
        assert MARK not in s, "already applied: " + path
        assert s.count('GAME_VERSION = "v53"') == 1, "version anchor: " + path
        s = s.replace('GAME_VERSION = "v53"', 'GAME_VERSION = "v54"')
        i = s.rfind("\n</script>")
        assert i > 0
        s = s[:i] + "\n" + MOD + s[i:]
        open(path, "w", encoding="utf-8").write(s)
        print("ok", path)

if __name__ == "__main__":
    main()
