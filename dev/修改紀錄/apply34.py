#!/usr/bin/env python3
"""擴充（三十三）：複檢（桌面 1200、手機 390／375／360）後剩下的畫面問題。
1 手機狀態列：按鈕 44px 後擠成兩行。改成一行不換行；窄螢幕「狀態／背包」只寫「背包」，「旅人」「圖鑑」只留在手冊的分頁裡（點背包就看得到），讓同行、酒館天數有位置。平板寬（641–1100）狀態列也會折成兩行，收起地區名（場景名牌已有）與刻印（結算頁有），800 以下再收起經驗條、血條只留數字，天數與同行過長時以省略號收尾，維持一行。
2 手機事件首屏：場景圖再縮矮；建議卡的長說明移到卡片下方；建議卡的說明改成「點一下就行動」（實際上點了就送出，舊說明寫「填入可改字」是錯的）。
3 手機對話泡泡：小螢幕上會蓋住對方的頭、最後一行被切。手機改把泡泡放在場景圖正下方的對白列，不再壓在畫面上。
4 手機擲骰：泡泡移走後，骰子回到兩張牌中間的空處，說明字放在場景上緣，不壓玩家牌。
5 遠處目標（尚未遇到的守護者）：原本半透明，牌框的白線透出底色像一條白紙邊；改成不透明、只把牌面調暗（名牌維持清楚）。
6 結算：「霧裡的人記得你是」改成橫跨整列的稱號；「同行」「遭遇戰」放進「這一輪的細節」裡，跟其他列對齊。
7 手機浮字（經驗、升級…）改成一行一個，不再疊成一團。
8 文字：路口說話不再回「到了地方再使出來」；界碑等場景不再說「古文字不回答」；沒讀出特質的旅人，開場與結算不再寫成「無名旅人走完的——〈無名旅人〉的本事」，改說「還沒被讀懂的本事」；說了背包裡沒有的道具後，會再交代一次眼前的局面；一幕結算後打字，不再回「這一幕還沒落幕」（意思相反），改說「這一幕已經落幕」；手機上酒館的場景名牌不再重複狀態列已有的時刻（原本會折成兩行）。
9 桌面建角牌面說明、大廳圖示說明、屬性與裝備欄名放大；「這一輪的細節」加上展開箭頭；擲骰時藏起地區名牌；背包頁下方的空框（開發者視圖的外框）沒開時不顯示。
10 手機封面：有存檔時「點擊任意處繼續冒險」和「新的旅程」疊在同一高度；改成提示字上移、「新的旅程」置中在下面。
用法：python3 apply34.py <index.html> [...]"""
import sys, json

MARK = "擴充（三十三）"
ANCHOR = 'document.addEventListener("DOMContentLoaded", init);\n</script>'

CSS = r"""
html body .avatar-opt small{ font-size:12px; }
@media (min-width:641px) and (max-width:1100px){
  html body .statusbar .regiontag, html body .statusbar .seedtag{ display:none; }
  html body .statusbar{ flex-wrap:nowrap; }
  html body .statusbar{ overflow:hidden; }
  html body .statusbar > span, html body .statusbar button{ white-space:nowrap; flex:0 0 auto; }
  html body .statusbar > span.partytag, html body .statusbar > span.bondtag, html body .statusbar > span.daytag{ flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; }
  html body .statusbar .spacer{ flex:1 1 0; min-width:0; }
}
@media (min-width:641px) and (max-width:800px){
  html body .statusbar .xpbar, html body .statusbar .hpbar{ display:none; }
}
html body .manual > .panel:has(> #dev-btn[hidden]):has(> #dev-panel[hidden]){ display:none; }
html body .actor.foe.goal{ opacity:1; filter:none; }
html body .actor.foe.goal > .fig{ filter:saturate(.4) brightness(.68); }
html body .summary .id-row{ font-family:"Noto Sans TC",sans-serif; color:var(--ink-soft); font-size:.92rem; margin:2px 0 8px; }
html body .summary .id-row b{ display:inline-block; margin-left:.5em; font-family:inherit; font-size:1.12rem; color:var(--gold); letter-spacing:.06em; }
#bubble-dock{ display:none; }
@keyframes floatRiseS{ 0%{ transform:translateY(0); opacity:0; } 15%{ opacity:1; } 80%{ opacity:1; } 100%{ transform:translateY(-26px); opacity:0; } }
html body .hall-icon .hi-sub, html body .hall-icon .hi-plain{ font-size:13px; }
html body .alloc .an, html body .alloc .am, html body .eq-k{ font-size:12.5px; }
html body .end-more > summary{ list-style:none; }
html body .end-more > summary::-webkit-details-marker{ display:none; }
html body .end-more > summary::before{ content:"▸"; display:inline-block; transition:transform .2s; }
html body .end-more[open] > summary::before{ transform:rotate(90deg); }
html body .end-more:not([open]) > summary::after{ content:"點開看"; font-weight:400; font-size:.82rem; color:var(--ink-soft); letter-spacing:.04em; }
@media (max-width:640px){
  html body .statusbar{ flex-wrap:nowrap !important; gap:4px 6px; padding:5px 8px; row-gap:0; }
  html body .statusbar{ overflow:hidden; }
  html body .statusbar > span{ white-space:nowrap; flex:0 0 auto; }
  html body .statusbar > span.partytag, html body .statusbar > span.bondtag, html body .statusbar > span.daytag{ flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; }
  html body .statusbar .spacer{ flex:1 1 0; min-width:0; }
  html body .statusbar button{ padding:4px 7px; min-width:44px; flex:0 0 auto; white-space:nowrap; }
  html body .stage{ height:clamp(200px,30dvh,280px); }
  html body #stage-scene .bubble{ display:none; }
  #bubble-dock{ display:block; margin:8px 0 2px; }
  #bubble-dock[hidden]{ display:none; }
  html body #bubble-dock .bubble{ position:relative; display:block; inset:auto; right:auto; top:auto; left:auto; margin:0 0 0 auto; width:auto; max-width:none; max-height:none; overflow:visible; font-size:15px; line-height:1.6; padding:8px 12px; animation:none; }
  html body #bubble-dock .bubble::after{ right:calc(18% - 8px); top:-10px; bottom:auto; background:inherit; transform:rotate(-135deg); }
  html body .hint-card.hint-head{ padding:6px 2px 0; border:0; background:none; }
  html body .hint-card.hint-after{ margin-top:2px; }
  html body #bubble-dock .bubble .who{ font-size:12px; }
  html body .floater.stack{ left:4% !important; right:4%; max-width:none; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:14px; line-height:1.3; animation-name:floatRiseS; }
  html body #dice-layer{ display:block; padding:0; }
  html body .stage:has(#dice-layer:not([hidden])) .stage-plate{ visibility:hidden; }
  html body #dice-layer[hidden]{ display:none; }
  html body #dice-layer .d20{ position:absolute; left:calc(48.5% - 27px); top:calc(56% - 27px); width:54px; height:54px; font-size:1.4rem; margin:0; }
  html body #dice-layer .dice-cap{ position:absolute; left:50%; top:8px; transform:translateX(-50%); width:max-content; max-width:92%; margin:0; font-size:13px; text-align:center; white-space:normal; }
}
@media (max-width:640px) and (max-height:720px){
  html body .stage{ height:clamp(180px,28dvh,240px); }
  html body .dialogue .d-text{ font-size:16px; line-height:1.7; }
  html body #bubble-dock .bubble{ font-size:14px; line-height:1.55; padding:6px 11px; }
}
@media (max-width:640px){
  html body .home-blink{ bottom:max(74px, calc(62px + env(safe-area-inset-bottom,0px) + var(--bottom-padding,0px))); }
  html body .home-new{ left:50%; right:auto; transform:translateX(-50%); white-space:nowrap; }
}
@media (max-width:430px){
  html body #btn-pack .pk-k{ display:none; }
  html body .statusbar #btn-manual, html body .statusbar #btn-codex{ display:none; }
}
"""

JS = r"""
/* MARK：複檢後的畫面修正，見 dev/修改紀錄/apply34.py */
(function(){
  var st = document.createElement("style"); st.id = "screen-fit-34"; st.textContent = CSSTEXT;
  var mq = window.matchMedia ? window.matchMedia("(max-width:640px)") : { matches:false };
  function dockBubble(){
    var scene = document.getElementById("stage-scene"), dock = document.getElementById("bubble-dock");
    if (!scene || !dock) return;
    var b = scene.querySelector(".bubble");
    if (b && mq.matches){ dock.innerHTML = ""; dock.appendChild(b); dock.hidden = false; }
  }
  function put(){
    document.head.appendChild(st);
    var stage = document.getElementById("stage"), scene = document.getElementById("stage-scene");
    if (!stage || !scene) return;
    var dock = document.createElement("div");
    dock.id = "bubble-dock"; dock.hidden = true; dock.setAttribute("aria-live", "polite");
    stage.parentNode.insertBefore(dock, stage.nextSibling);
    if (window.MutationObserver) new MutationObserver(function(list){
      var redraw = list.some(function(m){ return m.target === scene && m.addedNodes.length; });
      if (redraw && !scene.querySelector(".bubble")){ dock.innerHTML = ""; dock.hidden = true; }
      dockBubble();
    }).observe(scene, { childList:true, subtree:true });
    /* 手機擲骰：骰子在場景裡，先捲回場景，免得骰子滾在畫面外 */
    var dl = document.getElementById("dice-layer");
    if (dl && window.MutationObserver) new MutationObserver(function(){
      if (!dl.hidden && mq.matches){
        var r = stage.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) stage.scrollIntoView({ block:"start" });
      }
    }).observe(dl, { attributes:true, attributeFilter:["hidden"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", put); else put();
})();
/* 手機浮字：一行一個、由上往下排，不再兩欄互相疊住 */
(function(){
  if (typeof spawnFloaters !== "function") return;
  var sf = spawnFloaters;
  spawnFloaters = function(){
    var layer = document.getElementById("fx-layer");
    var before = layer ? layer.querySelectorAll(".floater").length : 0;
    var r = sf.apply(this, arguments);
    try {
      if (layer && window.matchMedia && window.matchMedia("(max-width:640px)").matches){
        var all = layer.querySelectorAll(".floater");
        for (var i = before, j = 0; i < all.length; i++, j++){
          all[i].classList.add("stack");
          all[i].style.top = (24 + j * 12) + "%";
        }
      }
    } catch (e){}
    return r;
  };
})();
/* 手機建議卡：標題留在卡片上方，說明移到卡片下方，第一屏看得到選項 */
(function(){
  if (typeof renderSuggestionCards !== "function") return;
  var rsc = renderSuggestionCards;
  renderSuggestionCards = function(){
    var area = rsc.apply(this, arguments);
    try {
      if (window.matchMedia && window.matchMedia("(max-width:640px)").matches){
        var hc = area.querySelector(".hint-card"), grid = area.querySelector(".suggest-grid"), lab = hc && hc.querySelector(".h-label");
        if (hc && grid && lab){
          var head = document.createElement("div");
          head.className = "hint-card hint-head";
          head.appendChild(lab);
          hc.classList.add("hint-after");
          hc.parentNode.insertBefore(head, hc);
          grid.parentNode.insertBefore(hc, grid.nextSibling);
        }
      }
    } catch (e){}
    return area;
  };
})();
/* 背包裡沒有的道具：說完之後把眼前的局面再交代一次，下一個行動擲骰時畫面不會停在「不在身上」 */
function missHint(){
  try {
    if (S.phase === "guardian") return "守護者還在等你用自己的方式證明。";
    if (S.phase === "event" && S.current && S.current.skel) return "眼前的局面還在等你：" + (EVENT_HINTS[S.current.skel.id] || "你可以試著交涉、逃跑，或做任何事。");
  } catch (e){}
  return "";
}
/* 結算：稱號一列橫跨，其他補上的列放進「這一輪的細節」 */
function endPrependRows(sum, rows){
  var idRow = null, rest = [];
  rows.forEach(function(r){ if (r[0] === "霧裡的人記得你是" || r[0] === "這一輪的你") idRow = r; else rest.push(r); });
  var restHtml = rest.map(function(r){ return '<div class="row"><span class="k">' + esc(r[0]) + '</span><span>' + esc(r[1]) + "</span></div>"; }).join("");
  var det = sum.querySelector("details.end-more"), head = det && det.querySelector("summary");
  if (restHtml){ if (head) head.insertAdjacentHTML("afterend", restHtml); else sum.insertAdjacentHTML("afterbegin", restHtml); }
  if (idRow) sum.insertAdjacentHTML("afterbegin", '<div class="id-row">' + esc(idRow[0]) + "<b>" + esc(idRow[1]) + "</b></div>");
}
"""

ONE = [
    ('sum.insertAdjacentHTML("afterbegin", rows.map(function(r){ return \'<div class="row"><span class="k">\' + esc(r[0]) + \'</span><span>\' + esc(r[1]) + "</span></div>"; }).join(""));',
     'endPrependRows(sum, rows);', 1),
    ('"</span>狀態／背包";', '"</span><span class=\\"pk-k\\">狀態／</span>背包";', 1),
    ('"你還站在路口，霧在腳邊打轉。先沿著路往前走，到了地方再使出來。"', '"你還站在路口，這裡沒有人，也沒有事等你處理。先沿著路往前走，到了地方再說。"', 1),
    ('"石壁上的字微微發光，像在等你自己讀懂。你想：", "古文字不回答，只是一直在那裡。你對自己說："', '"石上的刻痕微微發光，像在等你自己讀懂。你想：", "刻痕不會回答，只是一直在那裡。你對自己說："', 1),
    ('"建議行動 · 點一下填入，可改字"', '"建議行動 · 點一下就行動，也可以自己寫"', 1),
    ('function traitNames(){ return S.traits.map(function(x){ return "〈" + x.name + "〉"; }).join("、"); }',
     'function traitNames(){ return S.traits.map(function(x){ return "〈" + x.name + "〉"; }).join("、").replace(/^〈無名旅人〉$/, "還沒被讀懂"); }', 1),
    ('summon.character.traits.map(function(tr){ return "〈" + tr.name + "〉"; }).join("、")',
     'summon.character.traits.map(function(tr){ return "〈" + tr.name + "〉"; }).join("、").replace(/^〈無名旅人〉$/, "還沒被讀懂")', 1),
    ('pushStory("n", typeof parse.missingItem === "string"', 'pushStory("sys", typeof parse.missingItem === "string"', 1),
    ('"」不在身上。"', '"」不在身上。" + missHint()', 1),
    (': "你伸手往背包裡摸，指尖只碰到布底——你說的那樣東西，不在身上。");', ': "你伸手往背包裡摸，指尖只碰到布底——你說的那樣東西，不在身上。" + missHint());', 1),
    ('"這一幕還沒落幕——先沿著路往前走。"', '"這一幕已經落幕。先往下走，到了下一幕再說。"', 1),
    ('" 幕 · " + tavernClock()', '" 幕" + (window.matchMedia && matchMedia("(max-width:640px)").matches ? "" : " · " + tavernClock())', 1),
]


def apply(path):
    s = open(path, encoding="utf-8").read()
    if MARK in s:
        print(path, "已套用過，略過"); return
    assert s.count(ANCHOR) == 1, path
    for old, new, n in ONE:
        c = s.count(old)
        assert c == n, (path, old[:60], c)
        s = s.replace(old, new)
    js = JS.replace("MARK", MARK).replace("CSSTEXT", json.dumps(CSS, ensure_ascii=False))
    s = s.replace(ANCHOR, js + ANCHOR)
    open(path, "w", encoding="utf-8").write(s)
    print(path, "ok")


if __name__ == "__main__":
    for p in sys.argv[1:]:
        apply(p)
