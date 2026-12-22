/* 故事：伏筆帳本、承接引擎與真名／代價回收。 */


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
        if (e.type === "companion-join" && e.companion === "bard") plant("song");
        if (e.type !== "event-start") return;
        if (e.skel === "liar") plant("note");
        if (e.skel === "faction") plant("grain");
        if (e.skel === "hollow") plant("hollow");
        if (e.skel === "act2") plant("stele");
        if (e.skel === "echo") plant("nova");
        /* comp_bard 進場不種 song：拒絕洛恩後營火/結局不得出現洛恩；只認 companion-join */
        if (e.skel === "chain_liar3") pay("note", "rebuild");
        if (e.skel === "chain_faction3") pay("grain", "rebuild");
        if (e.skel === "chain_echo2") pay("nova", "rebuild");
      });
      if (S.acts && S.acts[3] && S.acts[3].idx === 0) plant("namePromise");
      /* 徽章只在低語森林撿得到：走過森林才有 */
      if ((S.regionClues || []).indexOf("forest") >= 0) plant("badge");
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
    debt:"帳還沒清，名字還壓在碑上",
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
         "「這回我沒騙你。你先聽完，再決定幫不幫。」",
         "「我不說謝。謝不值錢——這句情報值。」"],
    kain:["「退後。都退後。」",
          "「糧車的事我查。你們先把手放下。」",
          "「站穩。前面那段路，不會對誰客氣。」"],
    nova:["「比我那時候……快。」",
          "「霧又淡了一點。」",
          "「名字還在。」"]
  };

  /* ---------- 幕末鉤子：未完成的問題，下一幕開場回應 ---------- */
  var HOOKS = {
    act1:"",
    comp_bard:"洛恩把琴收進琴盒時，你瞥見盒蓋內側刻著一排小字，最後一個字只刻了一半。",
    liar:"轉身時，那半張借據從袖口滑出一角，又被塞了回去。",
    hollow:"",
    act2:"界碑最後空著的那一格，邊上刻著你的記號。",  /* 結果裡已經寫到空格時不再加（見下方） */
    faction:"你蹲下摸了摸那道車轍，泥還是軟的。",
    echo:"諾瓦的嘴唇又動了一下，聲音被霧吞掉了。",
    chain_liar2:"地圖背面那半張借據，還錢的日子寫著明天。",
    chain_faction2:"",
    campfire:"",
    act3:""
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


/* ---------- 開局／舊存檔：帳本初始化 ---------- */
(function(){
  if (typeof newRun === "function"){
    
    registerHookStage("newRun", "story/ledger:newRun#1", 45.000, function(next){
      return function(){
      var r = next.apply(this, arguments);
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
    });
  }
  if (typeof loadGame === "function"){
    
    registerHookStage("loadGame", "story/ledger:loadGame#2", 45.001, function(next){
      return function(){
      var r = next.apply(this, arguments);
      try { if (S && S.mode !== "tavern") Story50.rebuild(); } catch (e){}
      return r;
    };
    });
  }
})();


/* ---------- 二、狀態銜接：開場先接住上一幕後果 ---------- */
(function(){
  if (typeof eventOpening !== "function") return;
  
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
})();


/* ---------- 三＋四＋五、埋點／回收／聲音／點破句（開場注入） ---------- */
(function(){
  if (typeof presentEvent !== "function") return;
  
  registerHookStage("presentEvent", "story/ledger:presentEvent#4", 45.003, function(next){
    return function(){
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
    var r = next.apply(this, arguments);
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
      if ((S.regionClues || []).indexOf("forest") >= 0) Story50.plant("badge");
      if (id === "liar"){
        Story50.plant("note");
        var liarName = (S.current.npcId && NPCS[S.current.npcId]) ? NPCS[S.current.npcId].name : "對方";
        add(liarName + "的袖口沾著墨，懷裡露出半張借據，日期被手指壓著。");
      }
      if (id === "chain_liar2") add("地圖背面，壓著借據的另一半，摺痕很舊。");
      if (id === "hollow") Story50.plant("hollow");
      if (id === "act2"){
        Story50.plant("stele");
        var s = Story50.st();
        if (s && !s.debtLine){
          s.debtLine = true;
          add("每個名字旁邊都畫著一個小方框，像帳簿上的欄位，框裡刻著碎片的形狀；那一欄的欄頭，刻著兩個字：「抵押」。");
        }
      }
      if (id === "faction") Story50.plant("grain");
      if (id === "echo") Story50.plant("nova");
      if (id === "act3"){
        /* 空一格已在 act2 揭曉，此處不重講 */
        Story50.pay("stele", "act3");
      }
      if (id === "campfire" && S.party.some(function(p){ return p.id === "bard"; }) && Story50.st() && Story50.st().ledger.song &&
          !Story50.st().ledger.song.paid){
        var seen = (S.log || []).filter(function(e){ return e.type === "event-start" && e.skel === "campfire"; }).length;
        if (seen >= 2){
          var metKain = (S.log || []).some(function(e){ return e.type === "event-start" && e.skel === "faction"; });
          add(metKain ? "洛恩撥了兩下弦，哼出莉姆那段，又哼凱恩那段，哼到諾瓦就停了。「最後一段，」他說，「等你走完。」"
                      : "洛恩撥了兩下弦，哼出莉姆那段，哼到諾瓦就停了。「最後一段，」他說，「等你走完。」");
          Story50.pay("song", "campfire2");
        } else {
          add("洛恩撥了兩下弦，哼出半句：「……靴子是乾的，路是假的。」他看你一眼，「這段我先記著。」");
        }
      }
      if (id === "hermit")
        add("藥婆的目光落在你懷裡露出的手記上：「上一個坐這裡的人，也問過碎片是什麼。」杵停了一下，又接著搗，她沒再說下去。");
      renderAll(); saveGame();
    } catch (e){}
    return r;
  };
  });
})();


/* ---------- 結算後：高潮逐拍、回收、鉤子、守護者引用原句 ---------- */
(function(){
  if (typeof afterResolution !== "function") return;
  
  registerHookStage("afterResolution", "story/ledger:afterResolution#5", 45.004, function(next){
    return function(special, outcome){
    var r = next.apply(this, arguments);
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
          add("霧散之前，一句話還是落了下來：「門開的時候，我回頭了。不是怕——是想起還有人在等我回去，親口說我回來了。別學我。」");
        Story50.pay("nova", skel);
      }
      if (skel === "chain_liar3") Story50.pay("note", "debt-collectors");
      if (skel === "chain_faction2"){
        add("凱恩從霧裡走出來，撿起信看了很久：「信是同一個人寫的。糧在北邊石屋，沒動過。為什麼寫，見了他自己問。退後——都退後，先把手放下。」");
        Story50.pay("grain", "kain-letters");
      }
      if (skel === "chain_faction3"){
        add("凱恩站在廢棚門口，沒有拔劍：「糧分完了。信的事，到此為止。」");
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
        /* 古樹之靈的題目問的就是徽章：在森林拿到碎片時徽章才響（森林不一定是第一區） */
        if (regionNow().id === "forest"){
          Story50.pay("hollow", "guardian1");
          if ((S.regionClues || []).indexOf("forest") >= 0){
            Story50.pay("badge", "guardian1");
            add("口袋裡的徽章輕輕響了一聲。");
          }
        }
      }
      /* 幕末鉤子 */
      if (!special && skel){
        /* 人已經散了，就不再寫他嘴唇還在動 */
        var gone = skel === "echo" && /(消散|散成|散了|散掉|不見|消失|沒再開口)/.test(res.t);
        /* 結果已經寫到界碑那一格空位，就不再重複 */
        var dup = skel === "act2" && /空著一格|空著的那一格/.test(res.t);
        var h = (gone || dup) ? "" : Story50.hookFor(skel);
        if (h) add(h);
      }
      Story50.route();
      renderAll(); saveGame();
    } catch (err){}
    return r;
  };
  });
})();


/* ---------- 人物聲音：台詞池按聲音走 ---------- */
(function(){
  if (typeof npcLineFor !== "function") return;
  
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
})();


/* ---------- 歸還之門：帳本清帳＋承諾兌現＋路線分流 ---------- */
(function(){
  if (typeof presentGate !== "function") return;
  
  registerHookStage("presentGate", "story/ledger:presentGate#7", 45.006, function(next){
    return function(){
    var r = next.apply(this, arguments);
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
        badge:"口袋裡的徽章輕輕響了一聲。",
        note:"",
        grain:"",
        hollow:"",
        stele:"",
        nova:"",
        song:""
      };
      Story50.unpaid().forEach(function(id){ if (sweep[id]) lines.push(sweep[id]); Story50.pay(id, "gate-sweep"); });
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
  });
})();


/* ---------- 結局：三路線兌現畫面 ---------- */
(function(){
  if (typeof endRun !== "function") return;
  
  registerHookStage("endRun", "story/ledger:endRun#8", 45.007, function(next){
    return function(type){
    var r = next.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      var stEl = $("end-story");
      if (!stEl) return r;
      var promised = S.acts && S.acts[3] && S.acts[3].idx === 0;
      var rt = Story50.route();
      var add = "";
      if (type.indexOf("return") === 0 && promised)
        add = "\n寫完那兩個字，你抬起頭。窗外沒有霧，門檻上那個站直的人影，你再也看不見了。";
      else if (type === "stay"){
        add = "\n你走到界碑前，把自己的名字刻進空著的那一格。刻完最後一筆，霧安靜下來——下一個旅人來時，會有人替他守門。";
        Story50.pay("stele", "stay-ending");
      } else if (type.indexOf("lost") === 0)
        add = "\n界碑上留給你的那一格，一直空著。";
      if (add && stEl.textContent.indexOf(add.slice(2, 14)) < 0) stEl.textContent += add;
      S.log.push({ turn:S.turnsUsed, type:"story50-ending", route:rt, ending:type,
        ledger:JSON.parse(JSON.stringify(Story50.st().ledger)),
        bridges:Story50.st().bridges, hooks:Object.keys(Story50.st().hooks).length });
    } catch (e){}
    return r;
  };
  });
})();


/* ============================================================
   擴充（五十一）：小修包——修五個出戲點的成因，不補單一情境
   一、承接句公式化：五十的承接是「後果池 3 句＋目標／關係句」
       以回合數取模輪替，第三幕就摸清。改為狀態驅動的句式庫：
       後果／物件錨點／人物關係／感官／未清帳／沉默六類句式，
       依上一幕結果、傷勢、碎片、未回收伏筆、人物態度挑選，
       本輪用過的句式不再用，目標句只偶爾出現，有時不承接。
   二、結局要念的名字沒給真名：手記作者從頭到尾只有稱號，
       兌現是空的。真名由命運刻印＋路線決定（同輪恆定、舊
       存檔可重建），在手記封底簽名、界碑刮痕、最後一頁署名
       三處埋點，門前念出、結局寫下，前後同一個名字。
   三、善意失敗沒後果：替莉姆作證失敗、她跑掉之後無人記得。
       改為「人情帳」：善意出手卻沒幫成時登記，之後在營火／
       貨攤／藥婆／最後一頁必回收，門前與結局兜底，不懸空。
   四、守護者引用池太淺：五十永遠引用最後一句回響，兩位守護
       者會念同一句。改為只引用本輪還沒被念過的回響，念完就
       不再逐字引用，改說留給門那邊聽；引用句式也輪替不重複。
   五、同一動作寫兩次（如無冕之王站起身）：兩層文案各寫一次
       同一動作。加語意去重：同一段裡同一人物同一動作只留
       第一次，第二次只保留台詞與後續。
   存檔相容：只新增 S._story51 欄位（句式／引用／人情帳紀錄），
   真名不存檔、由刻印重建；舊存檔由紀錄重建人情帳與引用史。
   防注入、規則退路、BYOK 路徑不動。
   ============================================================ */

var Story51 = (function(){
  /* ---------- 狀態 ---------- */
  function st(){
    if (!S) return null;
    if (!S._story51) S._story51 = { bridgeUsed:[], quoteUsed:[], frameUsed:[],
                                    kindness:{}, namePlants:{} };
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
    for (var i = 0; i < str.length; i++){
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function log51(type, extra){
    try {
      var e = { turn:S.turnsUsed, type:type };
      if (extra) for (var k in extra) e[k] = extra[k];
      S.log.push(e);
    } catch (err){}
  }

  /* ---------- 二、真名：刻印＋路線決定，同輪恆定 ---------- */
  var TRUE_NAMES = ["顧臨淵", "沈聽霧", "陸歸舟", "蘇晚燈",
                    "程守夜", "林渡川", "沈既白", "顧南燭"];
  function trueName(){
    /* v53 三表定版：真名固定沈回，只在最後一頁揭曉、門前念出 */
    return "沈回";
  }
  function namePlant(point, entry, text){
    var s = st(); if (!s || !entry) return;
    if (entry.t.indexOf(text.slice(0, 14)) >= 0) return;
    entry.t += text;
    if (!s.namePlants[point]){
      s.namePlants[point] = S.turnsUsed + 1;
      log51("story51-name-plant", { point:point, name:trueName() });
    }
  }

  /* ---------- 一、承接句引擎 ---------- */
  function lastCheck(){
    var L = (S && S.log) || [];
    for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check") return L[i];
    return null;
  }
  /* 句式庫：每條有 id（本輪不重用）與 when（狀態條件）。
     寫法刻意混雜：短句、物件、人物先行、感官、問句、目標偶現。 */
  var BRIDGES = [
    { id:"cons-ok-2", when:"ok", t:function(c){ return "你把剛才那口氣慢慢吐出來，腳步先穩了。"; } },
    { id:"cons-ok-4", when:"ok", t:function(c){ return "你摸了摸懷裡的東西，都還在。"; } },
    { id:"cons-bad-1", when:"hurt", t:function(c){ return "身上的傷還在疼，一走動就提醒你。"; } },
    { id:"cons-bad-3", when:"bad", t:function(c){ return "霧把聲音吞乾淨了，只剩你的呼吸。"; } },
    { id:"cons-bad-4", when:"bad", t:function(c){ return "走出好一段，你才發現拳頭一直攥著，掌心的印記還在發燙。"; } },
    { id:"obj-journal", when:"journal", t:function(c){ return "手記貼著胸口，封底的刮痕隔著衣料。"; } },
    { id:"obj-shard", when:"shard", t:function(c){ return "懷裡的碎片輕輕碰了一下，聲音小得只有你聽見。"; } },
    { id:"obj-shard2", when:"shard2", t:function(c){ return "兩枚碎片在懷裡彼此應著，光從衣縫裡漏出一線，又被你按住了。"; } },
    { id:"obj-purse", when:"poor", t:function(c){ return "錢袋很輕，你掂了掂，又塞回懷裡。"; } },
    { id:"obj-hurt", when:"hurt", t:function(c){ return "傷口隨著步子一跳一跳地疼，你把步子放慢。"; } },
    { id:"rel-warm", when:"warm", t:function(c){ return c.who + "剛才看你的那一眼，和初見時不一樣了，你假裝沒注意到。"; } },
    { id:"rel-cold", when:"cold", t:function(c){ return c.who + "那邊的帳還沒算完，你知道，對方也知道。"; } },
    { id:"rel-open", when:"open", t:function(c){ return c.who + "最後看你的那一眼，你還記得。"; } },
    { id:"rel-rim-debt", when:"rimdebt", t:function(c){ return "莉姆跑掉的方向，霧還沒散乾淨；你替她站出來的那一步，她應該看見了。"; } },
    { id:"sense-1", when:"any", t:function(c){ return "霧的味道變了，帶一點鐵鏽和潮氣。"; } },
    { id:"sense-2", when:"any", t:function(c){ return "腳下的路換了質地，踩上去的聲音和剛才不一樣了。"; } },
    { id:"goal-debt", when:"goal", t:function(c){ return (S.shards || 0) > 0 ? "你摸了摸懷裡的碎片。" : "你摸了摸掌心那枚記號，三個缺角都還空著。"; } },
    { id:"goal-stay", when:"goal", t:function(c){ return "你回頭看了一眼來路。"; } },
    { id:"goal-lost", when:"goal", t:function(c){ return "你想起自己一路上說過的幾句話，有點不想再回頭聽。"; } },
    { id:"party-1", when:"party", t:function(c){ return c.party + "的腳步聲在身邊，一步不落。"; } },
    { id:"late-2", when:"late", t:function(c){ return "回頭望去，來時的路已經被霧蓋住了。"; } }
  ];
  function bridge(ev){
    if (!S || S.mode === "tavern" || !ev || !ev.skel) return "";
    if (ev.skel.id === "act1") return "";
    var prev = lastCheck();
    if (!prev) return "";
    var s = st(); if (!s) return "";
    var ok = prev.outcome === "success" || prev.outcome === "crit";
    var who = prev.npcId && typeof NPCS === "object" && NPCS[prev.npcId] ? NPCS[prev.npcId].name : null;
    var att = (prev.npcId && S.attitudes && typeof S.attitudes[prev.npcId] === "number")
      ? S.attitudes[prev.npcId] : null;
    var unpaid = 0;
    try { unpaid = (typeof Story50 === "object") ? Story50.unpaid().length : 0; } catch (e){}
    var ctx = {
      ev: prev.event || "路上", who: who,
      party: (S.party && S.party.length && typeof COMPANIONS === "object")
        ? S.party.map(function(p){ return COMPANIONS[p.id] ? COMPANIONS[p.id].name : ""; })
            .filter(Boolean).join("和") : ""
    };
    var tags = { any:true };
    tags[ok ? "ok" : "bad"] = true;
    if ((S.shards || 0) >= 2) tags.shard2 = true;
    else if ((S.shards || 0) >= 1) tags.shard = true;
    if (S.hp != null && S.maxHp && S.hp <= S.maxHp * 0.45) tags.hurt = true;
    if ((S.gold || 0) <= 8) tags.poor = true;
    if (who && att != null) tags[att >= 2 ? "warm" : att <= -2 ? "cold" : "open"] = true;
    if (s.kindness.rim && !s.kindness.rim.paid) tags.rimdebt = true;
    if (unpaid >= 2) tags.unpaid = true;
    if (ctx.party) tags.party = true;
    if ((S.regionIdx || 0) >= 2) tags.late = true;
    /* 手記還在身上才寫它貼著胸口（還沒撿到、丟了、沒拿都不寫） */
    try { if (typeof Facts === "object" && Facts.hasJournal && Facts.hasJournal()) tags.journal = true; } catch (e){}
    /* 目標句只偶爾出現：約每四幕一次，且不在同一幕疊其他句 */
    var goalTurn = (hash(String(S.seed || "") + ":" + S.turnsUsed) % 4 === 0);
    if (goalTurn){
      var rt = "debt";
      try { rt = Story50.route(); } catch (e){}
      tags = { goal:true };
      var goalId = "goal-" + rt;
      var goal = BRIDGES.filter(function(b){ return b.id === goalId; })[0];
      if (goal && s.bridgeUsed.indexOf(goal.id) < 0){
        s.bridgeUsed.push(goal.id);
        log51("story51-bridge", { tpl:goal.id, text:goal.t(ctx) });
        return goal.t(ctx);
      }
      tags = { any:true }; tags[ok ? "ok" : "bad"] = true;
    }
    /* 沉默也是承接：順利且無牽掛時，約五分之一不加承接句 */
    if (ok && !tags.rimdebt && !tags.hurt &&
        hash("silence:" + String(S.seed || "") + ":" + S.turnsUsed + ":" + ctx.ev) % 5 === 0){
      log51("story51-bridge", { tpl:"(silence)", text:"" });
      return "";
    }
    var pool = BRIDGES.filter(function(b){
      return tags[b.when] && s.bridgeUsed.indexOf(b.id) < 0;
    });
    if (!pool.length){
      /* 句式用完才重置，但避開最近用過的五條 */
      var recent = s.bridgeUsed.slice(-5);
      s.bridgeUsed = recent.slice();
      pool = BRIDGES.filter(function(b){
        return tags[b.when] && recent.indexOf(b.id) < 0;
      });
    }
    if (!pool.length) return "";
    var pick = pool[hash(String(S.seed || "") + ":" + S.turnsUsed + ":" + ctx.ev + ":" + ev.skel.id) % pool.length];
    s.bridgeUsed.push(pick.id);
    var text = pick.t(ctx);
    log51("story51-bridge", { tpl:pick.id, text:text });
    return text;
  }

  /* ---------- 五、同一動作去重 ---------- */
  var ACTORS = ["無冕之王", "古樹之靈", "石像衛兵", "黑市掮客", "湖中倒影",
                "風暴巨鷹", "莉姆", "凱恩", "諾瓦", "洛恩", "薩爾"];
  var VERBS = ["站起身", "站起來", "起身", "重新坐下", "坐下", "單膝跪下", "跪下",
               "伸出手", "抬起頭", "垂下銀鈴", "垂下", "收起翅膀", "展開翅膀",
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
      /* 第二次寫同一動作：刪掉含該動作的子句，保留台詞與後續 */
      var clauses = sent.split("，").map(function(cl){
        if (cl.indexOf(dup.verb) < 0) return cl;
        if (cl.indexOf("「") < 0) return null;
        /* 動作子句後面接台詞：只留台詞 */
        var colon = cl.indexOf("：");
        return colon >= 0 ? cl.slice(colon + 1) : cl;
      }).filter(function(cl){ return cl; });
      var rest = clauses.join("，").replace(/^[，、\s]+/, "");
      if (rest && !/[。！？][」』）)]*$/.test(rest)) rest += "。";
      if (rest.replace(/[。！？\s]/g, "").length >= 4) out.push(rest);
    });
    return out.join("") + rest0;
  }

  /* ---------- 三、人情帳：善意失敗必回收 ---------- */
  function kindnessPlant(npcId, how){
    var s = st(); if (!s || !npcId) return;
    if (s.kindness[npcId] && !s.kindness[npcId].paid) return;
    s.kindness[npcId] = { planted:S.turnsUsed, paid:0, how:how || "" };
    log51("story51-kindness-plant", { npc:npcId, how:how || "" });
  }
  function kindnessPay(npcId, where){
    var s = st(); if (!s || !s.kindness[npcId] || s.kindness[npcId].paid) return false;
    s.kindness[npcId].paid = S.turnsUsed;
    s.kindness[npcId].where = where;
    log51("story51-kindness-pay", { npc:npcId, where:where });
    return true;
  }
  function rimUnpaid(){
    var s = st();
    return !!(s && s.kindness.rim && !s.kindness.rim.paid);
  }
  var RIM_PAY = {
    campfire:"火邊的石頭上壓著一個小布包，布包下是一張紙條，字跡潦草：「作證那次，算我欠你的。這六枚先還，剩下的，霧裡見。」布包裡是六枚金幣，還帶著一點體溫。",
    merchant:"莉姆看見你，手上的天平停了一停。她把一小袋金幣推過來，眼睛看著別處：「作證那次……我跑得快，帳記得也快。六枚，先還這些。別說謝，謝不值錢。」",
    hermit:"藥婆從袖子裡摸出一個小布包：「那個賣貨的丫頭託我給你的。她說，作證那次她跑了，這六枚是她還的。還說，下次她不跑了。」",
    act3:"石縫裡除了那一頁，還塞著一個小布包和一張紙條：「你替我站出來的那次，我記著。六枚金幣，先還。——莉姆」",
    traveler:"路邊的石頭上壓著一張紙條，底下是六枚金幣：「作證那次算我欠你的。先還這些。——莉姆」紙條被霧打濕了，字還看得清。",
    gate:"霧邊忽然有人影晃了一下。是莉姆。她站在門光照不到的地方，把一個小布包丟進你懷裡：「作證那次，我跑了。這六枚還你——剩下的，算我欠到門那邊去。」說完她轉身就走，這次走得不快。",
    ending:"後來你才想起，莉姆那筆人情還沒還完。她跑掉的那次，你替她站出來過——霧記得，她也記得。有些帳，不在這一趟結清。"
  };
  function rimPayText(where, entry){
    if (!rimUnpaid() || !entry) return false;
    var t = RIM_PAY[where] || RIM_PAY.traveler;
    if (entry.t.indexOf(t.slice(0, 14)) >= 0) return false;
    entry.t += t;
    if (where !== "ending"){
      S.gold = (S.gold || 0) + 6;
      if (S.attitudes && typeof S.attitudes.rim === "number") S.attitudes.rim += 1;
    }
    return kindnessPay("rim", where);
  }

  /* ---------- 四、守護者引用：只念沒念過的 ---------- */
  var QUOTE_FRAMES = [
    function(g, q){ return g + "忽然說：「你說過的話，我都聽見了——『" + q + "』這句，我替你記著。」"; },
    function(g, q){ return g + "把碎片放進你掌心，低聲念出你說過的一句：「『" + q + "』——霧把這句話送到我這裡來了。」"; },
    function(g, q){ return "「『" + q + "』」" + g + "念完，停了一停，「說這句話的人，和站在我面前的人，是同一個嗎？」"; },
    function(g, q){ return g + "側耳聽了聽霧，說：「它剛才學你說話。『" + q + "』——學得不像，你本人說得好些。」"; },
    function(g, q){ return "「『" + q + "』」這句話從霧裡回來，落在你和" + g + "之間。誰都沒有去碰它。"; },
    function(g, q){ return g + "說：「帳本上有你的一句話：『" + q + "』。這一筆，今天結清。」"; }
  ];
  var QUOTE_SILENT = [
    function(g){ return g + "看了你一會兒，什麼也沒念，只把碎片放進你掌心。"; },
    function(g){ return g + "把碎片交給你，退開一步。"; },
    function(g){ return "霧在" + g + "身後動了一下，又停了。"; }
  ];
  /* 碎片已經交到手上（前面的句子寫過了），就不再寫一次交碎片 */
  var HANDOVER_RE = /碎片[^。！？」]{0,16}(掌心|手裡|手上|交給你|拿去|推到你面前|推過|手邊|落進|躺進)|(掌心|手裡)[^。！？]{0,6}碎片|碎片，拿去/;
  function guardianQuote(guardianName, curText){
    var s = st(); if (!s) return "";
    var echoes = (S.echoes || []).filter(function(x){ return x.text && x.text.length >= 4 && x.src === "free"; });
    var fresh = echoes.filter(function(x){
      return s.quoteUsed.indexOf(String(x.text).slice(0, 40)) < 0;
    });
    if (!fresh.length){
      var idx = Math.min(s.frameUsed.filter(function(f){ return f.indexOf("silent") === 0; }).length,
                         QUOTE_SILENT.length - 1);
      s.frameUsed.push("silent" + idx);
      log51("story51-guardian-quote", { quoted:"", silent:true });
      if (curText != null) return HANDOVER_RE.test(String(curText)) ? "" : QUOTE_SILENT[1](guardianName);
      return QUOTE_SILENT[idx](guardianName);
    }
    /* 挑最舊的未念回響，讓引用跨越整趟路，而不是永遠最後一句 */
    var pick = fresh[0];
    var q = String(pick.text).slice(0, 40);
    s.quoteUsed.push(q);
    var frames = QUOTE_FRAMES.map(function(f, i){ return i; })
      .filter(function(i){ return s.frameUsed.indexOf("f" + i) < 0; });
    if (!frames.length) frames = QUOTE_FRAMES.map(function(f, i){ return i; });
    var fi = frames[hash(String(S.seed || "") + ":quote:" + s.quoteUsed.length) % frames.length];
    s.frameUsed.push("f" + fi);
    log51("story51-guardian-quote", { quoted:q, frame:fi });
    return QUOTE_FRAMES[fi](guardianName, q);
  }

  /* ---------- 舊存檔重建 ---------- */
  function rebuild(){
    var s = st(); if (!s || s._rebuilt) return;
    s._rebuilt = true;
    try {
      (S.log || []).forEach(function(e){
        if (e.type === "story51-kindness-plant" && e.npc)
          s.kindness[e.npc] = { planted:e.turn, paid:0, how:e.how || "" };
        if (e.type === "story51-kindness-pay" && e.npc && s.kindness[e.npc])
          s.kindness[e.npc].paid = e.turn;
        if (e.type === "story51-guardian-quote" && e.quoted &&
            s.quoteUsed.indexOf(e.quoted) < 0) s.quoteUsed.push(e.quoted);
        if (e.type === "story51-bridge" && e.tpl && e.tpl !== "(silence)" &&
            s.bridgeUsed.indexOf(e.tpl) < 0) s.bridgeUsed.push(e.tpl);
        if (e.type === "story51-name-plant" && e.point) s.namePlants[e.point] = e.turn;
        /* 五十一之前玩的舊存檔：作證失敗由紀錄補登記 */
        if (e.type === "check" && e.skel === "chain_liar3" &&
            e.outcome !== "success" && e.outcome !== "crit" &&
            /作證|擔保/.test(String(e.action || "") + String(e.input || "")) &&
            !s.kindness.rim)
          s.kindness.rim = { planted:e.turn, paid:0, how:"rebuild" };
      });
      /* 已念過的回響也從故事文字掃一遍，避免舊存檔重念 */
      (S.story || []).forEach(function(en){
        var m = String(en.t || "").match(/『([^』]{4,40})』/g) || [];
        m.forEach(function(x){
          var q = x.slice(1, -1);
          if ((S.echoes || []).some(function(e){ return String(e.text).slice(0, 40) === q; }) &&
              s.quoteUsed.indexOf(q) < 0) s.quoteUsed.push(q);
        });
      });
    } catch (e){}
  }

  return { st:st, trueName:trueName, namePlant:namePlant, bridge:bridge,
           dedupeActions:dedupeActions, kindnessPlant:kindnessPlant,
           rimUnpaid:rimUnpaid, rimPayText:rimPayText,
           guardianQuote:guardianQuote, rebuild:rebuild, log51:log51 };
})();


/* ---------- 一、承接句換引擎（五十的開場包裝會呼叫 Story50.bridge） ---------- */
(function(){
  if (typeof Story50 === "object") Story50.bridge = Story51.bridge;
})();


/* ---------- 開局／舊存檔 ---------- */
(function(){
  if (typeof newRun === "function"){
    
    registerHookStage("newRun", "story/ledger:newRun#9", 45.008, function(next){
      return function(){
      var r = next.apply(this, arguments);
      try {
        if (S && S.mode !== "tavern"){
          S._story51 = { bridgeUsed:[], quoteUsed:[], frameUsed:[],
                         kindness:{}, namePlants:{}, _rebuilt:true };
          Story51.log51("story51", { name:Story51.trueName() });
          saveGame();
        }
      } catch (e){}
      return r;
    };
    });
  }
  if (typeof loadGame === "function"){
    
    registerHookStage("loadGame", "story/ledger:loadGame#10", 45.009, function(next){
      return function(){
      var r = next.apply(this, arguments);
      try { if (S && S.mode !== "tavern") Story51.rebuild(); } catch (e){}
      return r;
    };
    });
  }
})();


/* ---------- 工具：找最近的敘事／結果段 ---------- */
function story51LastEntry(kind){
  if (!S || !S.story) return null;
  for (var i = S.story.length - 1; i >= 0; i--){
    if (S.story[i].k === "h" && kind !== "h") break;
    if (S.story[i].k === kind) return S.story[i];
  }
  return null;
}


/* ---------- 二＋三＋五、開場：名字埋點、人情回收、動作去重 ---------- */
(function(){
  if (typeof presentEvent !== "function") return;
  
  registerHookStage("presentEvent", "story/ledger:presentEvent#11", 45.010, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern" || !S.current) return r;
      Story51.rebuild();
      var id = S.current.skel.id;
      var n = story51LastEntry("n");
      if (!n) return r;
      var name = Story51.trueName();
      if (id === "act1")
        Story51.namePlant("act1", n,
          "封底有一道刮痕，刮痕底下壓著筆畫，墨色比正文淡，看不清。");
      if (id === "act2")
        Story51.namePlant("act2", n,
          "名單邊上有一行被刮掉的名字，刮痕和手記封底一模一樣，筆畫還透出來。");
      if (id === "act3")
        Story51.namePlant("act3", n,
          "那一頁的末尾，簽名沒有再刮：「" + name + "」。");
      /* 人情回收：營火／貨攤／藥婆／最後一頁／旅人，先到先還 */
      if (["campfire", "merchant", "hermit", "act3", "traveler"].indexOf(id) >= 0)
        Story51.rimPayText(id, n);
      n.t = Story51.dedupeActions(n.t);
      renderAll(); saveGame();
    } catch (e){}
    return r;
  };
  });
})();


/* ---------- 結算後：作證失敗登記、守護者引用換池、名字確認、去重 ---------- */
(function(){
  if (typeof afterResolution !== "function") return;
  
  registerHookStage("afterResolution", "story/ledger:afterResolution#12", 45.011, function(next){
    return function(special, outcome){
    var r = next.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      Story51.rebuild();
      var e = null, L = S.log || [];
      for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check"){ e = L[i]; break; }
      var res = story51LastEntry("res");
      if (!res) return r;
      var ok = outcome === "success" || outcome === "crit";
      var name = Story51.trueName();
      /* 三、替莉姆作證卻沒幫成：她跑了，人情帳登記，之後必回收 */
      if (e && e.skel === "chain_liar3" && !ok &&
          /作證|擔保/.test(String(e.action || "") + String(e.input || ""))){
        Story51.kindnessPlant("rim", "witness-fail");
        var line = "她跑得很快。討債的人看著你，沒追。";
        if (res.t.indexOf(line.slice(0, 14)) < 0) res.t += line;
      }
      /* 二、最後一頁的選擇與名字對上 */
      if (e && e.skel === "act3" && S.acts && S.acts[3]){
        var idx = S.acts[3].idx;
        var t = idx === 0 ? "你把那個名字在心裡念了一遍，念得很慢。"
              : idx === 1 ? (ok ? "刮痕底下透出來的筆畫，和這裡的簽名一模一樣：手記從頭到尾，是同一個人寫的。" : "")
              : (/(化成灰|火舌|燒)/.test(res.t) ? "紙灰裡，簽名的最後一筆還亮了一下。你把眼睛移開了。" : "");
        if (t) Story51.namePlant("act3-result", res, t);
      }
      /* 四、守護者引用：換掉五十那句（永遠念最後一句回響） */
      if (special === "guardian" && ok){
        var gName = (typeof regionNow === "function") ? regionNow().guardian : "守護者";
        var re = /守護者把碎片放進你掌心，忽然說：「你說過的話，我都聽見了——『[^』]*』這句話，我替你記著。利息，結清一筆。」/;
        var quote = Story51.guardianQuote(gName, res.t);
        if (re.test(res.t)) res.t = res.t.replace(re, quote);
        else if (quote && res.t.indexOf(quote.slice(0, 14)) < 0) res.t += quote;
      }
      /* 五、同一動作只寫一次 */
      res.t = Story51.dedupeActions(res.t);
      renderAll(); saveGame();
    } catch (err){}
    return r;
  };
  });
})();


/* ---------- 歸還之門：念出真名、人情兜底 ---------- */
(function(){
  if (typeof presentGate !== "function") return;
  
  registerHookStage("presentGate", "story/ledger:presentGate#13", 45.012, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      Story51.rebuild();
      var n = story51LastEntry("n");
      if (!n) return r;
      var name = Story51.trueName();
      var idx = (S.acts && S.acts[3]) ? S.acts[3].idx : null;
      /* 五十寫「你把名字念出聲」——換成真名，兌現才有內容 */
      n.t = n.t.replace("你把名字念出聲", "你把「" + name + "」念出聲");
      if (n.t.indexOf(name) < 0){
        var t = idx === 1 ? "門檻上，你把讀出的名字念出聲：「" + name + "」。霧裡有人影站直了，像等這句話等了很久。"
              : idx === 2 ? "你沒有念那個名字。「" + name + "」留在你心裡，和燒掉的那一頁一起。門那邊的人影，輕輕點了一下頭。"
              : "你想起封底刮痕底下的簽名，把它念出聲：「" + name + "」。霧裡有人影站直了，像聽見了自己的名字。";
        Story51.namePlant("gate", n, t);
      } else {
        Story51.log51("story51-name-pay", { point:"gate", name:name });
      }
      Story51.rimPayText("gate", n);
      n.t = Story51.dedupeActions(n.t);
      renderAll(); saveGame();
    } catch (e){}
    return r;
  };
  });
})();


/* ---------- 結局：寫下真名、人情最後兜底 ---------- */
(function(){
  if (typeof endRun !== "function") return;
  
  registerHookStage("endRun", "story/ledger:endRun#14", 45.013, function(next){
    return function(type){
    var r = next.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      Story51.rebuild();
      var stEl = $("end-story");
      if (!stEl) return r;
      var name = Story51.trueName();
      var txt = stEl.textContent;
      txt = txt.replace("你把那個名字寫在故事的第一頁",
                        "你把「" + name + "」寫在故事的第一頁");
      txt = txt.replace("是寫手記的那個人的名字", "是「" + name + "」");
      txt = txt.replace("是寫那一頁的人的名字", "是「" + name + "」");
      txt = txt.replace("你回家後一直想著那個名字",
                        "你回家後一直想著「" + name + "」");
      txt = txt.replace("那個名字你只拼出了一半",
                        "「" + name + "」你只拼出了一半");
      var promised = S.acts && S.acts[3] && S.acts[3].idx === 0;
      if (type.indexOf("return") === 0 && promised && txt.indexOf(name) < 0)
        txt += "\n你把「" + name + "」寫在故事的第一頁。寫完抬頭，霧裡站直的人影，已經不在了——債，清了。";
      if (type === "stay" && txt.indexOf(name) < 0)
        txt += "\n刻完自己的名字，你在旁邊把「" + name + "」也刻了上去，刻在空一格的邊上。這一次，兩個名字都留下了。";
      if (type.indexOf("lost") === 0 && promised && txt.indexOf(name) < 0)
        txt += "\n「" + name + "」那三個字，你終究沒能帶出去。霧會替你記著，像記著其他所有沒還完的帳。";
      stEl.textContent = txt;
      if (txt.indexOf(name) >= 0)
        Story51.log51("story51-name-pay", { point:"ending", name:name, ending:type });
      /* 人情帳最後兜底：結局明說沒還完，不假裝沒發生 */
      if (Story51.rimUnpaid()){
        var fake = { t:"" };
        if (Story51.rimPayText("ending", fake)) stEl.textContent += "\n" + fake.t;
      }
      Story51.log51("story51-ending", {
        ending:type, name:name,
        bridges:Story51.st().bridgeUsed.length,
        quoted:Story51.st().quoteUsed.slice(),
        kindness:JSON.parse(JSON.stringify(Story51.st().kindness))
      });
    } catch (e){}
    return r;
  };
  });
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

  /* 設定頁尾版號：說書人之席與書中規矩開啟時附上。
     公開 openHomeModal 單一定義於此，底層渲染是 hall.js 的 openHomeModalCore。 */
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




/* ============================================================
   v53 文本重整（成因重做）：三表先行，句池依表重寫
   表：時間線／資訊釋放／伏筆帳本（見 files/回響大陸-v53三表）
   本層只做成因機制，不做刪改表：
   一、資訊帳本 S._story53：每項情報只揭曉一次（真名 act3、
       諾瓦答案 chain_echo2、主題界碑、代價第二守護者）。
   二、引用來源：recordEcho 標 src（free/card），守護者只念
       自由輸入原話；舊存檔無標記者不念（寧缺勿錯）。
   三、高潮代價：第二枚碎片以「媽媽喊名字的聲音」交換，
       規則先預告（守護者開場），結局兌現（聽見字聽不見調子）。
   四、人物下落：凱恩門前送行分糧、洛恩刻完字琴聲完整，
       結局停在畫面，不補感慨。
   五、近義去重守衛：同一段內包含關係／同前綴的句子只留
       資訊較多的一句；空引號與懸空破折號在生成端清零。
   ============================================================ */
var Story53 = (function(){
  function st(){
    if (typeof S !== "object" || !S) return null;
    if (!S._story53) S._story53 = { revealed:{}, price:false, priceWarned:false };
    if (!S._story53.revealed) S._story53.revealed = {};
    return S._story53;
  }
  function reveal(id){
    var s = st(); if (!s) return false;
    if (s.revealed[id]) return false;
    s.revealed[id] = (S.turnsUsed || 0) + 1;
    try { S.log.push({ turn:S.turnsUsed, type:"story53-reveal", id:id }); } catch(e){}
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
  /* 近義去重：正規化後相同、包含、或同前 10 字且長度接近 → 留長者 */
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
      .replace(/：\s*「\s*」/g, "。")
      .replace(/「\s*」/g, "")
      .replace(/『\s*』/g, "")
      .replace(/——\s*。/g, "。")
      .replace(/沉默——(?=[^。！？]*[。！？])/g, "沉默。");
    return dedupeNear(t);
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
      try { renderAll(); } catch(e){}
      try { saveGame(); } catch(e){}
    }
  }
  return { st:st, reveal:reveal, lastEntry:lastEntry, guardText:guardText, guardRecent:guardRecent };
})();

window.Story53 = Story53;


/* 二、引用來源標記：建議卡原文＝card，自己打的＝free */
(function(){
  if (typeof recordEcho !== "function") return;
  
  registerHookStage("recordEcho", "story/ledger:recordEcho#15", 45.014, function(next){
    return function(type, text, npcId){
    var e = next.apply(this, arguments);
    try {
      var card = (typeof isSuggestionText === "function") && isSuggestionText(String(text || "").trim());
      if (e) e.src = card ? "card" : "free";
    } catch(err){ if (e && !e.src) e.src = "free"; }
    return e;
  };
  });
})();


/* 三、代價預告：第二位守護者開場先講規則，不事後收費 */
(function(){
  if (typeof presentGuardian !== "function") return;
  
  registerHookStage("presentGuardian", "story/ledger:presentGuardian#16", 45.015, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      var s = Story53.st();
      if (s && S.mode !== "tavern" && S.regionIdx === 1 && !s.priceWarned && !s.price){
        s.priceWarned = true;
        var n = Story53.lastEntry("n");
        if (n && n.t.indexOf("交出一段記憶") < 0)
          n.t += regionNow().guardian + "說：「這一枚碎片，要拿一段真的記憶來換——你自己的，最捨不得的那種。」";
        renderAll(); saveGame();
      }
    } catch(e){}
    Story53.guardRecent();
    return r;
  };
  });
})();


/* 三＋一、代價兌付與情報揭曉登記（結算後） */
(function(){
  if (typeof afterResolution !== "function") return;
  
  registerHookStage("afterResolution", "story/ledger:afterResolution#17", 45.016, function(next){
    return function(special, outcome){
    var r = next.apply(this, arguments);
    try {
      var s = Story53.st();
      var ok = outcome === "success" || outcome === "crit";
      if (s && S.mode !== "tavern"){
        if (special === "guardian" && ok && S.regionIdx === 1 && !s.price){
          s.price = true; Story53.reveal("price");
          var res = Story53.lastEntry("res");
          if (res && res.t.indexOf("喊你名字") < 0)
            res.t += "碎片落進掌心時，你腦子裡有什麼輕輕斷了——媽媽在廚房喊你名字的聲音，水壺叫得尖，她喊的那個調子，你想不起來了。記得她會喊，記不得怎麼喊。";
          renderAll(); saveGame();
        }
        var e = null, L = S.log || [];
        for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check"){ e = L[i]; break; }
        if (e && e.skel === "chain_echo2") Story53.reveal("nova-answer");
        if (e && e.skel === "act3") Story53.reveal("true-name");
        if (e && e.skel === "act2") Story53.reveal("theme");
      }
    } catch(err){}
    Story53.guardRecent();
    return r;
  };
  });
})();


/* 五、開場守衛（去重／空引號） */
(function(){
  ["presentEvent","presentInterlude"].forEach(function(name){
    try {
      var fn = eval(name);
      if (typeof fn !== "function") return;
      var wrapped = function(){
        var r = fn.apply(this, arguments);
        Story53.guardRecent();
        return r;
      };
      eval(name + " = wrapped");
    } catch(e){}
  });
})();


/* 四、門前：凱恩送行、洛恩刻字（下落閉合，不清帳念清單） */
(function(){
  if (typeof presentGate !== "function") return;
  
  registerHookStage("presentGate", "story/ledger:presentGate#18", 45.017, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      if (S && S.mode !== "tavern" && Story53.reveal("gate-farewell")){
        var n = Story53.lastEntry("n");
        if (n){
          if ((S.log || []).some(function(e){ return e.type === "check" && e.skel === "faction" &&
                ["flee","attack","threaten","lie"].indexOf(e.intent) < 0 &&
                (e.outcome === "success" || e.outcome === "crit"); }) && n.t.indexOf("凱恩站在") < 0)
            n.t += "凱恩站在台階邊，劍還是沒出鞘：「走吧。兩營的糧，我看著分。守門的那一位，我會告訴他你走完了。」";
          if (S.party.some(function(p){ return p.id === "bard"; }) && n.t.indexOf("洛恩站在") < 0)
            n.t += "洛恩站在台階下，琴抱在懷裡，小刀停在琴盒那個沒刻完的字上，沒有落下去。";
          renderAll(); saveGame();
        }
      }
    } catch(e){}
    Story53.guardRecent();
    return r;
  };
  });
})();


/* 三＋四、結局：代價兌現、琴聲完整，停在畫面 */
(function(){
  if (typeof endRun !== "function") return;
  
  registerHookStage("endRun", "story/ledger:endRun#19", 45.018, function(next){
    return function(type){
    var r = next.apply(this, arguments);
    try {
      var s = Story53.st();
      var el = (typeof $ === "function") ? $("end-story") : null;
      if (s && el && S.mode !== "tavern" && type.indexOf("return") === 0){
        var t = el.textContent;
        if (s.price && t.indexOf("聽不見調子") < 0)
          t += "\n廚房傳來水燒開的聲音，壺嘴叫得尖。媽媽喊了什麼，你聽見了字，聽不見調子。";
        if ((S.log || []).some(function(e){ return e.type === "companion-join" && e.companion === "bard"; }) &&
            (S.partyLeft || []).indexOf("bard") < 0 && t.indexOf("琴聲完整") < 0)
          t += ((S.regionClues || []).indexOf("forest") >= 0 ? "\n你把徽章放在玄關的鞋櫃上，正面朝上。" : "\n你在玄關的鞋櫃前站了一會兒。") +
               "身後沒有琴聲——門那邊，洛恩把最後一筆刻完了，琴聲完整地響過一遍，你沒聽見。";
        el.textContent = Story53.guardText(t);
      }
    } catch(e){}
    return r;
  };
  });
})();


/* LLM 改寫守衛：只清病句與近義重複，不刪內容。
   註冊為 _post 管線的 postGuardText stage（在驗證結算之前），不再包裝 Teller._post。 */
(function(){
  try {
    if (typeof TellerPipeline === "object"){
      TellerPipeline.postGuardText = function(kind, j){
        try {
          if (j && (kind === "narrate" || kind === "npc") && j.text) j.text = Story53.guardText(j.text);
          if (j && kind === "scene" && j.opening) j.opening = Story53.guardText(j.opening);
        } catch(e){}
      };
    }
  } catch(e){}
})();
