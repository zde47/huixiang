#!/usr/bin/env python3
"""v63：大廳中軸＋同名新角色。兩份 html 同步，版號 v62->v63。"""
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
LAYER = (ROOT / "dev/修改紀錄/fix63.js").read_text(encoding="utf-8")
HEAD = "/* v63：大廳按鈕中軸對齊＋同名新角色不套用舊檔案"
for rel in ["index.html", "web/index.html"]:
    p = ROOT / rel
    html = p.read_text(encoding="utf-8")
    assert 'GAME_VERSION = "v62"' in html or 'GAME_VERSION = "v63"' in html, f"{rel} 版號異常"
    html = html.replace('GAME_VERSION = "v62"', 'GAME_VERSION = "v63"')
    if HEAD in html:
        start = html.index(HEAD)
        end = html.rindex("</script>")
        html = html[:start] + LAYER + "\n" + html[end:]
        action = "已同步現行層"
    else:
        idx = html.rfind("</script>")
        assert idx > 0
        html = html[:idx] + "\n" + LAYER + "\n" + html[idx:]
        action = "已併入"
    p.write_text(html, encoding="utf-8")
    print(f"{rel}: {action} fix63（{len(LAYER)} 字元），版號 v63")
print("完成。未推送。")
