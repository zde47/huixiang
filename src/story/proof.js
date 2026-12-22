/* 故事：守護者前的準備——每區三件證據。

   成因：守護者的題目到門前才看得到，路上做的事跟過關看不出關係，
   玩家只是一直點選項、碰到守護者、再點選項。
   修法：
   - 一進新區就聽到守護者的題目（場景：遠處的聲音問過來）；
   - 每區三件證據：
       一、進區時看到的那條線索（森林的舊徽章、遺跡的「不是鑰匙」……），進區就有；
       二、這一區的手記頁（第一區撿手記、第二區界碑、第三區最後一頁）判定成功；
       三、在這一區沒有旁人的事件裡，用「觀察」或「思考」成功，撿到一件跟題目有關的東西；
   - 狀態列顯示「證據 n/3」，建議卡上「觀察／思考」的卡標出可能找到證據；
   - 守護者面前：兩件證據加值 +2（原本手記頁成功就是 +2，數字不變），三件 +4，
     三件都找到時多一張「說出答案」，不用擲骰就能過。
   只在主線；貓咪等酒館委託不動。 */

var Proof = (function(){
  var FIND_NAME = { forest:"斷掉的銀鈴繩", ruins:"半張欠條", market:"被踩爛的贖回單",
                    lake:"水邊石頭上的字", mountain:"沒拆封的信封", city:"守門人的名牌" };
  var CLUE_NAME = { forest:"舊徽章", ruins:"石柱上的「不是鑰匙」", market:"灰燼裡的當票",
                    lake:"鏡背上的那行字", mountain:"沒寄出的信", city:"城門邊的刻字" };
  var FIND_LINE = {
    forest:"你在樹根邊撿起一截斷掉的銀鈴繩，繩頭刻著和你掌心一樣的記號。你把它和徽章收在一起。",
    ruins:"斷牆的裂縫裡夾著半張欠條，借方那一欄蓋著和你掌心一樣的記號。你把它抽出來收好。",
    market:"腳邊有一張被踩爛的贖回單，品項寫著「一段記憶」，贖回人那一欄空著。你把它撿起來收好。",
    lake:"水邊一塊石頭上留著被水泡淡的字：「沒說出口的那句，我留在這裡了。」你用指尖把它描了一遍。",
    mountain:"岩縫裡卡著一個沒拆封的信封，收信人那一欄空著，封口寫著「給還在等的人」。你把它收進懷裡。",
    city:"石板縫裡卡著一塊守門人的名牌，背面刻著「替離開的人」。你把它擦乾，收進懷裡。"
  };
  /* 三件都找到時，玩家可以直接說出口的答案（照試煉之問的判定：本區證據＋結論） */
  var ANSWER = {
    forest:"舊徽章背面刻著他會回來，銀鈴繩上也是同一個記號，所以那個人對她說的那句話是：會回來。",
    ruins:"石柱上寫著「不是鑰匙」，欠條上蓋著同一個記號，所以碎片不是鑰匙，是欠條，是一筆要還清的帳。",
    market:"當票抵押的是一段記憶，贖回單上也寫著一段記憶，所以天平另一端放的是記憶，期限一過就永遠留下；我要把它贖回。",
    lake:"鏡背上寫著倒影留下的，是沒說出口的那句，所以那句話留給還在等他回去的人。",
    mountain:"那封沒寄出的信寫著「門開的時候，我回頭了」，所以回頭的人看見的，是還在等他回來的人。",
    city:"城門邊刻著留下的人要替離開的人守門，名牌上也刻著「替離開的人」，所以留下的人，是替離開的人守門。"
  };
  function on(){ return !!(S && S.mode !== "tavern" && S.regions && S.regions.length); }
  function rid(){ return regionNow().id; }
  function st(){ S._proof = S._proof || {}; return S._proof; }
  function hasClue(){ return (S.regionClues || []).indexOf(rid()) >= 0; }
  function actName(){ try { return Facts.clue(S.regionIdx) || null; } catch (e){ return null; } }
  function hasFind(){ return !!st()[rid()]; }
  /* 手記頁那一件，用看得見的東西稱呼 */
  var ACT_ITEM = { "手記的線索":"手記", "路標旁的刻字":"路標旁的刻字", "霧裡的回答":"霧裡應你的那句話",
                   "界碑上的稱號":"界碑上的名單", "界碑上的筆跡":"界碑上的名單",
                   "答應帶回的名字":"最後一頁", "讀出的真名":"最後一頁", "只信自己的判斷":"燒掉前讀過的最後一頁" };
  function names(){
    var out = [];
    if (hasClue()) out.push(CLUE_NAME[rid()]);
    var a = actName(); if (a) out.push(ACT_ITEM[a] || a);
    if (hasFind()) out.push(FIND_NAME[rid()]);
    return out;
  }
  function count(){ return on() ? names().length : 0; }
  function bonus(){ var n = count(); return n >= 3 ? 4 : n >= 2 ? 2 : 0; }
  /* 這一幕能不能撿到第三件：這一區還沒撿到、沒有旁人、不是遭遇戰／補給／手記頁 */
  function findable(){
    if (!on() || S.phase !== "event" || !S.current || !S.current.skel || hasFind()) return false;
    var sk = S.current.skel, k = typeof kindOf === "function" ? kindOf(sk.id) : sk.kind;
    if (S.current.npcId || sk.act || k === "fight" || k === "act" || (typeof SUPPLY_SKELS === "object" && SUPPLY_SKELS[sk.id])) return false;
    if (typeof COMP_EVENT === "object" && COMP_EVENT[sk.id]) return false;
    return true;
  }
  function lookIntent(id){ return id === "search" || id === "think"; }
  return { FIND_NAME:FIND_NAME, CLUE_NAME:CLUE_NAME, FIND_LINE:FIND_LINE, ANSWER:ANSWER,
           on:on, rid:rid, st:st, names:names, count:count, bonus:bonus, findable:findable, lookIntent:lookIntent };
})();


/* 一、進區：線索之後，遠處傳來守護者的題目 */
(function(){
  if (typeof presentInterlude !== "function") return;
  registerHookStage("presentInterlude", "story/proof:presentInterlude#1", 46.700, function(next){
    return function(){
      var r = next.apply(this, arguments);
      try {
        if (Proof.on() && typeof GUARDIAN_RIDDLE === "object"){
          var R = regionNow(), q = GUARDIAN_RIDDLE[R.id], n = null;
          for (var i = S.story.length - 1; i >= 0; i--){
            if (S.story[i].k === "h") break;
            if (S.story[i].k === "n"){ n = S.story[i]; break; }
          }
          if (n && q && String(n.t).indexOf(q) < 0){
            n.t = String(n.t) + R.approach + "，一個聲音跟著從霧的深處飄過來：" + q;
            S.log.push({ turn:S.turnsUsed, type:"proof-riddle", region:R.id });
            renderAll(); saveGame();
          }
        }
      } catch (e){}
      return r;
    };
  });
})();


/* 二、第三件證據：沒有旁人的事件裡，用觀察或思考成功 */
(function(){
  if (typeof afterResolution !== "function") return;
  registerHookStage("afterResolution", "story/proof:afterResolution#2", 46.700, function(next){
    return function(special, outcome){
      var can = false, before = 0, had = [];
      try { can = !special && Proof.findable(); before = Proof.count(); had = Proof.names(); } catch (e){}
      var r = next.apply(this, arguments);
      try {
        /* 手記頁（手記、界碑、最後一頁）讀成功也算一件：結果下方標出來 */
        if (!special && Proof.on() && Proof.count() > before){
          var got = Proof.names().filter(function(x){ return had.indexOf(x) < 0; })[0], res0 = Clarity.lastOf("res");
          if (res0 && got){
            res0.deltas = res0.deltas || [];
            res0.deltas.push({ t:"證據 " + Proof.count() + "/3：" + got, up:true });
            renderAll(); saveGame();
          }
        }
        if (!can || !(outcome === "success" || outcome === "crit")) return r;
        var e = null, L = S.log || [];
        for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check"){ e = L[i]; break; }
        if (!e || !Proof.lookIntent(e.intent)) return r;
        var id = Proof.rid();
        Proof.st()[id] = 1;
        var res = Clarity.lastOf("res");
        if (res){
          Clarity.addTo(res, Proof.FIND_LINE[id]);
          res.deltas = res.deltas || [];
          res.deltas.push({ t:"證據 " + Proof.count() + "/3：" + Proof.FIND_NAME[id], up:true });
        }
        S.log.push({ turn:S.turnsUsed, type:"proof-find", region:id, skel:e.skel });
        renderAll(); saveGame();
      } catch (err){}
      return r;
    };
  });
})();


/* 三、守護者：證據換成加值（取代手記頁原本的 +2），三件多一張「說出答案」 */
(function(){
  if (typeof bonusBreakdown === "function"){
    registerHookStage("bonusBreakdown", "story/proof:bonusBreakdown#3", 46.700, function(next){
      return function(attr, guardian){
        var r = next.apply(this, arguments);
        try {
          if (!guardian || !Proof.on() || !r || !r.parts) return r;
          var a = Facts.clue(S.regionIdx);
          if (a){
            for (var i = r.parts.length - 1; i >= 0; i--){
              if (r.parts[i][0] === a && r.parts[i][1] === 2){ r.parts.splice(i, 1); r.total -= 2; break; }
            }
          }
          var b = Proof.bonus();
          if (b){ r.parts.push(["證據 " + Proof.count() + "/3", b]); r.total += b; }
        } catch (e){}
        return r;
      };
    });
  }
  if (typeof presentGuardian === "function"){
    registerHookStage("presentGuardian", "story/proof:presentGuardian#4", 46.700, function(next){
      return function(){
        var first = S && !S.guardianIntro;
        var r = next.apply(this, arguments);
        try {
          if (first && Proof.on()){
            var list = Proof.names();
            if (list.length >= 2){
              var n = Clarity.lastOf("n");
              if (n) Clarity.addTo(n, "你把一路上找到的東西在心裡過了一遍：" + list.join("、") + "。");
              renderAll(); saveGame();
            }
          }
        } catch (e){}
        return r;
      };
    });
  }
  if (typeof renderGuardianChoices === "function"){
    registerHookStage("renderGuardianChoices", "story/proof:renderGuardianChoices#5", 46.700, function(next){
      return function(){
        var r = next.apply(this, arguments);
        try {
          if (!Proof.on() || Proof.count() < 3) return r;
          var area = $("choices"); if (!area || area.querySelector("[data-proof-answer]")) return r;
          var ans = Proof.ANSWER[Proof.rid()];
          var b = document.createElement("button");
          b.className = "choice-btn"; b.type = "button"; b.style.gridColumn = "1/-1";
          b.setAttribute("data-proof-answer", "1");
          b.innerHTML = "<span>說出你找到的答案（不擲骰）</span><span class=\"note\">三件證據都在你手上：" +
            esc(Proof.names().join("、")) + "。</span>";
          b.addEventListener("click", function(){
            if (!S || S.busy) return;
            var inp = $("free-input"), send = $("free-send");
            if (!inp || !send) return;
            inp.value = "我的回答是：" + ans;
            S.log.push({ turn:S.turnsUsed, type:"proof-answer", region:Proof.rid() });
            send.click();
          });
          area.insertBefore(b, area.firstChild);
        } catch (e){}
        return r;
      };
    });
  }
})();


/* 四、狀態列與建議卡：看得到證據進度，知道哪張卡可能找到證據 */
(function(){
  if (typeof renderStatus === "function"){
    registerHookStage("renderStatus", "story/proof:renderStatus#6", 46.700, function(next){
      return function(){
        var r = next.apply(this, arguments);
        try {
          if (!Proof.on() || S.phase === "gate") return r;
          var bar = $("statusbar"), tag = bar && bar.querySelector(".regiontag");
          if (!tag || bar.querySelector(".prooftag")) return r;
          var n = Proof.count(), el = document.createElement("span");
          el.className = "prooftag" + (n >= 3 ? " full" : "");
          el.title = "守護者題目的證據：" + (Proof.names().join("、") || "還沒有") +
            "。兩件時守護者判定 +2，三件 +4，還能直接說出答案。";
          el.innerHTML = "證據 <b>" + n + "/3</b>";
          tag.parentNode.insertBefore(el, tag.nextSibling);
        } catch (e){}
        return r;
      };
    });
  }
  if (typeof renderSuggestionCards === "function"){
    var orig = renderSuggestionCards;
    renderSuggestionCards = function(){
      var area = orig.apply(this, arguments);
      try {
        if (Proof.findable()){
          Array.prototype.forEach.call(area.querySelectorAll(".suggest-card"), function(btn){
            var t = btn.querySelector(".stext"), m = btn.querySelector(".smeta");
            if (!t || !m) return;
            var p = IntentParser.parse(t.textContent, { inventory:S.inventory, phase:S.phase });
            if (p && Proof.lookIntent(p.intent) && !m.querySelector(".proof-hint"))
              m.insertAdjacentHTML("beforeend", ' · <span class="proof-hint">成功時可能找到證據</span>');
          });
        }
      } catch (e){}
      return area;
    };
  }
})();
