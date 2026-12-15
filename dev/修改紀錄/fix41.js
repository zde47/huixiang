/* ============================================================
   擴充（四十一）：試玩回饋
   一、不再自動跳下一頁；說書人的文字寫好之前，只顯示「正在成形」，不先顯示一版再換掉。
   二、幕與幕之間：離開上一幕 → 趕路 → 為什麼會遇上這件事（規則與說書人共用同一個銜接）。
   三、每個行動都有說書：先寫「你做了什麼」，再寫結果；結果太短時補一句當下的反應。
   四、沒接說書人時：固定路線、固定節點，分支由你的選擇接上（連鎖事件），結局照狀態決定。
   ============================================================ */

/* ---------- 二、幕間銜接：為什麼會遇上這件事 ---------- */
var Bridge = (function(){
  /* 每一種事件「怎麼走到這裡」：寫原因（路、需要、被什麼吸引），不重複事件描述裡的細節 */
  var LURE = {
    ambush:["你想趁霧淡的時候多趕一段路，沒留意這一帶的草被什麼東西壓出了一條道。",
            "你抄了一條看起來比較近的小路，走沒多久，四周安靜得不太對勁。"],
    trap:["地上的車轍和腳印都往同一個方向去，你跟著走，最後停在一段被封住的路前。",
          "這是往深處去的唯一一條路，走到一半，你發現前面有人動過手腳。"],
    merchant:["霧裡飄來一陣香料味。在這種地方聞到人煙，你忍不住循著過去。"],
    traveler:["路邊的草被人壓倒了一片，像有人在這裡跌倒過。你放慢腳步，往前多看了幾眼。",
              "你聽見前面有人在喘氣，聲音斷斷續續。路只有這一條，你走了過去。"],
    runes:["路的盡頭是一面石壁，左右都沒有別的出口，你只能走近看看。"],
    disaster:["你正想找個地方歇腳，頭頂的天色卻忽然變了。"],
    campfire:["腿開始發沉，你知道再不停下來，下一段路會走不動。你開始找背風的地方。",
              "天色暗下來了。在霧裡摸黑趕路太危險，你決定找個地方過夜。"],
    liar:["你在路口猶豫該往哪走，有人先看見了你。"],
    faction:["前面傳來爭吵聲。路只有這一條，你繞不開，只能硬著頭皮走過去。"],
    rift:["空氣裡忽然有一股不屬於這裡的味道，像你房間裡的舊書。你停下來，想找出它是從哪裡來的。"],
    echo:["霧裡有人叫了你的名字。聲音很輕，可你確定沒有聽錯。"],
    altar:["前面有一點很穩的光，不像霧裡會有的東西。你朝它走了過去。"],
    crossroad:["你走得太快，回過神時已經不記得來時是哪一條路。"],
    lostpack:["你差點被腳邊的東西絆倒，低頭一看，是一條背包帶。"],
    hollow:["林子裡一直有個聲音在你耳邊低低地說話。你順著聲音，往樹最密的地方走。"],
    armory:["斷牆後面露出半截鐵架。在這片廢墟裡，那是少數還完整的東西，你想過去看看能不能用。"],
    dicestall:["灰燼堆之間有人在吆喝下注。你本來只想找人問路。"],
    ferry:["湖岸走到這裡就斷了，要往前，只能想辦法過水。"],
    eyrie:["頭頂傳來一聲細細的鳴叫，接著是翅膀拍在石頭上的聲音。你抬頭找它在哪裡。"],
    belltower:["腳下的水裡傳來一聲悶悶的鐘響。你低頭，才發現這條街一路沉進了水裡。"],
    courier:["前面有人一邊走一邊回頭，像在找路，又像在躲誰。你們的路剛好在這裡交會。"],
    bridge:["要往深處去，得先過前面那道山谷，沒有別的路。"],
    pilgrims:["霧裡傳來一串零零落落的鈴聲。有一群人走散了，正在互相叫喚。"],
    hermit:["你聞到煎藥的苦味，混著柴火的煙。這附近有人住，你想去問問路，順便補點東西。"],
    bandits:["路被倒下的樹幹擋住了。擋得太整齊，不像是風吹倒的。"],
    wolves:["你停下來喝水的時候，霧裡亮起一雙眼睛，接著是第二雙。你已經走進牠們的地盤了。"],
    revenant:["一路上的盔甲碎片越來越多。你順著它們，走到了一片舊戰場。"],
    comp_bard:["霧裡傳來一段走了調的琴聲，彈一下、停一下。你想知道是誰在這種地方彈琴。"],
    comp_hunter:["你在泥地上看見一串獸印，旁邊跟著一行人的腳印。你順著腳印走。"],
    comp_thief:["你在路邊坐下來整理背包，才剛把東西攤開，就覺得背後有人在看。"],
    comp_mason:["前面傳來敲石頭的聲音，一下一下，很固執。你想看看是誰。"],
    act1:["你差點踩到腳邊的東西。低頭一看，是一本被霧打濕的小冊子。"],
    act2:["路邊有一塊被人特意擺正的石頭，石頭下壓著東西。"],
    act3:["走到這裡，你又看見那種熟悉的字跡。"]
  };
  var KIND_LURE = {
    fight:["你想抄近路，卻一腳踏進了別人的地盤。"],
    ally:["前面有點動靜，不像霧裡的東西，倒像個活人。你走過去看看。"],
    choice:["前面的路被人擋住了。你沒有別的路好走，只好上前。"],
    puzzle:["路在這裡斷了。你只能停下來，想辦法過去。"],
    explore:["你在路邊注意到一點不尋常的東西，好奇心讓你多走了幾步。"],
    trade:["霧裡透出一點燈火。走了這麼久，你想去問問路，也補點東西。"],
    act:["你差點踩到腳邊的東西，低頭才看見它。"]
  };
  var CHAIN_LURE = ["那件還沒了結的事，果然在路上等著你。", "你以為那件事已經過去了，可路又把你帶回它面前。"];
  function pick(arr, salt){
    if (!arr || !arr.length) return "";
    var n = (S ? S.turnsUsed : 0) + (S ? S.regionIdx * 3 : 0) + (salt || 0);
    return arr[n % arr.length];
  }
  function lure(ev){
    if (!S || S.mode === "tavern" || !ev || !ev.skel) return "";
    var id = ev.skel.id;
    if (ev.skel.chain || /^chain_/.test(id)) return pick(CHAIN_LURE);
    var k = (typeof kindOf === "function" ? kindOf(id) : null) || ev.skel.kind || null;
    return fillText(pick(LURE[id]) || pick(KIND_LURE[k]) || "", ev);
  }
  /* 守護者：不是「突然」出現——碎片一路指向這裡，這一區的路最後都通到它面前 */
  function toGuardian(R){
    if (!S || S.mode === "tavern") return "";
    var lines = [
      "背包裡的碎片從剛才就一直在發燙，越往" + R.name + "深處走越燙，像在替你指路。你順著它的方向走，路越來越窄，兩旁的岔路一條一條消失。",
      "這一區該走的路，你都走過了。剩下的只有往深處去的這一條，碎片的光在前面一明一暗，你知道它要帶你去哪裡。"
    ];
    return lines[(S.regionIdx || 0) % lines.length];
  }
  return { lure:lure, toGuardian:toGuardian };
})();

/* ---------- 三、每個行動都有說書 ---------- */
var Narration = (function(){
  var SAY = {
    hostile:["你壓低聲音", "你冷冷地說", "你往前逼近一步"],
    threaten:["你壓低聲音", "你往前逼近一步"],
    mock:["你嗤笑一聲", "你挑起眉"],
    dismiss:["你連頭都沒抬", "你不耐煩地揮手"],
    decline:["你擺了擺手", "你搖搖頭"],
    warm:["你放軟了語氣", "你點點頭"],
    accept:["你點點頭", "你想了想"],
    any:["你開口", "你清了清喉嚨", "你看著對方"]
  };
  var SHORT_SPEECH = /^(算了|不用|不要|不了|好|好啊|好的|行|可以|沒問題|走吧|謝謝|謝了|嗯|對|是|不是|才不要|免了|滾|走開)/;
  function stanceOf(cfg){
    var v = cfg.verdict || {}, p = cfg.parse || {};
    return v.stance || p.stance || (cfg.intent === "threaten" ? "threaten" : "");
  }
  function speechLike(raw, cfg){
    if (/[你妳您]|喂|嘿|「|『/.test(raw)) return true;
    if (/[？?]$/.test(raw)) return true;
    if (raw.length <= 6 && SHORT_SPEECH.test(raw)) return true;
    return false;
  }
  function toAction(raw){
    var m = raw.match(/^我(想要|想|要|打算|決定|試著|試試看|試試|先|就|會)?(.*)$/);
    /* 「我想幫忙」去掉「想」只剩兩個字，讀起來像結果；動作太短時保留原本的意圖 */
    if (m && m[1] && m[2].replace(/[，。,\s]/g, "").length <= 3) return "你" + m[1] + m[2].replace(/我/g, "你");
    var t = raw.replace(/^我們/, "你們").replace(/^我(想要|想|要|打算|決定|試著|試試看|試試|先|就|會)?/, "你");
    t = t.replace(/我/g, "你");
    if (!/^你/.test(t)) t = "你" + t;
    return t;
  }
  /* 你做了什麼：用玩家自己的話，說話就引出來，動作就改成「你……」 */
  function beat(cfg, resText){
    var raw = String(cfg.input || "").replace(/^自由行動：/, "").trim().replace(/[。．.!！…\s]+$/, "");
    if (!raw || raw.length > 40) return "";
    if (String(resText || "").indexOf(raw) >= 0) return "";
    var head = String(resText || "").slice(0, 24);
    if (speechLike(raw, cfg)){
      var st = stanceOf(cfg), pool = SAY[st] || SAY.any;
      var verb = pool.filter(function(v){ return head.indexOf(v.slice(1, 3)) < 0; })[0] || pool[0];
      var q = /[？?]$/.test(raw) ? raw : raw + "。";
      return verb + "：「" + q + "」";
    }
    var a = toAction(raw);
    /* 結果第一句已經在寫同一個動作，就不重複 */
    if (head.indexOf(a.slice(1, 4)) >= 0) return "";
    return a + "。";
  }
  /* 結果太短（一句話就結束）：補一句當下的反應，不動到任何人的去留 */
  var AFTER = {
    ok:["你鬆了一口氣，手心還留著一點汗。", "四周安靜下來，只剩霧貼著地面慢慢流動。", "這件事算是過去了，你把它記在心裡。"],
    fail:["你咬了咬牙，把剛才的狼狽吞了回去。", "風從背後吹過來，帶著一點涼意，像在提醒你別大意。", "你站在原地緩了一口氣，心裡記下這次的教訓。"],
    away:["你沒有回頭。霧很快把剛才那一幕蓋住了。", "你把這件事留在身後，腳下沒有停。"]
  };
  function sentences(t){ return (String(t || "").match(/[^。！？]+[。！？」]*/g) || []).filter(function(x){ return x.replace(/[」\s]/g, "").length > 1; }).length; }
  function tail(cfg, outcome, text){
    if (sentences(text) >= 2 && String(text).length >= 40) return "";
    var ok = outcome === "success" || outcome === "crit";
    var away = /^disengage|cold-farewell/.test(cfg.verdictRoute || "") || cfg.intent === "flee" || cfg.intent === "leave";
    var pool = away ? AFTER.away : (ok ? AFTER.ok : AFTER.fail);
    return pool[((S && S.turnsUsed) || 0) % pool.length];
  }
  function apply(text, p){
    var t = String(text || "");
    if (p.beat && t.indexOf(p.beat) < 0) t = p.beat + t;
    var tl = tail(p.cfg, p.outcome, t);
    if (tl && t.indexOf(tl) < 0) t += tl;
    return t;
  }
  /* 規則層的結果在這裡補齊；接了說書人時，先等說書人寫，說書人沒寫成才由這裡補 */
  function ensure(resText, cfg, outcome){
    try {
      if (!S || !cfg || S.mode === "tavern" && !cfg.input) return resText;
      var p = { beat:beat(cfg, resText), cfg:cfg, outcome:outcome };
      if (typeof Teller === "object" && Teller.on){ S._narrPend = p; return resText; }
      S._narrPend = null;
      return apply(resText, p);
    } catch (e){ return resText; }
  }
  return { ensure:ensure, apply:apply, beat:beat, sentences:sentences };
})();

(function(){
  if (typeof Teller !== "object") return;
  /* 說書人：按鈕選項也請它說（沒有打字時，用選項的文字當旅人的行動） */
  var tn = Teller.narrate;
  Teller.narrate = function(entry, core, coreIdx, cfg, outcome, deltas, invBefore){
    var pend = S ? S._narrPend : null;
    if (S) S._narrPend = null;
    var c = cfg;
    if (cfg && !cfg.input && cfg.label) c = Object.assign({}, cfg, { input:String(cfg.label).replace(/^自由行動：/, "") });
    if (S && entry) S._lastResIdx = S.story.indexOf(entry);
    tn.call(this, entry, core, coreIdx, c, outcome, deltas, invBefore);
    if (!pend) return;
    if (this.isPending(entry)) entry._narrPend = pend;
    else { entry.t = Narration.apply(entry.t, pend); }
  };
  var un = Teller._unpend;
  Teller._unpend = function(e){
    un.call(this, e);
    if (!e) return;
    /* 等說書人的回覆寫進去之後再收尾（回覆的處理在同一個回呼裡，晚一拍執行） */
    setTimeout(function(){
      try {
        if (e._narrPend){
          var p = e._narrPend; delete e._narrPend;
          if (!e.told) e.t = Narration.apply(e.t, p);
          else { var tl = Narration.apply("", { cfg:p.cfg, outcome:p.outcome }); if (Narration.sentences(e.t) < 2 && tl) e.t += tl; }
        }
        if (!S || S.phase === "ended") return;
        renderAll();
        if (e._scene && S.phase === "event" && !S.awaiting && !S.busy) renderEventChoices();
        releaseHold();
        saveGame();
      } catch (err){}
    }, 0);
  };
  /* 開場改寫：說書人寫好之前，開場只顯示「正在成形」，行動卡也先等著，不先給一版再換掉 */
  var ts = Teller.scene;
  Teller.scene = function(ev, entry){
    if (entry){
      entry._scene = true;
      try {
        /* 上一幕旅人做的最後一件事（這一幕開始之後才記下的不算） */
        var prev = null, from = S._scenePrevIdx || 0;
        for (var i = S.log.length - 1; i >= from; i--){ if (S.log[i].type === "check" && S.log[i].special !== "guardian"){ prev = S.log[i]; break; } }
        S._scenePrevIdx = S.log.length;
        S._scenePrev = prev ? { event:prev.event || "", action:String(prev.input || prev.action || "").replace(/^自由行動：/, "").slice(0, 40),
          result:String(lastShownResult() || prev.resultText || "").slice(-160) } : null;
      } catch (e){ S._scenePrev = null; }
    }
    var r = ts.apply(this, arguments);
    /* 開場已經交給說書人：先把畫面換成「正在成形」，行動卡等文字出來再給 */
    if (entry && this.isPending(entry)){
      var redraw = function(){
        try { if (Teller.isPending(entry) && S && S.phase === "event"){ renderAll(); renderEventChoices(); } } catch (e){}
      };
      redraw(); setTimeout(redraw, 0);
    }
    return r;
  };
  var tp = Teller._post;
  Teller._post = function(kind, body, ms){
    if (kind === "scene" && body && body.event && S && S._scenePrev) body.event.previous = S._scenePrev;
    return tp.apply(this, arguments);
  };
})();

/* 上一幕最後顯示給旅人看的結果（說書人改寫過就用改寫後的） */
function lastShownResult(){
  try {
    var e = S && S.story ? S.story[S._lastResIdx] : null;
    if (e && e.k === "res" && !(typeof Teller === "object" && Teller.isPending(e))) return e.t;
  } catch (err){}
  return "";
}
/* 說書人還在寫的段落：故事與對話框都只顯示「正在成形」 */
var PENDING_TEXT = "霧裡的回聲正在成形……";
function pendingOpening(){
  if (!S || typeof Teller !== "object" || !Teller._pending || !Teller._pending.length) return null;
  for (var i = S.story.length - 1; i >= 0; i--){
    var e = S.story[i];
    if (e.k === "h") break;
    if (e._scene && Teller.isPending(e)) return e;
  }
  return null;
}
(function(){
  var rs = renderStory;
  renderStory = function(){
    var swap = [];
    try {
      (S && S.story || []).forEach(function(e){ if (e.k === "n" && e._scene && Teller.isPending(e)){ swap.push([e, e.t]); e.t = PENDING_TEXT; } });
      return rs.apply(this, arguments);
    } finally { swap.forEach(function(x){ x[0].t = x[1]; }); }
  };
  if (typeof renderDialogue === "function"){
    var rd = renderDialogue;
    renderDialogue = function(){
      var swap = [];
      try {
        (S && S.story || []).forEach(function(e){ if (e.k === "n" && e._scene && Teller.isPending(e)){ swap.push([e, e.t]); e.t = PENDING_TEXT; } });
        return rd.apply(this, arguments);
      } finally { swap.forEach(function(x){ x[0].t = x[1]; }); }
    };
  }
  var rec = renderEventChoices;
  renderEventChoices = function(){
    if (pendingOpening()){
      var area = $("choices");
      if (area) area.innerHTML = '<p class="note pending-note">說書人正在鋪陳這一幕，文字出來後就能行動。</p>';
      return;
    }
    return rec.apply(this, arguments);
  };
  var hf = handleFree;
  handleFree = function(){
    if (S && S.phase === "event" && pendingOpening()){ toast("這一幕還在鋪陳，等文字出來再行動。"); return; }
    return hf.apply(this, arguments);
  };
})();

/* ---------- 一、下一步要自己按；說書人寫完結果前，「下一幕」先按不下去 ---------- */
function holdIfPending(){
  try {
    if (S) S._autoArmed = false;
    if (!S || !S.awaiting) return;
    var last = null;
    for (var i = S.story.length - 1; i >= 0; i--){ if (S.story[i].k === "res"){ last = S.story[i]; break; } if (S.story[i].k === "h") break; }
    if (!last || !Teller.isPending(last)) return;
    Array.prototype.forEach.call(($("choices") || document).querySelectorAll(".choice-btn"), function(b){
      if (!b.disabled){ b.disabled = true; b.setAttribute("data-hold", "1"); }
    });
  } catch (e){}
}
function releaseHold(){
  try {
    Array.prototype.forEach.call(document.querySelectorAll('.choice-btn[data-hold="1"]'), function(b){ b.disabled = false; b.removeAttribute("data-hold"); });
  } catch (e){}
}
(function(){
  var sc = showContinue;
  showContinue = function(){
    var r = sc.apply(this, arguments);
    holdIfPending();
    return r;
  };
})();

/* ---------- 四、沒接說書人：固定路線與節點 ---------- */
var Plot = (function(){
  var ROUTE = ["forest", "ruins", "city"];
  /* f：固定節點。r：留給連鎖事件（你先前的選擇會在這裡找上門），沒有連鎖時走預設的節點 */
  var NODES = [
    /* 低語森林：開場 */
    { skel:"act1", slot:"act" }, { skel:"comp_bard", slot:"f" }, { skel:"liar", slot:"f", npc:"rim" },
    { skel:"ambush", slot:"f" }, { skel:"campfire", slot:"sup" }, { skel:"hollow", slot:"f" },
    /* 遺忘遺跡：展開與轉折 */
    { skel:"act2", slot:"act" }, { skel:"armory", slot:"r" }, { skel:"faction", slot:"f", npc:"kain" },
    { skel:"hermit", slot:"sup" }, { skel:"echo", slot:"echo", npc:"nova" },
    /* 沉沒王城：收束 */
    { skel:"belltower", slot:"r" }, { skel:"crossroad", slot:"r" }, { skel:"campfire", slot:"sup" },
    { skel:"lostpack", slot:"r" }, { skel:"act3", slot:"act" }
  ];
  function wanted(){
    if (/[?&]plot=random/.test(location.search)) return false;
    if (/[?&]plot=fixed/.test(location.search)) return true;
    return !(typeof Teller === "object" && Teller.on);
  }
  function usable(){
    var ok = ROUTE.every(function(id){ return REGIONS.some(function(r){ return r.id === id; }); });
    return ok && NODES.every(function(n){ return typeof skelById === "function" && skelById(n.skel); });
  }
  function schedule(){
    return NODES.map(function(n){
      var sk = skelById(n.skel), npc = n.npc || null;
      if (!npc && sk.npc && sk.npc !== "any") npc = sk.npc;
      return { skel:n.skel, affix:null, npc:npc, slot:n.slot, kind:kindOf(n.skel) };
    });
  }
  return { ROUTE:ROUTE, wanted:wanted, usable:usable, schedule:schedule };
})();
(function(){
  var bs = buildSchedule;
  buildSchedule = function(rng, regions){
    try {
      if (Plot.wanted() && Plot.usable() && regions && regions.length >= 3){
        bs.apply(this, arguments);        /* 照常走一遍亂數，種子的其餘部分（天賦、異象）不受影響 */
        regions.splice(0, 3, Plot.ROUTE[0], Plot.ROUTE[1], Plot.ROUTE[2]);
        Plot._built = true;
        return Plot.schedule();
      }
    } catch (e){}
    Plot._built = false;
    return bs.apply(this, arguments);
  };
  var nr = newRun;
  newRun = function(seedStr, charInput, opts){
    Plot._built = false;
    var r = nr.apply(this, arguments);
    try {
      if (S && S.mode !== "tavern"){
        S.plot = Plot._built ? "fixed" : "open";
        S.log.push({ turn:0, type:"plot", plot:S.plot, route:S.regions.slice() });
        saveGame();
      }
    } catch (e){}
    return r;
  };
})();
