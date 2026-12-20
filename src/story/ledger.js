/* 故事：狀態承接、動作去重、版本標記與文本守衛（新版世界觀）。 */

var Story50 = (function(){
  var FN = {
    act1:"debt", act2:"debt", act3:"debt", echo:"debt", chain_echo2:"payoff",
    hollow:"debt", belltower:"debt", runes:"debt", altar:"debt", rift:"debt",
    comp_bard:"relation", comp_hunter:"relation", comp_thief:"relation",
    comp_mason:"relation", chain_gang:"relation", traveler:"relation",
    merchant:"relation", hermit:"relation", smith:"relation",
    liar:"relation", chain_liar2:"payoff", chain_liar3:"payoff",
    faction:"relation", chain_faction2:"payoff", chain_faction3:"payoff",
    chain_grateful:"payoff", chain_revenge:"payoff", chain_amends:"payoff",
    campfire:"supply", ferry:"supply", dicestall:"supply",
    ambush:"encounter", bandits:"encounter", wolves:"encounter",
    revenant:"encounter", trap:"encounter", disaster:"encounter",
    armory:"encounter", crossroad:"encounter", lostpack:"encounter",
    bridge:"encounter", eyrie:"encounter", pilgrims:"encounter"
  };
  function fnOf(id){
    if (FN[id]) return FN[id];
    var k = (typeof kindOf === "function") ? kindOf(id) : null;
    if (k === "fight") return "encounter";
    if (k === "ally" || k === "choice") return "relation";
    if (k === "puzzle") return "debt";
    return "encounter";
  }
  var FILL = {
    encounter:["ambush","bandits","wolves","revenant","trap","disaster","armory","bridge","eyrie"],
    relation:["traveler","merchant","comp_hunter","comp_thief","comp_mason","pilgrims","smith"],
    debt:["runes","altar","rift","belltower","lostpack","crossroad"]
  };
  var LEDGER_DEF = {
    ferry:{ name:"下雨的渡口代筆攤" },
    ledger:{ name:"灰色舊帳本" },
    note:{ name:"林姐的借條" },
    dispute:{ name:"匿名紙條" },
    echo:{ name:"自己的夢魘迴音" }
  };
  function st(){
    if (!S) return null;
    if (!S._story50) S._story50 = { ledger:{}, hooks:{}, bridges:0, route:null };
    if (!S._story50.ledger) S._story50.ledger = {};
    return S._story50;
  }
  function plant(id){
    var s = st(); if (!s || s.ledger[id]) return;
    s.ledger[id] = { planted:S.turnsUsed + 1, paid:0 };
    S.log.push({ turn:S.turnsUsed + 1, type:"story50-plant", id:id });
  }
  function pay(id, how){
    var s = st(); if (!s) return;
    if (!s.ledger[id]) s.ledger[id] = { planted:S.turnsUsed + 1, paid:0 };
    if (s.ledger[id].paid) return;
    s.ledger[id].paid = S.turnsUsed + 1;
    S.log.push({ turn:S.turnsUsed + 1, type:"story50-pay", id:id, how:how || "" });
  }
  function unpaid(){
    var s = st(); if (!s) return [];
    return Object.keys(s.ledger).filter(function(id){ return !s.ledger[id].paid; });
  }
  function rebuild(){
    var s = st(); if (!s || s._rebuilt) return;
    s._rebuilt = true;
    try {
      (S.log || []).forEach(function(e){
        if (e.type !== "event-start") return;
        if (e.skel === "ferry") plant("ferry");
        if (e.skel === "liar") plant("note");
        if (e.skel === "faction") plant("dispute");
        if (e.skel === "echo") plant("echo");
        if (e.skel === "chain_liar3") pay("note", "rebuild");
        if (e.skel === "chain_faction3") pay("dispute", "rebuild");
        if (e.skel === "chain_echo2") pay("echo", "rebuild");
      });
      if (S.clues && S.clues.ledger) plant("ledger");
    } catch (e){}
  }
  function route(){
    if (!S) return "face";
    var dom = (typeof dominantReaction === "function") ? dominantReaction() : "face";
    var s = st(); if (s) s.route = dom;
    return dom;
  }
  var VOICE = {
    lin:["「這條巷子我走過。……至少走過一半，收你便宜點。」",
         "「上次的事算我的。這次先聽完，再決定要不要。」",
         "「客套話不用說，這條情報比較實在。」"],
    jianglai:["「外頭雨大，先坐著喝杯熱茶吧。」",
              "「寫信三文。不急，想清楚再說。」",
              "「這場雨還沒停，有空經過再來坐。」"],
    xiaoman:["「寫完我替你摺好。」",
             "「這句話我寫慢一點，免得墨糊了。」",
             "「『我會回來』這句不寫。別的都可以。」"]
  };
  function hookFor(){ return ""; }
  function bridge(){ return ""; }
  return { FN:FN, fnOf:fnOf, FILL:FILL, st:st, plant:plant, pay:pay, unpaid:unpaid,
           rebuild:rebuild, route:route, bridge:bridge, VOICE:VOICE, hookFor:hookFor,
           LEDGER_DEF:LEDGER_DEF };
})();

var Story51 = (function(){
  function st(){
    if (!S) return null;
    if (!S._story51) S._story51 = { bridgeUsed:[], quoteUsed:[], frameUsed:[], kindness:{}, namePlants:{} };
    var s = S._story51;
    if (!s.bridgeUsed) s.bridgeUsed = [];
    if (!s.quoteUsed) s.quoteUsed = [];
    if (!s.frameUsed) s.frameUsed = [];
    if (!s.kindness) s.kindness = {};
    if (!s.namePlants) s.namePlants = {};
    return s;
  }
  function hash(str){
    var h = 2166136261 >>> 0;
    str = String(str || "");
    for (var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function log51(type, extra){
    try {
      var e = { turn:S.turnsUsed, type:type };
      if (extra) for (var k in extra) e[k] = extra[k];
      S.log.push(e);
    } catch (err){}
  }
  function trueName(){ return (S && S.charName) || "旅人"; }
  function namePlant(){}
  function lastCheck(){
    var L = (S && S.log) || [];
    for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check") return L[i];
    return null;
  }
  var BRIDGES = [
    { id:"cons-ok-1", when:"ok", t:function(){ return "剛才那一步走穩了，身後的白霧重新合攏。"; } },
    { id:"cons-ok-2", when:"ok", t:function(){ return "你把剛才那口氣慢慢吐出來，腳步穩了幾分。"; } },
    { id:"cons-ok-3", when:"ok", t:function(){ return "身後安靜下來。"; } },
    { id:"cons-ok-4", when:"ok", t:function(){ return "你確認了一下口袋裡的隨身物品，都還在。"; } },
    { id:"cons-bad-1", when:"bad", t:function(){ return "剛才留下的疼還在，一走動就提醒你別大意。"; } },
    { id:"cons-bad-2", when:"bad", t:function(){ return "你沒有回頭，繼續往前走。"; } },
    { id:"cons-bad-3", when:"bad", t:function(){ return "白霧把聲響吞乾淨了，只剩你自己的呼吸聲。"; } },
    { id:"cons-bad-4", when:"bad", t:function(){ return "走出好一段，你才發現指節一直攥得很緊。"; } },
    { id:"obj-hurt", when:"hurt", t:function(){ return "傷口隨著腳步一跳一跳地疼，你放慢了速度。"; } },
    { id:"obj-mind", when:"lowmind", t:function(){ return "耳鳴還沒全退，剛才的畫面一直在腦子裡打轉。"; } },
    { id:"obj-purse", when:"poor", t:function(){ return "口袋裡的零錢所剩不多。"; } },
    { id:"rel-warm", when:"warm", t:function(c){ return c.who + "剛才看你的眼神，和剛見面時不一樣了。"; } },
    { id:"rel-cold", when:"cold", t:function(c){ return c.who + "那邊的事還沒真正翻頁。"; } },
    { id:"sense-1", when:"any", t:function(){ return "霧裡的氣味變了，帶著潮濕與灰塵的味道。"; } },
    { id:"sense-2", when:"any", t:function(){ return "腳下的地面換了材質，你低頭看了一眼又抬起頭。"; } },
    { id:"sense-3", when:"any", t:function(){ return "遠處傳來一聲輕響，又很快安靜下去。"; } },
    { id:"party-1", when:"party", t:function(c){ return c.party + "的腳步聲跟在身邊，這片白霧倒沒那麼孤單。"; } },
    { id:"late-1", when:"late", t:function(){ return "白霧更安靜了，像是離出口只差最後一段。"; } },
    { id:"late-2", when:"late", t:function(){ return "回頭看時，剛才走過的路已經完全看不見了。"; } }
  ];
  function bridge(ev){
    if (!S || S.mode === "tavern" || !ev || !ev.skel) return "";
    if (ev.skel.act || ev.skel.id === "ferry") return "";
    var prev = lastCheck();
    if (!prev) return "";
    var s = st(); if (!s) return "";
    var ok = prev.outcome === "success" || prev.outcome === "crit";
    var who = prev.npcId && typeof NPCS === "object" && NPCS[prev.npcId] ? NPCS[prev.npcId].name : null;
    var att = (prev.npcId && S.attitudes && typeof S.attitudes[prev.npcId] === "number") ? S.attitudes[prev.npcId] : null;
    var ctx = {
      ev: prev.event || "路上", who: who,
      party: (S.party && S.party.length && typeof COMPANIONS === "object")
        ? S.party.map(function(p){ return COMPANIONS[p.id] ? COMPANIONS[p.id].name : ""; }).filter(Boolean).join("和") : ""
    };
    var tags = { any:true };
    tags[ok ? "ok" : "bad"] = true;
    if (S.hp != null && S.maxHp && S.hp <= S.maxHp * 0.45) tags.hurt = true;
    if (S.mind != null && S.maxMind && S.mind <= S.maxMind * 0.45) tags.lowmind = true;
    if ((S.gold || 0) <= 8) tags.poor = true;
    if (who && att != null) tags[att >= 2 ? "warm" : att <= -2 ? "cold" : "any"] = true;
    if (ctx.party) tags.party = true;
    if ((S.regionIdx || 0) >= 2) tags.late = true;
    if (ok && !tags.hurt && !tags.lowmind &&
        hash("silence:" + String(S.seed || "") + ":" + S.turnsUsed + ":" + ctx.ev) % 4 === 0){
      return "";
    }
    var pool = BRIDGES.filter(function(b){ return tags[b.when] && s.bridgeUsed.indexOf(b.id) < 0; });
    if (!pool.length){
      var recent = s.bridgeUsed.slice(-5);
      s.bridgeUsed = recent.slice();
      pool = BRIDGES.filter(function(b){ return tags[b.when] && recent.indexOf(b.id) < 0; });
    }
    if (!pool.length) return "";
    var pick = pool[hash(String(S.seed || "") + ":" + S.turnsUsed + ":" + ctx.ev + ":" + ev.skel.id) % pool.length];
    s.bridgeUsed.push(pick.id);
    return pick.t(ctx);
  }
  var ACTORS = ["迷路的樹影", "停不住的叫號機", "拉不下的鐵捲門", "永不進站的列車",
                "反鎖的頂樓鐵門", "空座位的黃昏", "江萊", "小滿", "林姐",
                "阿哲", "陳叔", "小葵", "阿凱", "阿豪"];
  var VERBS = ["站起身", "站起來", "起身", "重新坐下", "坐下", "伸出手", "抬起頭",
               "轉過身", "退開", "讓開道路", "側身讓路", "打開"];
  function dedupeActions(text){
    if (!text) return text;
    var parts = String(text).match(/[^。！？]*[。！？][」』）)]*/g);
    if (!parts) return text;
    var rest0 = String(text).slice(parts.join("").length);
    var seen = {}, out = [];
    parts.forEach(function(sent){
      var dup = null;
      for (var i = 0; i < ACTORS.length && !dup; i++)
        for (var j = 0; j < VERBS.length; j++){
          var key = ACTORS[i] + "|" + VERBS[j];
          if (sent.indexOf(ACTORS[i]) >= 0 && sent.indexOf(VERBS[j]) >= 0){
            if (seen[key]) dup = { actor:ACTORS[i], verb:VERBS[j] };
            else seen[key] = 1;
          }
        }
      if (!dup){ out.push(sent); return; }
      var clauses = sent.split("，").map(function(cl){
        if (cl.indexOf(dup.verb) < 0) return cl;
        if (cl.indexOf("「") < 0) return null;
        var colon = cl.indexOf("：");
        return colon >= 0 ? cl.slice(colon + 1) : cl;
      }).filter(function(cl){ return cl; });
      var rest = clauses.join("，").replace(/^[，、\s]+/, "");
      if (rest && !/[。！？][」』）)]*$/.test(rest)) rest += "。";
      if (rest.replace(/[。！？\s]/g, "").length >= 4) out.push(rest);
    });
    return out.join("") + rest0;
  }
  function kindnessPlant(){}
  function rimUnpaid(){ return false; }
  function rimPayText(){ return false; }
  function guardianQuote(){ return ""; }
  function rebuild(){ var s = st(); if (s) s._rebuilt = true; }
  return { st:st, trueName:trueName, namePlant:namePlant, bridge:bridge,
           dedupeActions:dedupeActions, kindnessPlant:kindnessPlant,
           rimUnpaid:rimUnpaid, rimPayText:rimPayText,
           guardianQuote:guardianQuote, rebuild:rebuild, log51:log51 };
})();

(function(){
  if (typeof Story50 === "object") Story50.bridge = Story51.bridge;
})();

(function(){
  if (typeof newRun === "function"){
    registerHookStage("newRun", "story/ledger:newRun#1", 45.000, function(next){
      return function(){
        var r = next.apply(this, arguments);
        try {
          if (S && S.mode !== "tavern"){
            S._story50 = { ledger:{}, hooks:{}, bridges:0, route:null, _rebuilt:true };
            S._story51 = { bridgeUsed:[], quoteUsed:[], frameUsed:[], kindness:{}, namePlants:{}, _rebuilt:true };
            saveGame();
          }
        } catch (e){}
        return r;
      };
    });
  }
  if (typeof loadGame === "function"){
    registerHookStage("loadGame", "story/ledger:loadGame#2", 45.001, function(next){
      return function(){
        var r = next.apply(this, arguments);
        try { if (S && S.mode !== "tavern"){ Story50.rebuild(); Story51.rebuild(); } } catch (e){}
        return r;
      };
    });
  }
  if (typeof eventOpening === "function"){
    registerHookStage("eventOpening", "story/ledger:eventOpening#3", 45.002, function(next){
      return function(ev){
        var s = next.apply(this, arguments);
        try {
          if (S && S.mode !== "tavern" && ev && ev.skel){
            var b = Story50.bridge(ev);
            if (b && s.indexOf(b.slice(0, 10)) < 0) s = b + s;
          }
        } catch (e){}
        return s;
      };
    });
  }
  if (typeof npcLineFor === "function"){
    registerHookStage("npcLineFor", "story/ledger:npcLineFor#6", 45.005, function(next){
      return function(id){
        try {
          if (S && S.mode !== "tavern" && Story50.VOICE[id] && S.current && S.current.npcId === id){
            var n = (S._npcLineCount && S._npcLineCount[id]) || 0;
            if (n % 2 === 1) return Story50.VOICE[id][n % Story50.VOICE[id].length];
          }
        } catch (e){}
        return next.apply(this, arguments);
      };
    });
  }
})();

window.GAME_VERSION = GAME_VERSION;

(function(){
  function badge(){
    if (document.getElementById("game-version")) return;
    var el = document.createElement("div");
    el.id = "game-version";
    el.textContent = GAME_VERSION;
    el.setAttribute("aria-label", "版本：" + GAME_VERSION);
    el.style.cssText = "position:fixed;right:10px;bottom:8px;z-index:60;" +
      "font-size:11px;letter-spacing:.08em;color:rgba(232,220,188,.55);" +
      "text-shadow:0 1px 3px rgba(0,0,0,.8);pointer-events:none;" +
      "font-family:inherit;user-select:none;";
    document.body.appendChild(el);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", badge);
  else badge();

  /* 設定頁尾版號：說書人之席與書中規矩開啟時附上。 */
  window.openHomeModal = function(title, bodyHtml){
    if ((title === "說書人之席" || title === "書中規矩") &&
        String(bodyHtml).indexOf("game-version-note") < 0){
      bodyHtml += "<p class='sys-note game-version-note' " +
        "style='margin-top:14px;opacity:.65;font-size:.82em'>" +
        "這一版：" + GAME_VERSION +
        "。和組員對版時看這裡；若與最新版不同，請重新整理頁面。</p>";
    }
    return openHomeModalCore(title, bodyHtml);
  };
})();

/* 文本守衛：近義去重、空引號清理，並確保玩家可見敘事絕不出現禁詞 */
var Story53 = (function(){
  function st(){
    if (typeof S !== "object" || !S) return null;
    if (!S._story53) S._story53 = { revealed:{} };
    if (!S._story53.revealed) S._story53.revealed = {};
    return S._story53;
  }
  function reveal(id){
    var s = st(); if (!s) return false;
    if (s.revealed[id]) return false;
    s.revealed[id] = (S.turnsUsed || 0) + 1;
    try { S.log.push({ turn:S.turnsUsed, type:"story53-reveal", id:id }); } catch (e){}
    return true;
  }
  function lastEntry(kind){
    if (!S || !S.story) return null;
    for (var i = S.story.length - 1; i >= 0; i--){
      if (S.story[i].k === "h" && kind !== "h") break;
      if (S.story[i].k === kind) return S.story[i];
    }
    return null;
  }
  function norm(t){ return String(t).replace(/[，。！？、；：「」『』（）—…\s]/g, ""); }
  function dedupeNear(text){
    if (!text) return text;
    var parts = String(text).match(/[^。！？]*[。！？][」』）)]*/g);
    if (!parts) return text;
    var rest = String(text).slice(parts.join("").length);
    var kept = [];
    parts.forEach(function(sent){
      var n = norm(sent);
      if (n.length < 6){ kept.push(sent); return; }
      for (var i = 0; i < kept.length; i++){
        var k = norm(kept[i]);
        if (k.length < 6) continue;
        var dup = (k === n) || (k.indexOf(n) >= 0) || (n.indexOf(k) >= 0) ||
          (k.slice(0,10) === n.slice(0,10) && Math.abs(k.length - n.length) <= 8);
        if (dup){
          if (n.length > k.length) kept[i] = sent;
          return;
        }
      }
      kept.push(sent);
    });
    return kept.join("") + rest;
  }
  function guardText(text){
    if (!text) return text;
    var t = String(text)
      .replace(/主神/g, "白霧")
      .replace(/：\s*「\s*」/g, "。")
      .replace(/「\s*」/g, "")
      .replace(/『\s*』/g, "")
      .replace(/——\s*。/g, "。")
      .replace(/沉默——(?=[^。！？]*[。！？])/g, "沉默。");
    return dedupeNear(Story51.dedupeActions(t));
  }
  function guardRecent(){
    if (!S || !S.story || S.mode === "tavern") return;
    var changed = false;
    for (var i = S.story.length - 1; i >= 0; i--){
      var e = S.story[i];
      if (e.k === "h" && i < S.story.length - 1) break;
      if ((e.k === "n" || e.k === "res" || e.k === "npc") && e._53g !== e.t){
        e.t = guardText(e.t); e._53g = e.t; changed = true;
      }
    }
    if (changed){
      try { renderAll(); } catch (e){}
      try { saveGame(); } catch (e){}
    }
  }
  return { st:st, reveal:reveal, lastEntry:lastEntry, guardText:guardText, guardRecent:guardRecent };
})();

window.Story53 = Story53;

(function(){
  if (typeof recordEcho === "function"){
    registerHookStage("recordEcho", "story/ledger:recordEcho#15", 45.014, function(next){
      return function(type, text, npcId){
        var e = next.apply(this, arguments);
        try {
          var card = (typeof isSuggestionText === "function") && isSuggestionText(String(text || "").trim());
          if (e) e.src = card ? "card" : "free";
        } catch (err){ if (e && !e.src) e.src = "free"; }
        return e;
      };
    });
  }
  ["presentEvent","presentInterlude","presentGuardian","presentGate"].forEach(function(name){
    try {
      if (typeof eval(name) === "function"){
        registerHookStage(name, "story/ledger:" + name + "#guard", 45.020, function(next){
          return function(){
            var r = next.apply(this, arguments);
            Story53.guardRecent();
            return r;
          };
        });
      }
    } catch (e){}
  });
  if (typeof afterResolution === "function"){
    registerHookStage("afterResolution", "story/ledger:afterResolution#guard", 45.021, function(next){
      return function(){
        var r = next.apply(this, arguments);
        Story53.guardRecent();
        return r;
      };
    });
  }
  try {
    if (typeof TellerPipeline === "object"){
      TellerPipeline.postGuardText = function(kind, j){
        try {
          if (j && (kind === "narrate" || kind === "npc") && j.text) j.text = Story53.guardText(j.text);
          if (j && kind === "scene" && j.opening) j.opening = Story53.guardText(j.opening);
        } catch (e){}
      };
    }
  } catch (e){}
})();
