#!/usr/bin/env python3
"""擴充（三十二）：依實際截圖（桌面 1200、手機 390）找到的 10 個畫面問題修正。
1 手機擲骰：骰子移到場景下方一排，不壓 NPC 對話泡泡；捲動時留出狀態列的高度，泡泡頂端不被切掉。
2 手機事件：場景圖縮矮（約 36% 螢幕高），第一屏看得到選項。
3 NPC 名牌：名牌寬度改照名字長度（原本被角色圖的寬度夾住），長名字不再斷成兩三行。
4 手機大廳：圖示改一排兩個，文字只在詞與詞之間換行，「0 / 95」不拆開。
5 手機輸入框提示：縮短，不被截掉。
6 結算頁：關鍵抉擇同一件事只留最後一次，最多 6 筆；回響最多 5 道；手機上細節收合成可展開，按鈕不用捲很久。
7 結算欄名：欄名欄固定寬度，羈絆、好感的說明移到右邊；分數算式不在行首掛「·」；「主神的判語」標籤放大。
8 背包：經驗顯示數字；道具格顯示名稱；空格只補到滿一排。
9 手機建角：牌面卡內容靠上對齊；手機上省掉「起始道具」四字，只留道具名。
10 桌面封面：封面高度跟著視窗，不留下方深色帶。
另：黑市掮客、湖之守護者兩張圖上緣的米白色紙邊裁掉。
用法：python3 apply33.py <index.html> [...]"""
import sys, json, re, base64, io

MARK = "擴充（三十二）"
ANCHOR = 'document.addEventListener("DOMContentLoaded", init);\n</script>'

CSS = r"""
html body .stage{ scroll-margin-top:calc(var(--sb-h,58px) + 6px); }
html body .actor .nameplate, html body .recap-card .nameplate{ width:max-content; max-width:min(44vw,250px); }
html body .hall-icon .hi-name, html body .hall-icon .hi-sub, html body .hall-icon .hi-plain{ word-break:keep-all; line-break:strict; }
html body .summary .row{ display:grid; grid-template-columns:8.5em minmax(0,1fr); gap:12px; align-items:baseline; }
html body .summary .row > .k{ color:var(--ink-soft); font-family:"Noto Sans TC",sans-serif; font-size:.88rem; }
html body .grade-card .g-info .g-k{ font-size:13px !important; }
html body .nw{ white-space:nowrap; }
html body .kc-more{ display:block; color:var(--ink-soft); font-size:.88rem; margin-top:4px; }
html body .end-more{ margin:6px 0 4px; }
html body .end-more > summary{ cursor:pointer; min-height:44px; display:flex; align-items:center; gap:8px; font-family:"Noto Sans TC",sans-serif; font-weight:700; color:var(--gold); letter-spacing:.08em; }
html body .pack-slot{ aspect-ratio:auto; min-height:78px; flex-direction:column; gap:3px; padding:7px 3px 5px; }
html body .pack-slot svg{ width:32px; height:32px; flex:0 0 auto; }
html body .pack-slot .nm{ font-family:"Noto Sans TC",sans-serif; font-size:12px; line-height:1.25; color:var(--ink); text-align:center; overflow-wrap:anywhere; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
html body .pack-slot .cnt{ top:2px; bottom:auto; }
html body .avatar-opt{ display:flex; flex-direction:column; align-items:stretch; justify-content:flex-start; text-align:center; }
@media (min-width:641px){
  html body .desk-scene{ min-height:max(560px, calc(100dvh - 36px)); }
}
@media (max-width:640px){
  html body .stage{ height:clamp(250px,36dvh,330px); min-height:0; }
  html body .bubble{ top:46px; max-height:40%; }
  html body .actor.player{ width:26%; }
  html body .actor.foe{ width:28%; }
  html body .actor.foe.big{ width:46%; }
  html body .actor.foe.goal{ width:23%; }
  html body #dice-layer{ flex-direction:row; align-items:flex-end; justify-content:center; padding:0 12px 38px; gap:10px; }
  html body .d20{ width:60px; height:60px; font-size:1.5rem; }
  html body .dice-cap{ font-size:13px; padding:3px 10px; max-width:64%; margin-bottom:14px; }
  html body .actor .nameplate, html body .recap-card .nameplate{ font-size:12px !important; max-width:42vw; padding:2px 7px; line-height:1.3; }
  html body .hall-icons{ grid-template-columns:repeat(2,minmax(0,1fr)); }
  html body .hall-icons > .hall-icon:last-child:nth-child(3n+1){ grid-column:auto; }
  html body .hall-icons > .hall-icon:last-child:nth-child(2n+1){ grid-column:1 / -1; }
  html body .hall-icon{ min-height:0; padding:12px 8px 10px; }
  html body .hall-icon .hi-sub, html body .hall-icon .hi-plain{ font-size:13px !important; letter-spacing:.04em; }
  html body .summary .row{ grid-template-columns:5.6em minmax(0,1fr); gap:8px; }
  html body .end-stage{ height:190px; }
  html body .pack-slot{ min-height:74px; }
  html body .avatar-opt .ao-k{ display:none; }
  html body .avatar-opt small .ao-it{ display:block; }
}
"""

JS = r"""
/* MARK：截圖檢查後的畫面修正，見 dev/修改紀錄/apply33.py */
(function(){
  var st = document.createElement("style"); st.id = "screen-fit-33"; st.textContent = CSSTEXT;
  function setSb(){
    var sb = document.getElementById("statusbar");
    if (sb && sb.offsetHeight > 0) document.documentElement.style.setProperty("--sb-h", sb.offsetHeight + "px");
  }
  function put(){
    document.head.appendChild(st);
    setSb();
    var sb = document.getElementById("statusbar");
    if (sb && window.ResizeObserver) try { new ResizeObserver(setSb).observe(sb); } catch (e){}
    window.addEventListener("resize", setSb);
    /* 大廳圖示的說明：只在「·」之間換行 */
    Array.prototype.forEach.call(document.querySelectorAll(".hall-icon .hi-plain"), function(el){
      if (el.querySelector(".nw") || el.textContent.indexOf(" · ") < 0) return;
      el.innerHTML = el.textContent.split(" · ").map(function(t){ return '<span class="nw">' + esc(t) + "</span>"; }).join(" · ");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", put); else put();
})();
/* 結算：關鍵抉擇同一件事只留最後一次，最多 6 筆 */
function endKeyChoicesHtml(list, fmt){
  var seen = {}, items = [];
  (list || []).forEach(function(s, i){
    var str = String(s || ""), cut = str.indexOf("：");
    var key = cut > 0 ? str.slice(0, cut) : str;
    if (seen[key] != null) items[seen[key]] = null;
    seen[key] = items.length;
    items.push({ s:str, i:i, key:key });
  });
  items = items.filter(Boolean);
  var total = items.length, MAX = 6;
  if (items.length > MAX){
    items.forEach(function(it){
      it.p = (/守護者|門|試煉/.test(it.key) ? 3 : 0) + (/（(大成功|大失敗)）$/.test(it.s) ? 2 : 0) + (/（失敗）$/.test(it.s) ? 1 : 0);
    });
    var keep = items.slice().sort(function(a, b){ return (b.p - a.p) || (b.i - a.i); }).slice(0, MAX);
    items = items.filter(function(it){ return keep.indexOf(it) >= 0; });
  }
  var html = items.map(function(it){ return esc(fmt(it.s)); }).join("<br />");
  if (total > items.length) html += '<span class="kc-more">其餘 ' + (total - items.length) + " 段，都收在「故事回顧」裡。</span>";
  return html;
}
function capEchoes(acc, x, i, a){
  if (a.length <= 6 || i < 5) acc.push(x);
  else if (i === 5) acc.push('<span class="kc-more">……還有 ' + (a.length - 5) + " 道回響，留在霧裡。</span>");
  return acc;
}
function endSummaryWrap(html){
  var mobile = window.matchMedia && window.matchMedia("(max-width:640px)").matches;
  return '<details class="end-more"' + (mobile ? "" : " open") + "><summary>這一輪的細節</summary>" + html + "</details>";
}
"""

ONE = [
    # 6 關鍵抉擇（主線與酒館兩處）
    ('S.keyChoices.map(storyChoiceLine).map(esc).join("<br />")', 'endKeyChoicesHtml(S.keyChoices, storyChoiceLine)', 2),
    ('$("end-summary").innerHTML = html;', '$("end-summary").innerHTML = endSummaryWrap(html);', 2),
    # 7 分數算式：每一項不拆開，「·」留在行尾
    ('return x[0] + "＝" + x[1]; }).join(" · ")', 'return \'<span class="nw">\' + esc(x[0] + "＝" + x[1]) + "</span>"; }).join("\\u00a0· ")', 2),
    ('["羈絆（和這片土地的牽絆，決定能不能留下）", String(S.bond)]', '["羈絆", S.bond + "（和這片土地的牽絆，決定能不能留下）"]', 1),
    ("'<div class=\"row\"><span class=\"k\">霧中之人的好感（各人）</span>", "'<div class=\"row\"><span class=\"k\">好感</span>", 1),
    # 回響紀錄最多 5 道
    ('return "〈" + ECHO_LABEL[e.type] + "〉「" + esc(e.text) + "」（" + esc(e.region) + "）";}).join("<br />")',
     'return "〈" + ECHO_LABEL[e.type] + "〉「" + esc(e.text) + "」（" + esc(e.region) + "）";}).reduce(capEchoes, []).join("<br />")', 1),
    # 8 背包：經驗數字、道具名稱、空格只補到一排
    ('<span class="sc-cell">經驗</span>', '<span class="sc-cell">經驗 <b>\' + S.xp + "</b> / " + xpNeed(S.level) + \'</span>', 1),
    ('\'" aria-label="\' + esc(n) + " ×" + counts[n] + \'">\' + itemIcon(n) +',
     '\'" aria-label="\' + esc(n) + " ×" + counts[n] + \'">\' + itemIcon(n) + \'<span class="nm">\' + esc(n) + "</span>" +', 1),
    ('for (var i = 0; i < 16; i++){', 'for (var i = 0; i < Math.max(4, Math.ceil(names.length / 4) * 4); i++){', 1),
    # 9 建角牌面
    ('"<small>擅長" + ATTR_NAME[best] + " · 起始道具〈" + esc(it.item) + "〉</small></button>"',
     '"<small>擅長" + ATTR_NAME[best] + \'<span class="ao-k"> · 起始道具</span><span class="ao-it">〈\' + esc(it.item) + "〉</span></small></button>"', 1),
    # 4 大廳數字不拆開
    ('el.textContent = "霧之所記 " + pr.got + " / " + pr.total;', 'el.textContent = "霧之所記 " + pr.got + "\\u00a0/\\u00a0" + pr.total;', 1),
    ('sb.textContent = "匣中 " + m.safebox.items.length + " / " + m.safebox.cap + " 格";', 'sb.textContent = "匣中 " + m.safebox.items.length + "\\u00a0/\\u00a0" + m.safebox.cap + " 格";', 1),
    # 5 輸入框提示縮短
    ('"下一幕馬上開始……打字送出會直接前進"', '"下一幕就要開始，打字直接前進"', 1),
    ('"先做眼前的決定——選上面的牌或按鈕"', '"先做眼前的決定，選上面的牌"', 1),
    ('"用你自己的方式挑戰守護者——訴說、承諾、威脅…"', '"訴說、承諾或威脅守護者…"', 1),
    ('"你想怎麼做？寫下你的行動，或點建議行動改字…"', '"你想怎麼做？直接寫下來…"', 1),
    ('"打字「前進」出發，或按「繼續前進」"', '"打字「前進」或按繼續前進"', 1),
    ('"你想怎麼做？寫下你的行動，或點下面的建議"', '"你想怎麼做？直接寫下來…"', 1),
    ('placeholder="你想怎麼做？直接打字，或點建議卡填入後改字…"', 'placeholder="你想怎麼做？直接寫下來…"', 1),
]

# 守護者圖上緣的紙邊：(地區, 上, 左)
CROPS = [("market", 21, 0), ("lake", 5, 6)]


def crop_guardians(s):
    from PIL import Image
    j = s.index("ART_GUARDIAN")
    for key, top, left in CROPS:
        m = re.compile(key + r'\s*:\s*"(data:image/(\w+);base64,([A-Za-z0-9+/=]+))"').search(s, j)
        assert m, key
        old = m.group(1)
        im = Image.open(io.BytesIO(base64.b64decode(m.group(3)))).convert("RGB")
        w, h = im.size
        im = im.crop((left, top, w, h))
        buf = io.BytesIO(); im.save(buf, "WEBP", quality=72, method=6)
        new = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()
        s = s.replace(old, new)
    return s


def apply(path):
    s = open(path, encoding="utf-8").read()
    if MARK in s:
        print(path, "已套用過，略過"); return
    assert s.count(ANCHOR) == 1, path
    for old, new, n in ONE:
        c = s.count(old)
        assert c == n, (path, old[:60], c)
        s = s.replace(old, new)
    s = crop_guardians(s)
    js = JS.replace("MARK", MARK).replace("CSSTEXT", json.dumps(CSS, ensure_ascii=False))
    s = s.replace(ANCHOR, js + ANCHOR)
    open(path, "w", encoding="utf-8").write(s)
    print(path, "ok")


if __name__ == "__main__":
    for p in sys.argv[1:]:
        apply(p)
