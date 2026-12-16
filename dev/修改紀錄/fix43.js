/* ============================================================
   擴充（四十三）：依 12/16 複測回報，從共同成因修
   成因甲：守護者前不分「玩家走的是哪一條路」→ GuardianPath：挑戰、承諾、試煉、同伴、回答、答非所問各自結算，
           只有在回答謎題時答錯才算「推理猜錯」
   成因乙：推理認定只認逐字關鍵字 → 同義詞歸一、字序寬鬆比對、照著這一幕看得見的事實下判斷也算
   成因丙：建議卡標示與實際執行走不同的判讀 → 標示改用執行時同一套理解（含說書人卡的效果）
   成因丁：後續文字照「成功／失敗」寫，沒看玩家實際有沒有接下 → 連鎖、結局、回響都照紀錄寫
   成因戊：開場、抽屜、按鈕各自管自己的狀態 → 統一鎖輸入、抽屜寬度跟著版面、按鈕不再換字重排
   成因己：模板沒有分人形、機械、野獸 → 依霧中之敵的身分換量詞與動作
   ============================================================ */

/* ---------- 共用：短句截斷（在標點處斷，補刪節號） ---------- */
function clipWords(t, n){
  var s = String(t == null ? "" : t).trim();
  if (s.length <= n) return s;
  var cut = -1, P = "，。！？；、：,.!?;";
  for (var i = Math.min(n, s.length) - 1; i >= Math.floor(n / 2); i--){
    if (P.indexOf(s.charAt(i)) >= 0){ cut = i; break; }
  }
  return (cut > 0 ? s.slice(0, cut) : s.slice(0, n - 1)) + "……";
}
/* 出身：取第一個短句，不從中間切斷 */
function bgShort(bg){
  var s = String(bg || "").trim(), m = s.split(/[，。、；,;！？!?]/)[0] || s;
  return m.length <= 10 ? m : m.slice(0, 9) + "…";
}

/* ---------- 成因甲：守護者前走的是哪一條路 ---------- */
var GuardianPath = (function(){
  var EXPLICIT = /(我的回答|我回答|答案是|我的答案|謎底|你問的是|你要的答案)/;
  var CHALLENGE = /(挑戰|決鬥|交手|比試|較量|迎戰|一戰|拔劍|拔刀|動手|打倒|擊敗|打贏)/;
  var PROMISE = /(承諾|發誓|保證|答應|立誓|起誓)/;
  var REASON = /(因為|所以|因此|代表|說明|也就是說|既然|可見|這表示|意味著|原來|其實|才是|就是)/;
  var ASK = /([？?]|請問|哪裡|哪兒|什麼|怎麼|為什麼|嗎|呢$)/;
  var OFFER = /(獻上|奉上|供品|供奉|獻給|交換|換取|換你|換它|換祢|給你|給您|給祢|給它)/;
  var REQ = /(請|讓|幫|拜託|交給|麻煩|叫|託)/;
  function neg(t, at){ return at >= 0 && IntentParser._negated(t, at); }
  function anyHit(t, list){
    for (var i = 0; i < (list || []).length; i++){
      var at = t.indexOf(list[i]);
      if (at >= 0 && !neg(t, at)) return true;
    }
    return false;
  }
  function hitRe(t, re){ var m = re.exec(t); return !!(m && !neg(t, m.index)); }
  function regionKeys(rid){ return (GUARDIAN_RIDDLE_KEYS[rid] || []).concat(GUARDIAN_LOGIC[rid] || []); }
  function anyRegionKeys(t){
    return Object.keys(GUARDIAN_LOGIC).some(function(rid){ return anyHit(t, regionKeys(rid)); });
  }
  function companionIn(t){
    var p = (S && S.party) || [];
    for (var i = 0; i < p.length; i++){
      var c = COMPANIONS[p[i].id];
      if (c && t.indexOf(c.name) >= 0) return p[i].id;
    }
    return null;
  }
  /* 是不是對著守護者、試煉說的 */
  function aimed(t, R, intentId){
    if (t.indexOf(R.guardian) >= 0 || /(守護者|碎片|試煉|謎|答案|門|你|您|祢|妳)/.test(t)) return true;
    if (anyRegionKeys(t) || guardianTrialMatch(t, R) >= 0) return true;
    if (OFFER.test(t)) return true;
    return false;
  }
  /* 「這句話是在回答謎題」：本區的謎底或證據 */
  function answering(text){
    try {
      if (!S || S.phase !== "guardian") return false;
      var t = String(text || ""), R = regionNow();
      return hitRe(t, EXPLICIT) || anyHit(t, regionKeys(R.id));
    } catch (e){ return false; }
  }
  function classify(text, intent, parse){
    var t = String(text || ""), R = regionNow(), id = intent && intent.id;
    var cid = companionIn(t);
    if (cid && REQ.test(t)) return { path:"companion", id:cid };
    if (id === "attack" || id === "threaten" || hitRe(t, CHALLENGE)) return { path:"challenge" };
    if (guardianTrialMatch(t, R) >= 0) return { path:"trial" };
    if (hitRe(t, EXPLICIT)) return { path:"answer" };
    var keysHere = anyHit(t, regionKeys(R.id)), keysAny = anyRegionKeys(t);
    if ((id === "promise" || hitRe(t, PROMISE)) && !(keysHere && REASON.test(t))) return { path:"promise" };
    if (keysAny) return { path:"answer" };
    var asking = !!(parse && (parse.question || parse.askedAlso)) || ASK.test(t);
    if ((asking || !id) && !aimed(t, R, id)) return { path:"offtopic" };
    if (id === "trade" && !OFFER.test(t) && /(哪裡|哪兒|有沒有|有賣|賣不賣)/.test(t)) return { path:"offtopic" };
    return { path:"other" };
  }
  return { classify:classify, answering:answering, aimed:aimed };
})();

(function(){
  if (typeof guardianFree !== "function") return;
  var gf = guardianFree;
  guardianFree = function(intent, text, parse){
    var c = { path:"other" };
    try { c = GuardianPath.classify(text, intent, parse); } catch (e){}
    var R = regionNow();
    if (c.path === "offtopic"){
      S._gOffN = (S._gOffN || 0) + 1;
      var lines = [
        R.guardian + "沒有回答這個問題。在這座門前，它只問一件事：",
        R.guardian + "靜靜看著你，像沒聽見。門前的霧裡，只有它的問題還在：",
        "你的話落在門前的石階上，" + R.guardian + "一動也不動。它在等的不是這個："
      ];
      pushStory("n", lines[(S._gOffN - 1) % lines.length]);
      pushStory("npc", GUARDIAN_RIDDLE[R.id] || "「說出你看見的，再說出你相信的。」", { who:R.guardian });
      S.log.push({ turn:S.turnsUsed, type:"guardian-offtopic", input:text, region:R.id });
      renderAll(); saveGame(); return;
    }
    if (c.path === "companion" && COMPANIONS[c.id]){
      var C = COMPANIONS[c.id], base = guardianOutcome("talk", R);
      S._gPath = "companion";
      try {
        resolveAction({
          attr:C.attr || base.attr, dc:base.dc, noTurn:true, extraIntents:[],
          label:"自由行動：" + text, input:text, parse:parse, intent:"help",
          evName:"守護者試煉·" + R.guardian, npcId:null, affix:null, special:"guardian", skelId:"guardian",
          sEff:{ bond:1, gold:10, text:C.name + "上前一步，替你接下了" + R.guardian + "的試煉。碎片落進你掌心時，" + C.name + "只是朝你點了點頭。" },
          fEff:{ hp:-6, text:C.name + "替你擋了一下，還是和你一起被" + R.guardian + "的威壓震退。兩個人都喘著氣，誰也沒有離開門前。" }
        });
      } finally { S._gPath = null; }
      return;
    }
    S._gPath = c.path;
    var args = arguments;
    if (c.path === "answer" && (!intent || intent.id !== "think")) args = [{ id:"think" }, text, parse];
    try { return gf.apply(this, args); } finally { S._gPath = null; }
  };
  var ra = resolveAction;
  resolveAction = function(cfg){
    try {
      if (cfg && cfg.special === "guardian" && S && S._gPath && S._gPath !== "answer"){
        cfg.guessWrong = false; cfg._guessWrongRegion = false;
        cfg._gPath = S._gPath;
      }
    } catch (e){}
    return ra.apply(this, arguments);
  };
})();

/* ---------- 成因乙：推理的認定 ---------- */
(function(){
  var CANON = [
    [/守門者|守門人|守護者/g, "守護者"],
    [/曾經也是|也曾是|原本都是|原本是|本來是|本來都是|以前是|以前都是|曾經是|原來是|原來都是|過去是|從前是/g, "曾是"],
    [/字跡/g, "筆跡"],
    [/一模一樣|完全相同|相同|一樣|同樣/g, "一模一樣"],
    [/還錢的日子|還錢日|到期日|還款日|期限/g, "日子"]
  ];
  var CLAIM = /(不該|還沒|沒到|不是|並非|才對|推斷|推測|判斷|看來|表示|代表|說明|證明|所以|因此|因為|可見|原來|其實|一定是|就是|才是|假的|偽造|騙|挑撥|矛盾|對不上|不對|一模一樣|同一個|曾是)/;
  var MARK = /(推斷|推測|判斷|看來|表示|代表|說明|證明|可見|原來|其實|一定是|才是|是假的|不該|還沒|一模一樣|同一個|曾是|對不上|不對|騙)/;
  var JOKE = /(開玩笑|說笑|笑話|玩笑)/;
  function canon(s){ s = String(s || ""); CANON.forEach(function(c){ s = s.replace(c[0], c[1]); }); return s; }
  function neg(t, at){ return at >= 0 && IntentParser._negated(t, at); }
  /* 關鍵字的字依序出現在不太長的一段裡，就算說到了（「筆跡和錯字都一模一樣」≈「筆跡一模一樣」） */
  function fuzzyHas(t, key){
    var k = String(key || ""); if (!k) return false;
    var at = t.indexOf(k);
    if (at >= 0) return !neg(t, at);
    if (k.length < 4) return false;
    for (var s = t.indexOf(k.charAt(0)); s >= 0; s = t.indexOf(k.charAt(0), s + 1)){
      var j = s + 1, ok = true;
      for (var i = 1; i < k.length; i++){
        var f = t.indexOf(k.charAt(i), j);
        if (f < 0 || f - s >= k.length + 4){ ok = false; break; }
        j = f + 1;
      }
      if (ok && !neg(t, s)) return true;
    }
    return false;
  }
  function strip(text, skelId){
    var t = String(text || "");
    (SUGGESTION_SETS[skelId] || []).forEach(function(c){
      var f = (typeof fillSuggestion === "function" && S) ? fillSuggestion(c.text) : c.text;
      if (f && t.indexOf(f) >= 0) t = t.split(f).join(" ");
    });
    return t.trim();
  }
  function sceneText(){
    try {
      var ev = S.current;
      if (!ev || !ev.skel) return "";
      var d = ev.descText || ev.skel.desc || "";
      return fillText(d, ev);
    } catch (e){ return ""; }
  }
  function overlap(t, d){
    var seen = {}, n = 0;
    for (var i = 0; i + 3 <= t.length; i++){
      var g = t.substr(i, 3);
      if (seen[g] || /[\s，。！？、：；「」『』…]/.test(g)) continue;
      seen[g] = true;
      if (d.indexOf(g) >= 0) n++;
    }
    return n;
  }
  var lj = LogicJudge.judge;
  LogicJudge.judge = function(text, skelId, regionId){
    var r = lj.apply(this, arguments);
    try {
      var raw = strip(text, skelId);
      var jm = JOKE.exec(raw);
      if (jm && !neg(raw, jm.index)) return { pass:false, reason:"joke" };
      if (r.pass) return r;
      if (raw.length < 10) return r;
      if (skelId === "guardian"){
        var ev = (GUARDIAN_LOGIC[regionId] || []).filter(function(k){ return fuzzyHas(raw, k); });
        if (ev.length && CLAIM.test(raw)) return { pass:true, reason:"evidence-fuzzy", hits:ev };
        return r;
      }
      var keys = LOGIC_KEYS[skelId];
      if (!keys) return r;
      var t = canon(raw);
      var strong = (keys.strong || []).filter(function(k){ return fuzzyHas(t, canon(k)); });
      var weak = (keys.weak || []).filter(function(k){ return fuzzyHas(t, canon(k)); });
      if (strong.length && CLAIM.test(t)) return { pass:true, reason:"canon+claim", hits:strong.concat(weak) };
      /* 照這一幕寫出來、看得見的事實下判斷（「借據上的日子是明天，今天不該討債」） */
      if (S && S.phase === "event" && S.current && S.current.skel && S.current.skel.id === skelId){
        var ov = overlap(raw, sceneText());
        if (ov >= 2 && MARK.test(t) && (weak.length || ov >= 3)) return { pass:true, reason:"scene-grounded", hits:weak };
      }
    } catch (err){}
    return r;
  };
})();

/* ---------- 成因乙之二：理解層補上「付錢買下這一幕標了價的東西」與「對著人說的話」 ---------- */
(function(){
  if (typeof Understand !== "object") return;
  var BUY = /(買|換|付|購|拿.{0,3}金幣)/, COIN = /(金幣|錢|枚)/;
  var ADDR = /(^|[，。！\s])(你們|你|妳|您|讓我|放我|別擋|閃開|讓開|借過)/;
  function setIntent(parse, id, why){
    var wrong = parse.intent && parse.intent !== id ? parse.intent : null;
    parse.intent = id;
    parse.intents = [{ id:id }].concat((parse.intents || []).filter(function(x){ return x && x.id !== id && x.id !== wrong; }));
    (parse._understood = parse._understood || []).push(why);
  }
  var up = Understand.prepare;
  Understand.prepare = function(text, parse){
    var out = up.apply(this, arguments);
    try {
      if (!S || !parse || parse.cheat || parse.modern) return out;
      var t = String(text || ""), sk = S.current && S.current.skel;
      var inScene = S.phase === "event" && sk;
      if (inScene && !parse.cheat){
        var paid = (sk.options || []).some(function(o){ return o && o.s && o.s.gold < 0; });
        var bm = BUY.exec(t);
        if (paid && bm && !IntentParser._negated(t, bm.index) && COIN.test(t) &&
            (!parse.intent || /^(help|talk|rest|heal|search|yield)$/.test(parse.intent)) &&
            !(typeof BARGAIN_RE !== "undefined" && BARGAIN_RE.test(t))){
          parse.question = false; parse.rest = false; setIntent(parse, "trade", "pay-listed");
        }
      }
      /* 守護者面前說出答案，就是在答題：用「推理」來判，不按句子裡碰巧出現的動詞（替、幫）去判 */
      if (S.phase === "guardian" && typeof GuardianPath !== "undefined" && !parse.question){
        var gp = null;
        try { gp = GuardianPath.classify(t, parse.intent ? { id:parse.intent } : null, parse); } catch (e){}
        if (gp && gp.path === "answer" && parse.intent !== "think"){ setIntent(parse, "think", "guardian-answer"); parse.unknown = false; }
      }
      if (!parse.intent && !parse.question && (inScene || S.phase === "guardian") && ADDR.test(t)){
        setIntent(parse, "talk", "addressed");
        parse.unknown = false;
      }
      if (parse._understood && parse._understood.length && S.log){
        var last = S.log[S.log.length - 1];
        if (last && last.type === "understand" && last.input === t) last.how = parse._understood.slice();
        else S.log.push({ turn:S.turnsUsed + 1, type:"understand", input:t, how:parse._understood.slice() });
      }
    } catch (err){ if (window.console) console.error(err); }
    return out;
  };
})();

/* ---------- 成因丙：建議卡的標示＝實際執行時的判讀 ---------- */
(function(){
  if (typeof suggestionMeta !== "function") return;
  function metaFor(text, iid){
    var guardian = S.phase === "guardian";
    var skelId = guardian ? "guardian" : S.current.skel.id;
    if (!guardian){
      var oc0 = outcomeForIntent(S.current.skel, iid, text);
      if (!oc0.attr || oc0.dc <= 0) return "<b>免判定</b>";
    }
    if (!needsCheck(skelId, iid, text)) return "<b>免判定</b> · 收穫少一點";
    var oc = guardian ? guardianOutcome(iid, regionNow()) : outcomeForIntent(S.current.skel, iid, text);
    if (!oc.attr || oc.dc <= 0) return "<b>免判定</b> · 收穫少一點";
    var bonus = bonusBreakdown(oc.attr, guardian, { intent:iid, skelId:skelId, text:text }).total;
    return "<b>需判定</b> · " + ATTR_NAME[oc.attr] + " · " + dcLabel(oc.dc) + " · 加值 " + fmtSigned(bonus);
  }
  function fxMeta(fx, text){
    var sk = S.current && S.current.skel;
    var m = /^opt(\d)$/.exec(fx);
    if (m && sk && sk.options[+m[1]]){
      var o = sk.options[+m[1]];
      if (!o.attr) return "<b>免判定</b>";
      var b = bonusBreakdown(o.attr, false, { skelId:sk.id, text:text }).total;
      return "<b>需判定</b> · " + ATTR_NAME[o.attr] + " · " + dcLabel(eventDc(o)) + " · 加值 " + fmtSigned(b);
    }
    var a = /^ally:(\w+)$/.exec(fx);
    if (a && COMPANIONS[a[1]]) return "請" + COMPANIONS[a[1]].name + "幫忙";
    if (typeof FX === "object" && FX.LIST && FX.LIST[fx]) return metaFor(text, FX.LIST[fx].intent);
    return null;
  }
  var sm = suggestionMeta;
  suggestionMeta = function(text, card){
    if (card && card.meta) return card.meta;
    try {
      if (S && (S.phase === "event" || S.phase === "guardian") && (S.current || S.phase === "guardian")){
        var fx = (card && card.fx) || (S._fxCards && S._fxCards[text]);
        if (fx){ var fm = fxMeta(fx, text); if (fm) return fm; }
        var raw = IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
        var p = JSON.parse(JSON.stringify(raw)), n = S.log.length;
        try { Understand.prepare(text, p); } finally { S.log.length = n; }
        if (p.rest) return "營火休整 · 花掉這一幕";
        if (p.intent && p.intent !== raw.intent) return metaFor(text, p.intent);
      }
    } catch (e){}
    return sm.apply(this, arguments);
  };
})();

/* ---------- 成因丁：後續文字照實際發生的事寫 ---------- */
(function(){
  function route(e){ return (e && e.verdict && e.verdict.route) || ""; }
  function refused(e){ return /^disengage|cold-farewell/.test(route(e)) || (e && (e.intent === "flee" || e.intent === "leave")); }
  if (typeof CHAIN_NEXT === "object"){
    CHAIN_NEXT.chain_liar2 = function(ok, idx, e){
      var line;
      if (refused(e)) line = "上回那張地圖，你沒有收下。";
      else if (ok && /收好|收進/.test(String((e && e.resultText) || ""))) line = "上回那張畫錯的地圖，你還收在懷裡。";
      else if (idx === 0) line = ok ? "上回你一眼就看出那張地圖畫錯了。" : "上回那張錯的地圖讓你摔下了坡。";
      else if (idx === 1) line = ok ? "上回那張地圖，你只照著走了一小段就折了回來。" : "上回那張地圖把你帶進了碎石坡。";
      else if (idx === 2) line = ok ? "上回對方在你面前說了實話。" : "上回對方沒說實話就溜了。";
      else line = ok ? "上回那張地圖沒能騙過你。" : "上回那張地圖讓你吃了點苦頭。";
      queueChain("chain_liar3", line, "chain_liar2", 3, e && e.npcId);
    };
    var fac = CHAIN_NEXT.faction;
    CHAIN_NEXT.faction = function(ok, idx, e){
      if (refused(e)) return queueChain("chain_faction2", "上回被你晾在一邊的", "faction", 3, null);
      return fac.apply(this, arguments);
    };
    CHAIN_NEXT.chain_faction2 = function(ok, idx, e){
      queueChain("chain_faction3", (ok && !refused(e)) ? "兩邊營地的人一起陪你找到了這裡。" : "你一個人循著線索找到了這裡。", "chain_faction2", 3, null);
    };
  }
  /* 事件描述：照上一次實際怎麼收場改寫 */
  if (typeof Facts === "object"){
    var fd = Facts.desc;
    Facts.desc = function(sk, base){
      var d = fd.apply(this, arguments);
      try {
        if (sk && sk.id === "chain_liar2"){
          var e = Facts.lastCheck("liar");
          if (e && refused(e)) d = d.replace("「上回的事，算我的。」", "「上回你沒停下來聽我說完。」");
          else if (e && route(e) === "trust" && (e.outcome === "success" || e.outcome === "crit")) d = d.replace("「上回的事，算我的。」", "「上回你肯信我，這回我也不藏著。」");
        }
      } catch (err){}
      return d;
    };
  }
  /* 提示不替玩家下結論（「說謊的人」是玩家要自己看出來的事） */
  try {
    if (EVENT_HINTS.chain_liar2) EVENT_HINTS.chain_liar2 = EVENT_HINTS.chain_liar2.replace("說謊的人回來了", "那個熟面孔又出現了");
    if (EVENT_HINTS.chain_liar3) EVENT_HINTS.chain_liar3 = EVENT_HINTS.chain_liar3.replace("說謊的人被討債的人堵住了", "那個熟面孔被討債的人堵住了");
    var l2 = skelById("chain_liar2"), l3 = skelById("chain_liar3");
    if (l2 && l2.hint) l2.hint = l2.hint.replace("說謊的人回來了", "那個熟面孔又出現了");
    if (l3 && l3.hint) l3.hint = l3.hint.replace("說謊的人被討債的人堵住了", "那個熟面孔被討債的人堵住了");
  } catch (e){}

  /* 回響：幫忙沒幫成，就不算「你幫過人」 */
  var ar = afterResolution;
  afterResolution = function(special, outcome){
    try {
      var e = S && S.log ? S.log[S.log.length - 1] : null;
      if (e && e.type === "check" && !e._echoMarked && S.echoes){
        e._echoMarked = true;
        var ok = outcome === "success" || outcome === "crit";
        (e.echoesAdded || []).forEach(function(a){
          S.echoes.forEach(function(x){ if (x.type === a.type && x.text === a.text && x.ok === undefined) x.ok = ok; });
        });
      }
    } catch (err){}
    return ar.apply(this, arguments);
  };
  function withRealEchoes(fn){
    return function(){
      if (!S || !S.echoes) return fn.apply(this, arguments);
      var all = S.echoes;
      S.echoes = all.filter(function(x){ return !(x.type === "help" && x.ok === false); });
      try { return fn.apply(this, arguments); } finally { S.echoes = all; }
    };
  }
  if (typeof echoReference === "function") echoReference = withRealEchoes(echoReference);
  if (typeof npcMemoryLine === "function") npcMemoryLine = withRealEchoes(npcMemoryLine);
  if (typeof Teller === "object" && typeof Teller.memoryFor === "function") Teller.memoryFor = withRealEchoes(Teller.memoryFor);
})();

/* 事實守門：還沒見過的人不出現在敘述裡；沒有碎片時不寫「背包裡的碎片」；同一句不連著出現兩次 */
var FactGuard = (function(){
  function presentIds(ev){
    var ids = {};
    try {
      if (ev && ev.npcId) ids[ev.npcId] = true;
      if (S && S.current && S.current.npcId) ids[S.current.npcId] = true;
      if (S && S.current && S.current.npc) ids[S.current.npc] = true;
    } catch (e){}
    return ids;
  }
  function names(t, ev){
    if (!S || !S.metNpc || S.mode === "tavern") return t;
    var here = presentIds(ev);
    Object.keys(NPCS).forEach(function(id){
      var n = NPCS[id].name;
      if (S.metNpc[id] || here[id] || t.indexOf(n) < 0) return;
      t = t.split(n + "看了你一眼").join("有人看了你一眼").split(n).join(NPCS[id].title);
    });
    return t;
  }
  function shards(t){
    if (!S || S.shards > 0) return t;
    return t.replace(/(背包裡|懷裡|你身上|口袋裡)的碎片/g, "掌心那枚記號");
  }
  function sentences(t){ return String(t || "").match(/[^。！？!?]+[。！？!?」]*/g) || []; }
  function dedupe(t, k){
    var seen = {}, prev = "";
    try {
      var L = S.story, c = 0;
      for (var i = L.length - 1; i >= 0 && c < 2; i--){ if (L[i].k === "n" || L[i].k === "res" || L[i].k === "npc"){ prev += L[i].t; c++; } }
    } catch (e){}
    var out = sentences(t).filter(function(s){
      var key = s.replace(/[\s。！？!?」「]/g, "");
      if (key.length < 8) return true;
      if (seen[key] || (k === "n" && prev.indexOf(key) >= 0)) return false;
      seen[key] = true; return true;
    }).join("");
    return out || t;
  }
  function clean(t, ev){ return shards(names(String(t == null ? "" : t), ev)); }
  return { clean:clean, dedupe:dedupe, names:names };
})();
(function(){
  var ft = fillText;
  fillText = function(tpl, ev){
    var out = ft.apply(this, arguments);
    try { out = FactGuard.clean(out, ev); out = Creature.fix(out, tpl, ev); } catch (e){}
    return out;
  };
  var fs = fillSuggestion;
  fillSuggestion = function(text){
    var out = fs.apply(this, arguments);
    try { out = Creature.fix(out, text, S && S.current); } catch (e){}
    return out;
  };
  var ps = pushStory;
  pushStory = function(k, t, extra){
    try {
      if (S && S.mode !== "tavern" && (k === "n" || k === "npc")) t = FactGuard.dedupe(FactGuard.clean(t), k);
    } catch (e){}
    return ps.call(this, k, t, extra);
  };
})();

/* ---------- 成因己：霧中之敵的身分 ---------- */
var Creature = (function(){
  var KIND = { "溺亡騎士":"human", "機關傀儡":"machine", "落石魔像":"stone" };
  var SWAP = {
    human:[["一頭", "一名"], ["的利爪", "的鏽劍"], ["利爪", "鏽劍"], ["一爪", "一劍柄"], ["巢穴", "藏身處"], ["夾著尾巴", "拖著鐵甲"],
           ["哀鳴著", "悶哼著"], ["哀鳴", "悶哼"], ["撲擊", "突刺"], ["撲了上來", "衝了上來"], ["低吼著", "喘著粗氣"], ["低吼", "粗重的喘息"], ["爪子刮過地面", "鐵靴刮過地面"],
           ["叼走乾糧", "收下乾糧"], ["嗅了嗅", "端詳了一陣"], ["打了個噴嚏", "皺起了眉"], ["竄到", "衝到"], ["竄了過去", "追了過去"], ["牠", "他"]],
    machine:[["一頭", "一具"], ["的利爪", "的鐵臂"], ["利爪", "鐵臂"], ["一爪", "一臂"], ["巢穴", "底座"], ["夾著尾巴", "搖搖晃晃地"],
           ["哀鳴著", "嘎吱作響地"], ["哀鳴", "嘎吱作響"], ["撲了上來", "衝了上來"], ["低吼著", "齒輪嘎吱作響"], ["低吼", "齒輪的嘎吱聲"], ["爪子刮過地面", "鐵足刮過地面"],
           ["叼走乾糧", "捲走乾糧"], ["嗅了嗅", "停頓了一下"], ["打了個噴嚏", "卡頓了一下"], ["竄到", "衝到"], ["竄了過去", "追了過去"], ["牠", "它"]],
    stone:[["一頭", "一具"], ["的利爪", "的石拳"], ["利爪", "石拳"], ["一爪", "一拳"], ["巢穴", "石堆"], ["夾著尾巴", "轟隆隆地"],
           ["哀鳴著", "崩落著碎石"], ["哀鳴", "碎石崩落"], ["撲了上來", "壓了上來"], ["低吼著", "石塊摩擦作響"], ["低吼", "石塊摩擦的悶響"], ["爪子刮過地面", "石足刮過地面"],
           ["叼走乾糧", "壓碎乾糧"], ["嗅了嗅", "停頓了一下"], ["打了個噴嚏", "震落一片碎石"], ["竄到", "滾到"], ["竄了過去", "滾了過去"], ["牠", "它"]]
  };
  function fix(out, tpl, ev){
    var R = (ev && ev.region) || (S && S.current && S.current.region);
    if (!R || !KIND[R.creature]) return out;
    var about = /\{creature\}/.test(String(tpl || "")) ||
      (S && S.current && S.current.skel && /\{creature\}/.test(S.current.skel.desc || "") && String(out).indexOf(R.creature) >= 0) ||
      (S && S.current && S.current.skel && S.current.skel.id === "ambush");
    if (!about) return out;
    var s = String(out);
    SWAP[KIND[R.creature]].forEach(function(p){ s = s.split(p[0]).join(p[1]); });
    return s;
  }
  return { fix:fix };
})();

/* ---------- 行動句：同伴、離開、玩笑、提問、對著人說話 ---------- */
(function(){
  if (typeof Narration !== "object" || typeof Narration.beat !== "function") return;
  var ob = Narration.beat;
  var LEAVE = /^(.*?)[，,、\s]*(離開|走了|我走了|走吧|轉身離開|轉身就走|繞過去|繞開|繞路|先走了)$/;
  var JOKE = /(開玩笑|說笑|玩笑|逗你|逗他|逗她)/;
  function q(s){ return "「" + s + (/[？?！!。]$/.test(s) ? "" : "。") + "」"; }
  function beat(cfg, resText){
    try {
      var raw = String(cfg.input || "").replace(/^自由行動：/, "").trim().replace(/^[…\.。，、\s]+/, "").replace(/[。．.!！…\s]+$/, "");
      if (!raw || raw.length > 60 || String(resText || "").indexOf(raw) >= 0) return ob.apply(this, arguments);
      var isCard = false;
      try { isCard = typeof isSuggestionText === "function" && isSuggestionText(raw); } catch (e){}
      if (isCard) return ob.apply(this, arguments);
      var p = (S && S.party) || [];
      for (var i = 0; i < p.length; i++){
        var nm = COMPANIONS[p[i].id] && COMPANIONS[p[i].id].name;
        if (nm && raw.indexOf(nm) >= 0 && /(請|讓|幫|拜託|麻煩|叫)/.test(raw)){
          var rest = raw.slice(raw.indexOf(nm) + nm.length).replace(/^[，,、\s]*/, "").replace(/[你妳您]/g, "").replace(/我/g, "你");
          return "你請" + nm + (rest ? rest : "幫忙") + "。";
        }
      }
      var lm = LEAVE.exec(raw);
      if (lm && /^(disengage|cold-farewell)/.test(cfg.verdictRoute || (cfg.verdict && cfg.verdict.route) || "") || lm && cfg.intent === "flee"){
        var said = lm[1].replace(/[，,、\s]+$/, "");
        return said ? "你丟下一句" + q(said) + "轉身離開。" : "你轉身離開。";
      }
      if (lm && !lm[1]) return "你轉身離開。";
      if (JOKE.test(raw) && !IntentParser._negated(raw, raw.search(JOKE))) return "你笑著說：" + q(raw);
      if (/[？?]$/.test(raw)) return "你問：" + q(raw);
      if (/^我/.test(raw) && /[你妳您]/.test(raw) && !/^我們/.test(raw)) return "你說：" + q(raw);
      /* 說出推理或引用（所以、可見、『…』），是說出口的話，不是動作 */
      if (cfg.intent === "think" || !/^(attack|threaten|promise|move|sneak|search|help|heal|flee|trade|pray|lie|rest)$/.test(cfg.intent || "") && /[『「]/.test(raw) || !/^(attack|threaten|promise|move|sneak|search|help|heal|flee|trade|pray|lie|rest)$/.test(cfg.intent || "") && /(所以|因此|可見|原來|其實|代表|表示|一定是|才是|不是.{1,8}而是)/.test(raw)) return "你說：" + q(raw);
    } catch (e){}
    return ob.apply(this, arguments);
  }
  Narration.beat = beat;
  var apply = Narration.apply;
  Narration.ensure = function(resText, cfg, outcome){
    try {
      if (!S || !cfg || S.mode === "tavern" && !cfg.input) return resText;
      var p = { beat:beat(cfg, resText), cfg:cfg, outcome:outcome };
      if (typeof Teller === "object" && Teller.on){ S._narrPend = p; return resText; }
      S._narrPend = null;
      return apply(resText, p);
    } catch (e){ return resText; }
  };
})();

/* ---------- 成因戊：輸入、按鈕、抽屜的狀態 ---------- */
(function(){
  /* 說書人還在鋪陳開場時，輸入框與行動鈕一起鎖住 */
  if (typeof updateInputState === "function"){
    var uis = updateInputState;
    updateInputState = function(){
      uis.apply(this, arguments);
      try {
        var input = $("free-input"), btn = $("free-send");
        if (!input || !btn || !S) return;
        var pend = typeof pendingOpening === "function" && pendingOpening();
        if (pend){
          input.disabled = true; btn.disabled = true;
          input.placeholder = "說書人正在鋪陳這一幕……";
          input.setAttribute("data-wait", "1");
        } else if (input.getAttribute("data-wait")){
          input.removeAttribute("data-wait");
          if (!S.busy && !S.awaiting && S.phase === "event") input.placeholder = "你想怎麼做？直接寫下來…";
        }
      } catch (e){}
    };
  }
  /* 開場寫完時重新整理輸入狀態（說書人回來不一定會重畫整頁） */
  try {
    if (typeof Teller === "object" && typeof Teller.isPending === "function"){
      var timer = setInterval(function(){
        try {
          var input = $("free-input");
          if (input && input.getAttribute("data-wait") && !(typeof pendingOpening === "function" && pendingOpening())) updateInputState();
        } catch (e){}
      }, 400);
    }
  } catch (e){}

  /* 放棄本輪：在文件層先接住點擊（原本的按鈕處理不再跟著跑，不會兩套互相蓋掉）；
     第二下的判斷靠時間，不靠按鈕上的字；字的長度不變，按鈕不會因重排跑走 */
  try {
    var armedAt = 0, reset = null;
    var label = function(b, armed){
      b.textContent = armed ? "確定放棄？" : "放棄本輪";
      if (armed) b.setAttribute("data-confirm", "1"); else b.removeAttribute("data-confirm");
    };
    document.addEventListener("click", function(ev){
      var b = ev.target && ev.target.closest ? ev.target.closest("#btn-abandon") : null;
      if (!b) return;
      ev.preventDefault(); ev.stopPropagation(); if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      var now = Date.now();
      if (!armedAt || now - armedAt > 6000){
        armedAt = now; label(b, true);
        clearTimeout(reset);
        reset = setTimeout(function(){ armedAt = 0; label(b, false); }, 6000);
        return;
      }
      if (now - armedAt < 250) return; /* 同一下點擊觸發兩次 */
      armedAt = 0; clearTimeout(reset); label(b, false);
      try { localStorage.removeItem(SAVE_KEY); } catch (e){}
      try { goHome(); }
      catch (e){
        try { closeDrawer(); } catch (e2){}
        try { showHallHome(); } catch (e3){}
        try { showView("start"); } catch (e4){}
      }
    }, true);
  } catch (e){}

  /* 抽屜：寬度跟著版面（不算捲軸）；打開時背景不捲動 */
  if (typeof openDrawer === "function"){
    var od = openDrawer, cd = closeDrawer;
    openDrawer = function(){ var r = od.apply(this, arguments); try { document.documentElement.classList.add("drawer-lock"); } catch (e){} return r; };
    closeDrawer = function(){ var r = cd.apply(this, arguments); try { document.documentElement.classList.remove("drawer-lock"); } catch (e){} return r; };
  }
  var css = document.createElement("style");
  css.id = "style-43";
  css.textContent = [
    "html body #drawer{ width:min(430px,100%); max-width:100%; box-sizing:border-box; overscroll-behavior:contain; }",
    "@media (max-width:520px){ html body #drawer{ left:0; right:0; width:auto; max-width:none; } }",
    "html.drawer-lock, html.drawer-lock body{ overflow:hidden; }",
    "html body #drawer .head-acts{ flex-wrap:nowrap; }",
    "html body #btn-abandon{ min-width:6.2em; text-align:center; }",
    "html body .bubble{ scrollbar-width:none; }",
    "html body .bubble::-webkit-scrollbar{ display:none; }",
    "html body .statusbar > span.partytag{ flex:0 0 auto; min-width:auto; overflow:visible; }",
    "#free-input:disabled{ opacity:.55; }",
    "#free-send:disabled{ opacity:.5; }"
  ].join("\n");
  document.head.appendChild(css);
})();
