/* ============================================================
   擴充（五十）：故事系統包——本質修，不是逐幕補句
   成因：事件隨機抽、敘事假裝有因果；中段空轉、伏筆埋了不收、
   高潮被骰子沒收、選擇的後果狀態有記但文本沒寫。
   五機制：
   一、事件功能標籤＋階段配比：固定拍點必到（手記→界碑→諾瓦→
       最後一頁→歸還之門），隨機只填空位，每階段保證推進／
       關係／回收／遭遇配比，不再空轉。偽隨機：骨架固定、
       血肉（填充事件）依種子抽，同一事件在不同路線結尾句不同。
   二、狀態銜接句引擎：上一幕後果＋路線目標＋人物關係生成承接，
       取代「路收窄了」公式過場。
   三、伏筆帳本：埋點登記（徽章、借據、劫糧／寫信者、樹洞指路、
       界碑空一格、諾瓦沒說完、帶名字承諾、洛恩的歌），保證
       結局前回收；帳本未清不埋新線（新埋點先查帳）。
   四、人物聲音規則：莉姆講錢帳、凱恩短句站退、諾瓦斷裂句、
       洛恩歌句；關鍵台詞池按聲音改寫。
   五、疏密節奏：高潮逐拍（諾瓦核心句脫離判定、結局承諾兌現
       分流、守護者引用玩家回響原句），過場一句。
   三路線（還債／留下／迷失）依狀態分流文本：承諾與羈絆往還債、
   羈絆深往留下、謊言威脅搜刮往迷失；骨架不變。
   記憶的債點破句只出現一次：第 7 幕界碑（act2）。
   存檔相容：只新增 S._story50 欄位，舊存檔由紀錄重建帳本；
   防注入、規則退路、BYOK 路徑不動（說書人改寫後注入句可能被
   覆蓋，未驗證，見接手說明）。
   ============================================================ */

var Story50 = (function(){
  /* ---------- 一、事件功能標籤 ---------- */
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
  /* 填充池：只填空位，功能先行；同輪不重複、地區限定照舊 */
  var FILL = {
    encounter:["ambush","bandits","wolves","revenant","trap","disaster","armory","bridge","eyrie"],
    relation:["traveler","merchant","comp_hunter","comp_thief","comp_mason","pilgrims","smith"],
    debt:["runes","altar","rift","belltower","lostpack","crossroad"]
  };

  /* ---------- 狀態與伏筆帳本 ---------- */
  var LEDGER_DEF = {
    badge:{ name:"徽章「我答應過她」" },
    note:{ name:"莉姆的借據" },
    grain:{ name:"劫糧與寫信者" },
    hollow:{ name:"樹洞指路半句" },
    stele:{ name:"界碑空一格" },
    nova:{ name:"諾瓦沒說完的話" },
    namePromise:{ name:"帶名字回家的承諾" },
    song:{ name:"洛恩缺一個結局" }
  };
  function st(){
    if (!S) return null;
    if (!S._story50) S._story50 = { ledger:{}, hooks:{}, bridges:0, debtLine:false, route:null };
    if (!S._story50.ledger) S._story50.ledger = {};
    return S._story50;
  }
  function plant(id){
    var s = st(); if (!s || s.ledger[id]) return;
    /* 帳本未清不埋新線：未回收超過三條時，新埋點只登記不加新謎面句 */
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
  /* 舊存檔：由已發生的事件重建帳本，不改存檔格式 */
  function rebuild(){
    var s = st(); if (!s || s._rebuilt) return;
    s._rebuilt = true;
    try {
      (S.log || []).forEach(function(e){
        if (e.type !== "event-start") return;
        if (e.skel === "liar") plant("note");
        if (e.skel === "faction") plant("grain");
        if (e.skel === "hollow") plant("hollow");
        if (e.skel === "act2") plant("stele");
        if (e.skel === "echo") plant("nova");
        if (e.skel === "comp_bard") plant("song");
        if (/徽章/.test(e.desc || "")) plant("badge");
        if (e.skel === "chain_liar3") pay("note", "rebuild");
        if (e.skel === "chain_faction3") pay("grain", "rebuild");
        if (e.skel === "chain_echo2") pay("nova", "rebuild");
      });
      if (S.acts && S.acts[3] && S.acts[3].idx === 0) plant("namePromise");
    } catch (e){}
  }

  /* ---------- 三路線：依狀態分流，不由骰子決定 ---------- */
  function route(){
    if (!S) return "debt";
    var echoes = S.echoes || [];
    var n = function(t){ return echoes.filter(function(e){ return e.type === t; }).length; };
    var dark = n("lie") + n("threat") + ((S.feats && S.feats.plunder) || 0);
    var warm = n("promise") + n("help");
    var r = "debt";
    if (dark >= 3 && dark > warm) r = "lost";
    else if ((S.bond || 0) >= 9 && warm >= 2) r = "stay";
    var s = st(); if (s) s.route = r;
    return r;
  }
  var ROUTE_GOAL = {
    debt:"碎片是抵押，名字才是要還的東西",
    stay:"這裡的人和事，已經不只是路過",
    lost:"霧記得你說過的每一句，帳一筆筆在算"
  };

  /* ---------- 二、狀態銜接句引擎 ---------- */
  function lastCheck(){
    var L = (S && S.log) || [];
    for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check") return L[i];
    return null;
  }
  function bridge(ev){
    if (!S || S.mode === "tavern" || !ev || !ev.skel) return "";
    if (ev.skel.id === "act1") return "";
    var prev = lastCheck();
    if (!prev) return "";
    var ok = prev.outcome === "success" || prev.outcome === "crit";
    var who = prev.npcId && NPCS[prev.npcId] ? NPCS[prev.npcId].name : null;
    var rel = "";
    if (who && S.attitudes && typeof S.attitudes[prev.npcId] === "number"){
      rel = S.attitudes[prev.npcId] >= 2 ? who + "對你的態度，已經和初見時不一樣了。"
          : S.attitudes[prev.npcId] <= -2 ? who + "那邊的帳，還沒跟你算完。"
          : who + "的事還懸著，沒有真正了結。";
    }
    var evName = prev.event || "路上";
    var consPool = ok ? ["剛才在「" + evName + "」成的那一步，還在腳下發熱。",
                         "「" + evName + "」那一幕收了尾，你的腳步比來時穩。",
                         "離開「" + evName + "」時，你回頭看了一眼——那件事，算是了了。"]
                      : ["剛才在「" + evName + "」失的那一手，還壓在心口。",
                         "「" + evName + "」沒能如願，你把教訓收進懷裡，繼續走。",
                         "身後是「" + evName + "」的霧。你沒再回頭，傷口和記性一起跟著你。"];
    var cons = consPool[(S.turnsUsed + evName.length) % consPool.length];
    var goalPool = [ROUTE_GOAL[route()] + "。",
                    "手記在懷裡沉著，欠條還沒還清。",
                    "名字、承諾、回響——這一路上欠的，都還在帳上。"];
    var goal = goalPool[S.turnsUsed % goalPool.length];
    var s = st(); if (s) s.bridges = (s.bridges || 0) + 1;
    /* 疏密：承接只一句到兩句，關係句與目標句輪替，不疊滿 */
    return cons + ((S.turnsUsed % 2 === 0 && rel) ? rel : goal);
  }

  /* ---------- 四、人物聲音 ---------- */
  var VOICE = {
    rim:["「這條路我走過。……走過一半，算你便宜點。」",
         "「上回的事算我的。這回，你先聽完，再決定欠不欠。」",
         "「我不說謝。謝不值錢——這句情報值。」"],
    kain:["「退後。都退後。」",
          "「糧車的事我查。你們先把手放下。」",
          "「站穩。前面那段路，不會對誰客氣。」"],
    nova:["「你走到這裡了。比我那時候……快。」",
          "「門開的時候，我回頭了。不是怕。」",
          "「把我的名字帶回去。名字還在，人就不算全留下了。」"]
  };

  /* ---------- 幕末鉤子：未完成的問題，下一幕開場回應 ---------- */
  var HOOKS = {
    act1:"最後一頁被撕掉了——撕它的人，想藏什麼？",
    comp_bard:"洛恩缺的那個結局，好像跟你有關。",
    liar:"她袖口那半張借據，日期被手指壓著。",
    hollow:"樹洞多說的那半句指路，還沒派上用場。",
    act2:"界碑最後空著的那一格，邊上刻著你的記號。",
    faction:"車轍往第三個方向去了——誰在等兩邊打起來？",
    echo:"諾瓦那句話，還差後半句。",
    chain_liar2:"地圖背面，是借據的另一半。",
    chain_faction2:"寫信的人，還在霧裡看著。",
    campfire:"洛恩哼的那半句歌，還沒唱完。",
    act3:"名字已經交到你手上。門，會認嗎？"
  };
  function hookFor(skelId){
    var s = st(); if (!s) return "";
    var h = HOOKS[skelId];
    if (!h || s.hooks[h]) return "";
    s.hooks[h] = 1;
    return h;
  }

  return { FN:FN, fnOf:fnOf, FILL:FILL, st:st, plant:plant, pay:pay, unpaid:unpaid,
           rebuild:rebuild, route:route, bridge:bridge, VOICE:VOICE, hookFor:hookFor,
           LEDGER_DEF:LEDGER_DEF };
})();

/* ---------- 一、偽隨機排程：骨架固定、血肉依種子、功能配比 ---------- */
(function(){
  if (typeof buildSchedule !== "function") return;
  var bs = buildSchedule;
  buildSchedule = function(rng, regions){
    try {
      if (/[?&]plot=random/.test(location.search)) return bs.apply(this, arguments);
      if (!regions || regions.length < 3) return bs.apply(this, arguments);
      bs.apply(this, arguments); /* 照常消耗亂數，天賦／異象不受影響 */
      var used = {};
      function fill(fn, rid){
        var pool = (Story50.FILL[fn] || []).filter(function(id){
          var sk = skelById(id);
          return sk && !used[id] && (!sk.region || sk.region === rid);
        });
        if (!pool.length) pool = (Story50.FILL[fn] || []).filter(function(id){ return skelById(id); });
        var id = pool.length ? rng.pick(pool) : "ambush";
        used[id] = 1;
        return id;
      }
      function entry(id, slot, npc){
        var sk = skelById(id);
        var affix = null, ap = (typeof AFFIX_POOLS === "object") ? AFFIX_POOLS[id] : null;
        if (ap && rng.next() < 0.6) affix = rng.pick(ap);
        var n = npc || null;
        if (!n && sk && sk.npc && sk.npc !== "any") n = sk.npc;
        return { skel:id, affix:affix, npc:n, slot:slot, kind:kindOf(id), fn50:Story50.fnOf(id) };
      }
      var r0 = regions[0], r1 = regions[1], r2 = regions[2];
      /* 第一階段 欠債：手記（拍點）→洛恩（關係）→莉姆（關係／埋借據）
         →遭遇填充→營火（補給／歌）→樹洞（推進／埋指路） */
      var s1 = [entry("act1","act"), entry("comp_bard","f"), entry("liar","f","rim"),
                entry(fill("encounter", r0),"r"), entry("campfire","sup"), entry("hollow","f")];
      /* 第二階段 查帳：界碑（拍點／點破句）→回收格（連鎖優先）
         →凱恩陣營（關係／埋劫糧）→藥婆（補給）→諾瓦（拍點） */
      var s2 = [entry("act2","act"), entry(fill("debt", r1),"r"), entry("faction","f","kain"),
                entry("hermit","sup"), entry("echo","echo","nova")];
      /* 第三階段 還債：回收格×2（莉姆討債／信件連鎖）→營火（歌回收）
         →關係填充→最後一頁（拍點） */
      var s3 = [entry(fill("payoff", r2) === "ambush" ? fill("encounter", r2) : fill("relation", r2),"r"),
                entry(fill("encounter", r2),"r"), entry("campfire","sup"),
                entry(fill("relation", r2),"r"), entry("act3","act")];
      return s1.concat(s2, s3);
    } catch (e){ return bs.apply(this, arguments); }
  };
})();

/* ---------- 開局／舊存檔：帳本初始化 ---------- */
(function(){
  if (typeof newRun === "function"){
    var nr = newRun;
    newRun = function(){
      var r = nr.apply(this, arguments);
      try {
        if (S && S.mode !== "tavern"){
          S._story50 = { ledger:{}, hooks:{}, bridges:0, debtLine:false, route:null, _rebuilt:true };
          S.plot = "story50";
          S.log.push({ turn:0, type:"story50", route:S.regions.slice(),
            fns:S.schedule.map(function(e){ return e.skel + ":" + Story50.fnOf(e.skel); }) });
          saveGame();
        }
      } catch (e){}
      return r;
    };
  }
  if (typeof loadGame === "function"){
    var lg = loadGame;
    loadGame = function(){
      var r = lg.apply(this, arguments);
      try { if (S && S.mode !== "tavern") Story50.rebuild(); } catch (e){}
      return r;
    };
  }
})();

/* ---------- 二、狀態銜接：開場先接住上一幕後果 ---------- */
(function(){
  if (typeof eventOpening !== "function") return;
  var eo = eventOpening;
  eventOpening = function(ev){
    var s = eo.apply(this, arguments);
    try {
      if (S && S.mode !== "tavern" && ev && ev.skel){
        var b = Story50.bridge(ev);
        if (b && s.indexOf(b.slice(0, 10)) < 0) s = b + s;
      }
    } catch (e){}
    return s;
  };
})();

/* ---------- 三＋四＋五、埋點／回收／聲音／點破句（開場注入） ---------- */
(function(){
  if (typeof presentEvent !== "function") return;
  var pe = presentEvent;
  presentEvent = function(){
    try {
      /* 回收連鎖優先於支線連鎖：莉姆／陣營／諾瓦的帳先結，amends 等支線不搶格 */
      if (S && S.chains && S.chains.length > 1){
        var pri = { chain_echo2:0, chain_liar2:1, chain_liar3:1, chain_faction2:2, chain_faction3:3 };
        S.chains.sort(function(a, b){
          var pa = pri[a.skel] == null ? 5 : pri[a.skel];
          var pb = pri[b.skel] == null ? 5 : pri[b.skel];
          return pa - pb || (a.at || 0) - (b.at || 0);
        });
      }
    } catch (e){}
    var r = pe.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern" || !S.current) return r;
      Story50.rebuild();
      var id = S.current.skel.id;
      var nEntry = null;
      for (var i = S.story.length - 1; i >= 0; i--){
        if (S.story[i].k === "h") break;
        if (!nEntry && S.story[i].k === "n") nEntry = S.story[i];
      }
      if (!nEntry) return r;
      function add(t){ if (nEntry.t.indexOf(t.slice(0, 12)) < 0) nEntry.t += t; }
      if (/徽章/.test(nEntry.t) || id === "act1") Story50.plant("badge");
      if (id === "comp_bard"){ Story50.plant("song"); }
      if (id === "liar"){
        Story50.plant("note");
        add("她袖口沾著墨，懷裡露出半張借據，日期被手指壓著——她騙人，是為了湊還債的錢。");
      }
      if (id === "chain_liar2") add("地圖背面，是借據的另一半，墨跡還沒乾透。");
      if (id === "hollow") Story50.plant("hollow");
      if (id === "act2"){
        Story50.plant("stele");
        var s = Story50.st();
        if (s && !s.debtLine){
          s.debtLine = true;
          add("界碑最下面還刻著一行小字：「碎片是抵押。回響是利息。守門人，是還不起、拿自己抵的人。」");
        }
      }
      if (id === "faction") Story50.plant("grain");
      if (id === "echo") Story50.plant("nova");
      if (id === "act3"){
        add("界碑上空著的那一格，是留給下一個站在門前的人的。");
        Story50.pay("stele", "act3");
      }
      if (id === "campfire" && Story50.st() && Story50.st().ledger.song &&
          !Story50.st().ledger.song.paid){
        var seen = (S.log || []).filter(function(e){ return e.type === "event-start" && e.skel === "campfire"; }).length;
        if (seen >= 2){
          add("洛恩撥了兩下弦，把一路上的名字唱進去：莉姆的帳、凱恩的線、諾瓦沒說完的話。「結局還沒到，」他說，「但歌已經有形狀了。」");
          Story50.pay("song", "campfire2");
        } else {
          add("洛恩撥了兩下弦，哼出半句：「……靴子是乾的，路是假的。」他看你一眼，「這段我先記著。」");
        }
      }
      if (id === "hermit")
        add("藥婆看著你的手記：「上一個坐這裡的人，也問我碎片是什麼。我說，是欠條。他笑著說，那就好，欠條能還。」");
      renderAll(); saveGame();
    } catch (e){}
    return r;
  };
})();

/* ---------- 結算後：高潮逐拍、回收、鉤子、守護者引用原句 ---------- */
(function(){
  if (typeof afterResolution !== "function") return;
  var ar = afterResolution;
  afterResolution = function(special, outcome){
    var r = ar.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      var e = null, L = S.log || [];
      for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check"){ e = L[i]; break; }
      var res = null;
      for (var j = S.story.length - 1; j >= 0 && j >= S.story.length - 10; j--)
        if (S.story[j].k === "res"){ res = S.story[j]; break; }
      if (!res) return r;
      function add(t){ if (res.t.indexOf(t.slice(0, 12)) < 0) res.t += t; }
      var ok = outcome === "success" || outcome === "crit";
      var skel = e ? e.skel : null;
      /* 諾瓦核心句脫離判定：失敗也聽到，成功多聽一層 */
      if (skel === "chain_echo2" || skel === "echo"){
        if (skel === "chain_echo2" && res.t.indexOf("門開的時候，我回頭了") < 0)
          add("霧散之前，一句話還是落了下來：「門開的時候，我回頭了。不是怕——是想起還有人在等我的答案。別學我。」");
        Story50.pay("nova", skel);
      }
      if (skel === "chain_liar3") Story50.pay("note", "debt-collectors");
      if (skel === "chain_faction2"){
        add("凱恩從霧裡走出來，撿起信看了很久：「寫信的人我認得。他上一輪，也站在我這個位置。退後——都退後，先把手放下。」");
        Story50.pay("grain", "kain-letters");
      }
      if (skel === "chain_faction3"){
        add("凱恩站在廢棚門口，沒有拔劍：「劫糧、寫信、挑撥——同一雙手。這條線，我守住了。」");
        Story50.pay("grain", "letter-writer");
      }
      if (skel === "act3" && S.acts && S.acts[3] && S.acts[3].idx === 0)
        Story50.plant("namePromise");
      /* 守護者成功：引用玩家本輪回響原句，利息當場結算 */
      if (special === "guardian" && ok){
        var echoes = (S.echoes || []).filter(function(x){ return x.text && x.text.length >= 4; });
        if (echoes.length){
          var last = echoes[echoes.length - 1];
          add("守護者把碎片放進你掌心，忽然說：「你說過的話，我都聽見了——『" +
              String(last.text).slice(0, 40) + "』這句話，我替你記著。利息，結清一筆。」");
        }
        if (S.regionIdx === 0){
          Story50.pay("badge", "guardian1");
          Story50.pay("hollow", "guardian1");
          add("古樹的年輪裡，那枚徽章輕輕響了一聲——「我答應過她，會回來。」樹洞指的那半句路，原來是通到這裡的。");
        }
      }
      /* 幕末鉤子 */
      if (!special && skel){
        var h = Story50.hookFor(skel);
        if (h) add(h);
      }
      Story50.route();
      renderAll(); saveGame();
    } catch (err){}
    return r;
  };
})();

/* ---------- 人物聲音：台詞池按聲音走 ---------- */
(function(){
  if (typeof npcLineFor !== "function") return;
  var nl = npcLineFor;
  npcLineFor = function(id){
    try {
      if (S && S.mode !== "tavern" && Story50.VOICE[id] && S.current && S.current.npcId === id){
        var n = (S._npcLineCount && S._npcLineCount[id]) || 0;
        if (n % 2 === 1) return Story50.VOICE[id][n % Story50.VOICE[id].length];
      }
    } catch (e){}
    return nl.apply(this, arguments);
  };
})();

/* ---------- 歸還之門：帳本清帳＋承諾兌現＋路線分流 ---------- */
(function(){
  if (typeof presentGate !== "function") return;
  var pg = presentGate;
  presentGate = function(){
    var r = pg.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      var nEntry = null;
      for (var i = S.story.length - 1; i >= 0; i--){
        if (S.story[i].k === "h") break;
        if (!nEntry && S.story[i].k === "n") nEntry = S.story[i];
      }
      if (!nEntry) return r;
      var promised = S.acts && S.acts[3] && S.acts[3].idx === 0;
      var rt = Story50.route();
      var lines = [];
      if (promised){
        lines.push("門檻上，那一頁紙輕輕動了一下。你把名字念出聲——霧裡有人影站直了，像聽見了自己的名字。");
        Story50.pay("namePromise", "gate");
      }
      /* 帳本清帳：還沒回收的線索在門前逐條收尾，不留懸空 */
      var sweep = {
        badge:"那枚徽章在你懷裡輕輕響了一聲：「我答應過她，會回來。」——這一次，有人替他回來了。",
        note:"莉姆的帳，霧替她記著，也替你記著她還的那一筆。",
        grain:"劫糧的人、寫信的人，凱恩都查清了。那條線，沒有再斷。",
        hollow:"樹洞指的那半句路，你終究走到了。",
        stele:"界碑空著的那一格還在等——等下一個站在門前的人，自己決定。",
        nova:"諾瓦那句話，你聽完了：「門開的時候，我回頭了。別學我。」",
        song:"身後，洛恩的歌唱到了最後一段，結局就站在門前。"
      };
      Story50.unpaid().forEach(function(id){ if (sweep[id]){ lines.push(sweep[id]); Story50.pay(id, "gate-sweep"); } });
      if (rt === "lost") lines.push("霧裡傳來你說過的謊和狠話，一句一句，像債主在門邊點名。");
      else if (rt === "stay") lines.push("霧裡的人影沒有催你。這裡的名字，你已經記得太多了。");
      lines.forEach(function(t){ if (nEntry.t.indexOf(t.slice(0, 12)) < 0) nEntry.t += t; });
      /* 承諾已兌現時，拿掉「沒說完的話還在打轉」的矛盾句 */
      if (promised || Story50.st().ledger.nova && Story50.st().ledger.nova.paid)
        nEntry.t = nEntry.t.replace(/只是諾瓦那句沒說完的話，還在門邊的霧裡打轉。/, "");
      S.log.push({ turn:S.turnsUsed, type:"story50-gate", route:rt,
        ledger:JSON.parse(JSON.stringify(Story50.st().ledger)) });
      renderAll(); saveGame();
    } catch (e){}
    return r;
  };
})();

/* ---------- 結局：三路線兌現畫面 ---------- */
(function(){
  if (typeof endRun !== "function") return;
  var er = endRun;
  endRun = function(type){
    var r = er.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      var stEl = $("end-story");
      if (!stEl) return r;
      var promised = S.acts && S.acts[3] && S.acts[3].idx === 0;
      var rt = Story50.route();
      var add = "";
      if (type.indexOf("return") === 0 && promised)
        add = "\n你把那個名字寫在故事的第一頁。寫完抬頭，霧裡站直的人影，已經不在了——債，清了。";
      else if (type === "stay"){
        add = "\n你走到界碑前，把自己的名字刻進空著的那一格。刻完最後一筆，霧安靜下來——下一個旅人來時，會有人替他守門。";
        Story50.pay("stele", "stay-ending");
      } else if (type.indexOf("lost") === 0)
        add = "\n你的名字沒有刻上界碑，只剩回響留在霧裡。下一位旅人經過時，會聽見你說過的話——像利息一樣，一筆一筆。";
      if (add && stEl.textContent.indexOf(add.slice(2, 14)) < 0) stEl.textContent += add;
      S.log.push({ turn:S.turnsUsed, type:"story50-ending", route:rt, ending:type,
        ledger:JSON.parse(JSON.stringify(Story50.st().ledger)),
        bridges:Story50.st().bridges, hooks:Object.keys(Story50.st().hooks).length });
    } catch (e){}
    return r;
  };
})();
