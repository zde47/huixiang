#!/usr/bin/env python3
# v60 封面選1桌面石門整合：桌面場景 + 直式石門封面，兩份 html 同步。
# 資產來源（原創生成，未搬素材站圖）：
#   cover: files/art-direction-v59/cover-v60/media-...-c7913622-...webp (768x1056 直式，與書封 3/4.12 幾乎同比例)
#   desk : files/art-direction-v59/cover-desk/media-...-54fabd77-...webp (1920x1200 桌面場景)
# 已套用過（版號 v60）就跳過，避免重複注入。
import os, io, base64, re
from PIL import Image

ROOT = os.path.expanduser("~/workspace/goals/three-person-final-project")
COVER_SRC = ROOT + "/files/art-direction-v59/cover-v60/media-generation-original-portrait-book-cover-i-0-c7913622-44af-4367-b0b8-1df7caee5146.webp"
DESK_SRC = ROOT + "/files/art-direction-v59/cover-desk/media-generation-create-one-wide-16-10-backgrou-0-54fabd77-8159-4a58-8162-59750215b7aa.webp"
ASSET_DIR = ROOT + "/files/art-direction-v59/cover-desk"
REPO = ROOT + "/huixiang-repo/huixiang-main"

def make_uri(src, out_name, width, quality):
    im = Image.open(src).convert("RGB")
    if im.width > width:
        im = im.resize((width, int(im.height * width / im.width)), Image.LANCZOS)
    im.save(os.path.join(ASSET_DIR, out_name), quality=quality, method=6)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=quality, method=6)
    print(out_name, im.size, len(buf.getvalue()) // 1024, "KB")
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()

cover_uri = make_uri(COVER_SRC, "v60-cover.webp", 768, 78)
desk_uri = make_uri(DESK_SRC, "v60-desk.webp", 1280, 74)

FIX60 = r'''
  /* v60 封面選1桌面石門：桌面場景 + 直式石門封面不裁切 + 標題對比。 */
  (function(){
    if (document.getElementById("cover60-style")) return;
    var st = document.createElement("style"); st.id = "cover60-style";
    st.textContent = [
      ".desk-bg{object-position:center!important}",
      ".book-cover-front img{object-fit:cover!important;object-position:center!important}",
      ".book-cover-shade{background:linear-gradient(180deg,rgba(4,14,9,.74) 0%,rgba(4,14,9,.34) 24%,transparent 42%,transparent 72%,rgba(4,14,9,.42) 100%)!important}",
      ".book-title{top:6.5%!important}",
      ".book-title h1{text-shadow:0 2px 0 rgba(0,0,0,.65),0 0 22px rgba(0,0,0,.85)!important}",
      "#view-start .cover-img{object-position:center 30%!important}",
      "@media (max-width:640px){.desk-bg{object-position:center!important}.book3d{width:min(292px,64vw)!important}}"
    ].join("\n");
    document.head.appendChild(st);
  })();
'''

for rel in ["index.html", "web/index.html"]:
    path = os.path.join(REPO, rel)
    s = open(path, encoding="utf-8").read()
    if 'GAME_VERSION = "v60"' in s:
        print(rel, "already v60, skip"); continue
    assert 'GAME_VERSION = "v59"' in s, rel
    s, n1 = re.subn(r'cover:"data:image/webp;base64,[^"]+"', 'cover:"' + cover_uri + '"', s, count=1)
    s, n2 = re.subn(r'desk:"data:image/webp;base64,[^"]+"', 'desk:"' + desk_uri + '"', s, count=1)
    assert n1 == 1 and n2 == 1, (rel, n1, n2)
    s = s.replace('GAME_VERSION = "v59"', 'GAME_VERSION = "v60"', 1)
    idx = s.rfind("</script>")
    assert idx > 0
    s = s[:idx] + FIX60 + "\n" + s[idx:]
    open(path, "w", encoding="utf-8").write(s)
    print(rel, "ok", len(s))
print("done")
