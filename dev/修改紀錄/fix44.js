/* ============================================================
   擴充（四十四）：依 12/16 複測回報補修剩下的項目（從成因修）
   一、結果區只顯示「這一回合」的輸入與骰子：以上一段結果為界，不跨回合抓舊的輸入。
      以物換門／讓同伴留下也記成你這一回合做的事。
   二、狀態列的同行者：寬度不夠時改用短寫（「洛恩」「洛恩等 2 人」），不靠裁切。
   三、同一類句子不連著重複：失敗的「就差一點」與結果補句由同一個挑句器挑，
      會避開最近用過的句子，也會看對象是人、野獸還是機關。
   四、對同伴說的請求（「請洛恩……」）在守護者面前也算數，走同伴那條路，吃同伴加成。
   五、自創權柄：裁定與技能庫照實寫出兩種屬性；自己寫的生命代價會換威力；
      裁定可以取消，技能庫裡的自創權柄可以改寫。
   六、舞台：沒有專屬人像的對象改用剪影，不再把區域風景裁一塊當人像；
      人像不再套第二層框；長台詞移到舞台下方，不在泡泡裡捲動。
   七、版面：四張行動卡排成兩排兩張；短標不留孤字；手機輸入列固定在下方。
   ============================================================ */

/* ---------- 三、挑句器：避開最近用過的句子 ---------- */
var LinePick = (function(){
  function mem(){
    if (!S) return { recent:[] };
    if (!S._lp || !S._lp.recent) S._lp = { recent:[] };
    return S._lp;
  }
  function pick(pool){
    pool = (pool || []).filter(Boolean);
    if (!pool.length) return "";
    var m = mem(), start = ((S && S.turnsUsed) || 0) % pool.length;
    for (var i = 0; i < pool.length; i++){
      var line = pool[(start + i) % pool.length];
      if (m.recent.indexOf(line) < 0){ remember(line); return line; }
    }
    /* 全都用過：挑最久以前用的那一句 */
    var best = pool[0], at = Infinity;
    pool.forEach(function(l){ var k = m.recent.indexOf(l); if (k < at){ at = k; best = l; } });
    remember(best);
    return best;
  }
  function remember(line){
    var m = mem();
    m.recent = m.recent.filter(function(x){ return x !== line; });
    m.recent.push(line);
    if (m.recent.length > 24) m.recent = m.recent.slice(-24);
  }
  return { pick:pick, remember:remember };
})();

/* 這一幕的對象是哪一類：人、野獸、機關石像、地方或東西 */
function sceneTargetKind(cfg){
  try {
    if (cfg && cfg.special === "guardian") return "guardian";
    if (!S || !S.current || !S.current.skel) return "place";
    var sk = S.current.skel, a = EVENT_ACTOR[sk.id] || "monster";
    if (S.current.npcId || a === "npc" || a === "stall" || a === "traveler" || (typeof HUMAN_FOE !== "undefined" && HUMAN_FOE[sk.id])) return "person";
    if (a === "monster"){
      var id = typeof ActorArt === "object" ? ActorArt.identityOf(sk.id, sk.actorLabel || "") : "beast";
      var R = regionNow();
      if (/^(person|lone|group|vendor|npc:|comp:)/.test(id)) return "person";
      if (sk.id === "ambush" && /傀儡|魔像|機關|石像/.test(R.creature || "")) return "machine";
      return "beast";
    }
    if (a === "trap" || a === "runes" || a === "altar") return "machine";
    return "place";
  } catch (e){ return "place"; }
}

var NEAR_MISS = {
  attack:{ any:["就差一點。你的攻擊擦過要害，偏的那一下你看得很清楚。",
                "就差一點。刃口碰到了，卻沒能吃進去；下一次你知道該壓低半寸。",
                "就差一點。對方側身的時機比你預想的早，你把那個節奏記住了。"] },
  search:{ any:["就差一點。關鍵的細節在指尖前滑走，你卻看清了它藏身的方向。",
                "就差一點。你翻到了邊角，最要緊的那一塊還壓在底下。",
                "就差一點。痕跡斷在半路，可你知道它是往哪邊去的。"] },
  talk:{ person:["就差一點。話到嘴邊，對方的眼神鬆動了一瞬，下一句你知道該怎麼說了。",
                 "就差一點。對方差點點頭，最後還是把話吞了回去。",
                 "就差一點。你看見對方嘴角動了一下，那是快被說動的樣子。"],
         beast:["就差一點。牠停下來歪著頭聽，像在分辨你的聲音，最後還是退回了原地。",
                "就差一點。你放低聲音，牠的耳朵轉向你，喉嚨裡的低吼小了一點。",
                "就差一點。牠沒有撲上來，只是死死盯著你，在等你下一步。"],
         machine:["就差一點。話音落下，齒輪停了一拍，又照原來的節奏轉起來。",
                  "就差一點。石面上的刻痕亮了一瞬，像聽見了，又暗了下去。"],
         guardian:["就差一點。守護者的光晃了一下，像是聽進去了一半。",
                    "就差一點。守護者沉默得比平常久，碎片的光微微一顫。"],
         place:["就差一點。你的話落進霧裡，回聲比剛才近了一些。"] },
  move:{ any:["就差一點。指尖擦過落點，身體卻記住了那個距離。",
              "就差一點。腳下一滑，你及時抓住了邊緣，下一次會踩得更穩。"] },
  think:{ any:["就差一點。答案的輪廓浮出來了，只差最後一塊。",
               "就差一點。你想到一半，有一個環節還接不上。"] },
  flee:{ any:["就差一點。出口就在眼前，霧卻先一步合攏，你記住了它合攏的節奏。",
              "就差一點。你衝出幾步，又被逼了回來，退路的形狀卻看清了。"] },
  any:{ any:["就差一點。霧在最後一刻偏了方向，你伸手抓了個空，但它偏的方向你看懂了。",
             "就差一點。事情只差一步沒成，那一步在哪裡，你心裡有數。"] }
};
function nearMissLine(cfg){
  var set = NEAR_MISS[cfg && cfg.intent] || NEAR_MISS.any;
  var kind = sceneTargetKind(cfg);
  var pool = set[kind] || set.any || (kind === "machine" ? set.place : null) || set.person || NEAR_MISS.any.any;
  return LinePick.pick(pool);
}

/* 結果補句：依結果與對象挑，避開最近用過的 */
var AFTER_LINES = {
  ok:["你鬆了一口氣，手心還留著一點汗。", "四周安靜下來，只剩霧貼著地面慢慢流動。", "這件事算是過去了，你把它記在心裡。",
      "你把呼吸放慢，等心跳跟上腳步。", "你拍掉袖口的灰，往前看了一眼。", "肩上那股緊繃鬆了下來。",
      "霧往後退了一點，路比剛才清楚。", "你點點頭，把這一步走穩了。"],
  fail:["你咬了咬牙，把剛才的狼狽吞了回去。", "你站在原地緩了一口氣，記下這次的教訓。", "你甩了甩發麻的手，沒讓自己停太久。",
        "膝蓋還在發軟，你撐著站直了。", "你抹掉額上的汗，重新估量眼前的情況。", "這一下吃了虧，你把它記在帳上。",
        "你把氣息壓穩，沒讓慌亂寫在臉上。", "疼歸疼，你還站得住。"],
  away:["你沒有回頭。霧很快把剛才那一幕蓋住了。", "你把這件事留在身後，腳下沒有停。", "身後安靜下來，你也沒再多想。",
        "你繞開了，腳步聲很快被霧吞掉。", "那一幕留在原地，你走你的路。"]
};
function afterLine(which){ return LinePick.pick(AFTER_LINES[which] || AFTER_LINES.ok); }

/* ---------- 四、對同伴說的請求 ---------- */
(function(){
  if (typeof Understand !== "object") return;
  var REQ = /(請|讓|幫|拜託|麻煩|叫|託|問問)/;
  var up = Understand.prepare;
  Understand.prepare = function(text, parse){
    var out = up.apply(this, arguments);
    try {
      if (!S || !parse || parse.cheat || parse.modern || S.mode === "tavern") return out;
      if (S.phase !== "guardian" && !(S.phase === "event" && !parse.intent)) return out;
      var t = String(text || ""), p = S.party || [];
      for (var i = 0; i < p.length; i++){
        var C = COMPANIONS[p[i].id], at = C ? t.indexOf(C.name) : -1;
        if (at < 0) continue;
        var m = REQ.exec(t);
        if (!m || IntentParser._negated(t, m.index)) continue;
        parse.intent = "help";
        parse.intents = [{ id:"help" }].concat((parse.intents || []).filter(function(x){ return x && x.id !== "help"; }));
        parse.unknown = false; parse.question = false;
        (parse._understood = parse._understood || []).push("companion-request");
        break;
      }
    } catch (e){}
    return out;
  };
})();

/* ---------- 五、自創權柄：自己寫的生命代價換威力 ---------- */
(function(){
  var ev = SkillEvaluator.evaluate;
  SkillEvaluator.evaluate = function(name, desc, level){
    var v = ev.apply(this, arguments);
    try {
      var m = /HP -(\d+)（自訂代價）/.exec(v.debuff || "");
      if (m && Number(m[1]) >= 3 && v.bonus < v.maxBonus){
        v.bonus += 1;
        v.debuff = "使用後 HP -" + m[1] + "（自訂代價，換威力 +1）";
      }
    } catch (e){}
    return v;
  };
})();

/* ---------- 二、六、七：樣式 ---------- */
(function(){
  var st = document.createElement("style");
  st.id = "fix-44";
  st.textContent = [
    /* 同行者：寬的時候全名，窄的時候短寫；不靠裁切 */
    "html body .statusbar .partytag .pt-short{ display:none; }",
    "@media (max-width:1100px){",
    "  html body .statusbar > span.partytag{ flex:0 0 auto !important; min-width:auto !important; overflow:visible !important; text-overflow:clip !important; }",
    "  html body .statusbar .partytag .pt-full{ display:none; }",
    "  html body .statusbar .partytag .pt-short{ display:inline; }",
    "  html body .statusbar > span.bondtag, html body .statusbar > span.daytag{ flex:0 1 auto; min-width:0; }",
    "}",
    /* 舞台人像：圖本身有框，不再套第二層 */
    "html body .stage .actor .fig{ border:0; outline:0; background:transparent; box-shadow:none; }",
    "html body .stage .actor .fig::before{ content:none; }",
    "html body .stage .actor .fig .art-img{ filter:drop-shadow(0 8px 14px rgba(0,0,0,.5)); }",
    /* 沒有專屬人像：剪影 */
    "html body .fig-none{ display:block; position:relative; aspect-ratio:5/6; width:100%; }",
    "html body .fig-none svg{ position:absolute; left:12%; right:12%; bottom:0; width:76%; height:auto; opacity:.82; }",
    "html body .fig-none::after{ content:\"\"; position:absolute; left:8%; right:8%; bottom:-4%; height:14%; border-radius:50%; background:radial-gradient(ellipse at center, rgba(0,0,0,.45), transparent 70%); }",
    /* 泡泡不捲動；長台詞改在舞台下方 */
    "html body .bubble{ scrollbar-width:none; }",
    "html body .bubble::-webkit-scrollbar{ display:none; width:0; height:0; }",
    "@media (min-width:641px){",
    "  html body #bubble-dock:not([hidden]){ display:block; margin:8px 0 2px; }",
    "  html body #bubble-dock .bubble{ position:relative; display:block; inset:auto; margin:0 0 0 auto; width:auto; max-width:none; max-height:none; overflow:visible; animation:none; }",
    "  html body #bubble-dock .bubble::after{ right:calc(18% - 8px); top:-10px; bottom:auto; background:inherit; transform:rotate(-135deg); }",
    "}",
    /* 四張行動卡：兩排兩張 */
    "html body #choices:has(> :nth-child(4):last-child){ grid-template-columns:repeat(2,minmax(0,1fr)); }",
    /* 短標不留孤字 */
    "html body .hall-icon .hi-sub, html body .hall-icon .hi-plain, html body .avatar-opt small, html body .avatar-opt b, html body .avatar-opt strong, html body .choice-btn > span{ text-wrap:balance; }",
    /* 手機：輸入列固定在下方 */
    "@media (max-width:640px){",
    "  html body #action-area .inputrow.big{ position:sticky; bottom:0; z-index:6; margin:10px -8px 0; padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px)); background:var(--bar-bg,#0a120e); box-shadow:0 -6px 14px rgba(0,0,0,.35); }",
    "}"
  ].join("\n");
  function put(){ document.head.appendChild(st); }
  if (document.head) put(); else document.addEventListener("DOMContentLoaded", put);
})();
