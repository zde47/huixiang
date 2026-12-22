/* 故事：幕間承接、敘事咬合與事實守門。 */


/* ---------- 「沒了結的事」找上門的是同一個人：名牌、人像、稱呼都跟著原本那個人；
   失敗時說「你們還會再碰上」只在真的排了重逢時才說，收束期不再排新的重逢 ---------- */
var REUNION_PROMISE = "這件事沒能了結。那人勉強朝你點了點頭，眼神裡卻有什麼暗了下去——你有種感覺，你們還會再碰上。";

var REUNION_QUIET = "這件事沒能了結。那人勉強朝你點了點頭，轉身走進霧裡，沒有再回頭。";

(function(){
  
  registerHookStage("queueChain", "story/bridge:queueChain#1", 39.000, function(next){
    return function(skel, foe, from, delay, npc){
    var r = next.apply(this, arguments);
    try {
      if (skel === "chain_amends" && S && S.phase === "event" && S.current && S.current.skel && S.current.skel.id === from){
        var c = null;
        S.chains.forEach(function(x){ if (x.skel === "chain_amends" && x.from === from) c = x; });
        if (c){
          if (World.stageOf(S.turnsUsed + 1) === "收束"){
            S.chains.splice(S.chains.indexOf(c), 1);
            S.log.push({ turn:S.turnsUsed, type:"pace", note:"no-new-reunion", skel:from });
          } else {
            var a = actorForState() || {};
            var label = String(a.label || ""), name = label.split(" · ")[0];
            var named = / · /.test(label) || !!a.npcId || /^comp:|^npc:/.test(a.identity || "");
            S._amendsWho = S._amendsWho || {};
            S._amendsWho[from] = { label:label, identity:a.identity || "lone", npcId:a.npcId || S.current.npcId || null };
            c.foe = named ? name + "。上回那件事，你們沒能了結" : "上回遇見的" + (name || "那個人") + "。那件事，你們沒能了結";
          }
        }
      }
    } catch (e){}
    return r;
  };
  });
  
  registerHookStage("afterResolution", "story/bridge:afterResolution#2", 39.001, function(next){
    return function(){
    var n0 = S && S.story ? S.story.length : 0;
    var r = next.apply(this, arguments);
    try {
      var e = S && S.log[S.log.length - 1], sid = e && e.skel;
      var queued = !!(sid && S.chains && S.chains.some(function(c){ return c.skel === "chain_amends" && c.from === sid; }));
      for (var i = S.story.length - 1; i >= Math.max(0, n0 - 2); i--){
        var s = S.story[i];
        if (s && s.k === "res" && typeof s.t === "string" && s.t.indexOf(REUNION_PROMISE) >= 0 && !queued)
          s.t = s.t.replace(REUNION_PROMISE, REUNION_QUIET);
      }
    } catch (err){}
    return r;
  };
  });
  /* 重逢那一幕：名牌與人像用原本那個人 */
  
  registerHookStage("actorForState", "story/bridge:actorForState#3", 39.002, function(next){
    return function(){
    var a = next.apply(this, arguments);
    try {
      if (S && S.phase === "event" && S.current && S.current.skel && S.current.skel.id === "chain_amends"){
        var from = null;
        for (var i = S.log.length - 1; i >= 0; i--){ if (S.log[i].type === "chain" && S.log[i].skel === "chain_amends"){ from = S.log[i].from; break; } }
        var who = from && S._amendsWho && S._amendsWho[from];
        if (who){
          var R = regionNow(), html = null, id = who.identity || "lone";
          html = ActorArt.fix(id, ActorArt.artKey(a.html), R.id, who.npcId);
          if (html){ a.html = html; a.key = (a.key || "") + "-who"; }
          if (who.label) a.label = who.label;
          a.identity = id;
        }
      }
    } catch (e){}
    return a;
  };
  });
})();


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
  var CHAIN_LURE = ["路邊有一串舊腳印，鞋紋你認得。", "霧裡飄來一點熟悉的氣味，路在前面拐了個彎。"];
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
      "這一區的路走得差不多了。剩下的那一條往深處去，碎片的光在霧裡一明一暗。"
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
  /* TellerPipeline 插槽：narrate 前調整 cfg.input 並收走 pend，
   * 敘事送出後再把 pend 套回（原 bridge 外層包裝拆 before/after） */
  var narrPendBridge = null;
  if (typeof TellerPipeline !== "undefined"){
    TellerPipeline.narrateBefore = function(teller, entry, core, coreIdx, cfg, outcome, deltas, invBefore){
      narrPendBridge = S ? S._narrPend : null;
      if (S) S._narrPend = null;
      var c = cfg;
      if (cfg && !cfg.input && cfg.label) c = Object.assign({}, cfg, { input:String(cfg.label).replace(/^自由行動：/, "") });
      if (S && entry) S._lastResIdx = S.story.indexOf(entry);
      return [entry, core, coreIdx, c, outcome, deltas, invBefore];
    };
    TellerPipeline.narrateAfter = function(teller, entry){
      var pend = narrPendBridge; narrPendBridge = null;
      if (!pend) return;
      if (teller.isPending(entry)) entry._narrPend = pend;
      else { entry.t = Narration.apply(entry.t, pend); }
    };
  }
  
  registerHookStage("Teller._unpend", "story/bridge:Teller._unpend#4", 39.003, function(next){
    return function(e){
    next.call(this, e);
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
  });
  /* 開場改寫：說書人寫好之前，開場只顯示「正在成形」，行動卡也先等著，不先給一版再換掉 */
  
  registerHookStage("Teller.scene", "story/bridge:Teller.scene#5", 39.004, function(next){
    return function(ev, entry){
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
    var r = next.apply(this, arguments);
    /* 開場已經交給說書人：先把畫面換成「正在成形」，行動卡等文字出來再給 */
    if (entry && this.isPending(entry)){
      var redraw = function(){
        try { if (Teller.isPending(entry) && S && S.phase === "event"){ renderAll(); renderEventChoices(); } } catch (e){}
      };
      redraw(); setTimeout(redraw, 0);
    }
    return r;
  };
  });
  /* TellerPipeline 插槽：基礎路徑送出前注入上一幕（BYOK 路徑不注入，與舊鏈一致） */
  if (typeof TellerPipeline !== "undefined") TellerPipeline.scenePrevInject = function(kind, body){
    if (kind === "scene" && body && body.event && S && S._scenePrev) body.event.previous = S._scenePrev;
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
  
  registerHookStage("renderStory", "story/bridge:renderStory#6", 39.005, function(next){
    return function(){
    var swap = [];
    try {
      (S && S.story || []).forEach(function(e){ if (e.k === "n" && e._scene && Teller.isPending(e)){ swap.push([e, e.t]); e.t = PENDING_TEXT; } });
      return next.apply(this, arguments);
    } finally { swap.forEach(function(x){ x[0].t = x[1]; }); }
  };
  });
  if (typeof renderDialogue === "function"){
    
    registerHookStage("renderDialogue", "story/bridge:renderDialogue#7", 39.006, function(next){
      return function(){
      var swap = [];
      try {
        (S && S.story || []).forEach(function(e){ if (e.k === "n" && e._scene && Teller.isPending(e)){ swap.push([e, e.t]); e.t = PENDING_TEXT; } });
        return next.apply(this, arguments);
      } finally { swap.forEach(function(x){ x[0].t = x[1]; }); }
    };
    });
  }
  
  registerHookStage("renderEventChoices", "story/bridge:renderEventChoices#8", 39.007, function(next){
    return function(){
    if (pendingOpening()){
      var area = $("choices");
      if (area) area.innerHTML = '<p class="note pending-note">說書人正在鋪陳這一幕，文字出來後就能行動。</p>';
      return;
    }
    return next.apply(this, arguments);
  };
  });
  
  registerHookStage("handleFree", "story/bridge:handleFree#9", 39.008, function(next){
    return function(){
    if (S && S.phase === "event" && pendingOpening()){ toast("這一幕還在鋪陳，等文字出來再行動。"); return; }
    return next.apply(this, arguments);
  };
  });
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
  
  registerHookStage("showContinue", "story/bridge:showContinue#10", 39.009, function(next){
    return function(){
    var r = next.apply(this, arguments);
    holdIfPending();
    return r;
  };
  });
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
  
  registerHookStage("buildSchedule", "story/bridge:buildSchedule#11", 39.010, function(next){
    return function(rng, regions){
    try {
      if (Plot.wanted() && Plot.usable() && regions && regions.length >= 3){
        next.apply(this, arguments);        /* 照常走一遍亂數，種子的其餘部分（天賦、異象）不受影響 */
        regions.splice(0, 3, Plot.ROUTE[0], Plot.ROUTE[1], Plot.ROUTE[2]);
        Plot._built = true;
        return Plot.schedule();
      }
    } catch (e){}
    Plot._built = false;
    return next.apply(this, arguments);
  };
  });
  
  registerHookStage("newRun", "story/bridge:newRun#12", 39.011, function(next){
    return function(seedStr, charInput, opts){
    Plot._built = false;
    var r = next.apply(this, arguments);
    try {
      if (S && S.mode !== "tavern"){
        S.plot = Plot._built ? "fixed" : "open";
        S.log.push({ turn:0, type:"plot", plot:S.plot, route:S.regions.slice() });
        saveGame();
      }
    } catch (e){}
    return r;
  };
  });
})();


/* 主線三幕的文字：不再預設「你拿著手記、讀過手記」 */
(function(){
  try {
    var a1 = skelById("act1"), a2 = skelById("act2"), a3 = skelById("act3");
    if (a1 && a1.options && a1.options[2]){
      a1.options[2].f = Object.assign({}, a1.options[2].f, { text:"霧什麼也沒回答，只有你的聲音被吞掉。手記還在你腳邊，封面上那枚記號被霧打得發亮。" });
      a1.gSuc = Object.assign({}, a1.gSuc, { text:"這本手記的事，你記在心裡了。" });
      a1.gFail = Object.assign({}, a1.gFail, { text:"霧把手記的墨跡泡得更開了。" });
    }
    if (a2 && a2.options && a2.options[1]){
      var old2 = a2.options[1].t, lab2 = "比對界碑上的筆跡和記號";
      a2.options[1].t = lab2;
      a2.options[1].s = Object.assign({}, a2.options[1].s, { text:"你把界碑上的筆跡一筆一筆對過去：同一個人在這裡停過，把自己的名字刻上去又刮掉。刮痕底下還看得出一半：那是{g3}的稱號。" });
      a2.options[1].f = Object.assign({}, a2.options[1].f, { text:"筆跡忽深忽淺，你只確定刻字的人在這裡停過很久，還刮掉過一個名字。" });
      a2.desc = String(a2.desc).replace("讀名字、比對筆跡", "讀名字、比對筆跡");
      (SUGGESTION_SETS.act2 || []).forEach(function(c){ if (c.text === old2) c.text = lab2; });
    }
    if (a3 && a3.options){
      var oldL = a3.options.map(function(o){ return o.t; });
      a3.options[0].t = "答應寫這一頁的人，把那個名字帶回家";
      a3.options[1].t = "拿封底的刮痕比對這一頁的簽名";
      a3.name = "被撕下的最後一頁"; a3.actorLabel = "被撕下的最後一頁";
      (SUGGESTION_SETS.act3 || []).forEach(function(c){ var k = oldL.indexOf(c.text); if (k >= 0) c.text = a3.options[k].t; });
      if (EVENT_HINTS.act3) EVENT_HINTS.act3 = "這一頁說，守在門前的就是寫下它的人。答應帶那個名字回家、拿封底的刮痕比對簽名，或燒掉這一頁。";
      if (LOGIC_KEYS.act3) LOGIC_KEYS.act3.strong = LOGIC_KEYS.act3.strong.concat(["寫這一頁的人","寫下它的人"]);
    }
    if (ACT_GUARDIAN_KEYS[3]) ACT_GUARDIAN_KEYS[3] = ACT_GUARDIAN_KEYS[3].concat(["寫這一頁的人","寫下它的人","被撕下的"]);
    /* 說謊的旅人不一定是男性；威脅失敗時對方是人，不是「它」 */
    var L = skelById("liar");
    if (L && L.options && L.options[0] && L.options[0].s)
      L.options[0].s = Object.assign({}, L.options[0].s, { text:String(L.options[0].s.text).replace("他只是想收", "{npcName}只是想收") });
    if (INTENT_FX && INTENT_FX.threaten && INTENT_FX.threaten.fPre) INTENT_FX.threaten.fPre = INTENT_FX.threaten.fPre.replace("激怒了它", "激怒了對方");
  } catch (err){ if (window.console) console.error(err); }
})();


/* {writer}：誰寫的這一頁，照你實際看過的東西說 */
(function(){
  
  registerHookStage("storyFill", "story/bridge:storyFill#13", 39.012, function(next){
    return function(t){
    var r = next.apply(this, arguments);
    return String(r).indexOf("{writer}") >= 0 ? String(r).replace(/\{writer\}/g, Facts.writer()) : r;
  };
  });
})();


/* 守護者對手記的那句話：照手記的實際下落說 */
(function(){
  
  registerHookStage("actGuardianLine", "story/bridge:actGuardianLine#14", 39.013, function(next){
    return function(){
    var i = S.regionIdx, a = S.acts[i + 1], g = regionNow().guardian;
    if (!a) return null;
    if (i === 0){
      var j = Facts.journal();
      if (j === "gone") return "「那本手記，你丟在路上了。」" + g + "說，「寫的人也從這裡走過，問過我同一個問題。你不想知道他問了什麼，那就自己回答。」";
      if (j === "left") return "「你從那本手記旁邊走過去了。」" + g + "說，「寫的人也從這裡走過。他留下的話，你沒有帶來。」";
      if (j === "unread" || j === "called") return "「你懷裡那本手記，你沒有翻開。」" + g + "說，「寫的人也從這裡走過，問過我同一個問題。」";
    }
    if (i === 2 && a.idx == null) return "「那一頁你讀過了。」" + g + "說，「讀完之後怎麼對待它，你沒有說，霧也就不替你說。」";
    return next.apply(this, arguments);
  };
  });
})();


/* 幕間銜接：碎片還沒拿到時不說「碎片在發燙」；沒看過那種字跡就不說「熟悉的字跡」；失憶的旅人認不得自己的房間 */
(function(){
  
  registerHookStage("Bridge.lure", "story/bridge:Bridge.lure#15", 39.014, function(next){
    return function(ev){
    var id = ev && ev.skel ? ev.skel.id : "";
    if (S && S.mode !== "tavern"){
      if (id === "act3" && !Facts.knowsHand()) return "石縫裡有一角紙片在風裡抖，像有人特意把它留在這裡。";
      if (id === "rift" && Facts.amnesia()) return "空氣裡忽然有一股不屬於這裡的味道，像舊書。你說不上來在哪聞過，腳卻先停了下來。";
      if (id === "act2" && Facts.journal() === "gone") return "路邊有一塊被人特意擺正的石頭，上面刻著你掌心那枚記號。";
    }
    return next.apply(this, arguments);
  };
  });
  registerHookStage("Bridge.toGuardian", "story/bridge:Bridge.toGuardian#16", 39.015, function(next){
    return function(R){
    var r = next.apply(this, arguments);
    if (S && !S.shards && /背包裡的碎片從剛才就一直在發燙/.test(r))
      r = "你身上還沒有碎片，可越往" + R.name + "深處走，掌心那枚記號越燙，像在回應深處的什麼。你順著它走，路越來越窄，兩旁的岔路一條一條消失。";
    return r;
  };
  });
})();


/* 上一幕的後果：照實際的去留寫（誰跑了、誰被晾在身後、手記在哪） */
(function(){
  
  registerHookStage("rememberScene", "story/bridge:rememberScene#17", 39.016, function(next){
    return function(cfg, outcome){
    next.apply(this, arguments);
    try {
      var ok = outcome === "success" || outcome === "crit";
      var eff = ok ? cfg.sEff : cfg.fEff;
      S._lastScene.route = cfg.verdictRoute || (cfg.verdict && cfg.verdict.route) || null;
      S._lastScene.intent = cfg.intent || null;
      S._lastScene.option = cfg.verdict ? cfg.verdict.option : null;
      S._lastScene.fled = /(趁亂跑|嚇跑|跑了|溜了|逃走了|一溜煙)/.test(String((eff && eff.text) || ""));
    } catch (err){}
  };
  });
  
  registerHookStage("prevConsequence", "story/bridge:prevConsequence#18", 39.017, function(next){
    return function(prev, nextNpcId, R){
    try {
      if (prev && !(prev.npcId && nextNpcId && prev.npcId === nextNpcId)){
        var away = /^disengage|cold-farewell/.test(prev.route || "");
        if (prev.npcId === "rim" && prev.skelId !== "merchant"){
          var settled = prev.skelId === "chain_liar3" && (prev.outcome === "success" || prev.outcome === "crit");
          if (prev.fled) return (S.party && S.party.length) ? "莉姆早就跑得不見人影，連腳印都被霧抹平了。" : "莉姆早就跑得不見人影，霧裡只剩你一個人的腳步聲。";
          if (!settled) return away ? "你沒再理會莉姆。走出好一段路，身後也沒有人追上來。"
                                   : "莉姆的身影在身後縮成一個小點，很快被霧蓋住了。";
        }
        if (prev.npcId === "nova" && (away || prev.intent === "flee"))
          return "你沒有回頭。諾瓦的殘影在身後散成細塵，那句沒說完的話也一起散了。";
        if (prev.fled && prev.npcId && NPCS[prev.npcId]) return NPCS[prev.npcId].name + "趁亂溜走了，你沒有追。霧很快把那條路蓋住。";
        if (prev.skelId === "act1"){
          var j = Facts.journal();
          if (j === "gone") return "被你毀掉的手記留在身後，霧很快把它蓋住了。";
          if (j === "left") return "那本手記被你留在原地，你沒有回頭。";
          if (j === "unread" || j === "called") return "那本沒翻開的手記壓在懷裡，比看起來還要沉。";
        }
      }
    } catch (err){}
    return next.apply(this, arguments);
  };
  });
})();


/* 連鎖：下一次見面時對方記得的是你實際做的事 */
(function(){
  if (typeof CHAIN_NEXT !== "object") return;
  CHAIN_NEXT.liar = function(ok, idx, e){
    queueChain("chain_liar2", Facts.liarFoe(ok, idx, e), "liar", 3, e.npcId);
  };
  CHAIN_NEXT.echo = function(ok, idx, e){
    var r = (e && e.verdict && e.verdict.route) || "";
    var foe = /^disengage|cold-farewell/.test(r) ? "上次你轉身走開，把諾瓦留在了霧裡。" : (e && e.intent === "promise") ? (ok ? "上次你答應過諾瓦，到了門前不會停。" : "上次你對諾瓦許的話，他沒有接。") : (ok ? (idx === 0 ? "上次諾瓦指給你的那條路，你一直記著。" : "上次那段話，諾瓦說到一半就散了。") : "上次霧太濃，諾瓦的話你只聽清幾個詞。");
    queueChain("chain_echo2", foe, "echo", 2, "nova");
  };
})();


/* 失敗後的餘波：只有真的還有人留在原地時才寫「那人……」；已經寫得夠多就不再補 */
function failAfterLine(e, person, curText){
  try {
    var r = (e && e.verdict && e.verdict.route) || "";
    if (/^disengage|cold-farewell|trust|journal-destroy|joke/.test(r) || e.intent === "flee") return "";
    if (typeof Narration === "object" && Narration.sentences(curText) >= 3) return "";
    var echoLike = e.npcId === "nova" || e.skel === "echo" || /^chain_echo/.test(e.skel || "");
    var pool = echoLike ? ["殘影沒有怪你，只是又淡了一點。", "那句話停在半空，霧慢慢把它收了回去。"]
      : person ? ["這件事沒能了結。對方勉強朝你點了點頭，眼神卻暗了下去——你有種感覺，你們還會再碰上。",
                  "這件事沒能了結。你走開時回頭看了一眼，那邊的人還站在原地。",
                  "事情沒有照你想的走。你拍掉手上的灰，沒再多說。"]
               : ["你把這裡的樣子記在心裡。也許走遠一點，就會想通剛才漏了什麼。",
                  "霧沒有給你第二次機會。你拍掉身上的灰，把這份不甘心一起帶上路。",
                  "你在原地多站了一會兒，才讓自己把腳步挪開。"];
    S._failAfterN = (S._failAfterN || 0) + 1;
    return pool[(S._failAfterN + String(e.skel || "").length) % pool.length];
  } catch (err){ return ""; }
}


/* 被毀掉的手記、相信說謊的人：這兩種做法以前會被硬塞進別的選項 */
(function(){
  var TRUST = /(信你|相信你|跟你走|走你說的|照你說的走|聽你的|帶路吧|帶我走)/;
  /* VerdictPipeline 插槽，順序鍵 39（guard 之內）；回傳 null 交給 routeCore */
  VerdictPipeline.routeBridge = function(sk, intentId, text, parse){
    try {
      if (sk && S && S.mode !== "tavern"){
        if (sk.id === "act1" && Facts.destroyed(text)){
          var tx = String(text || "");
          var t1 = "你沒有翻開它。" + (/(燒|火)/.test(tx) ? "手記在火裡捲起邊，封面上那枚記號被燒成一團黑。"
                 : /撕/.test(tx) ? "紙頁在你手裡撕成碎片，落進泥裡，封面上那枚記號也跟著碎了。"
                 : /(丟|扔|拋)/.test(tx) && !/(劈|砍|踩|踢)/.test(tx) ? "手記落進霧裡，連落地的聲音都沒有。"
                 : "手記在你手下散成一團濕紙，封面上那枚記號被泥水蓋住了。") + "四周的霧靜了一瞬，又照常流動。";
          return { attr:null, dc:0, sEff:{ text:t1 }, fEff:{ text:t1 }, label:sk.name + " · 毀掉手記", optionIdx:null, verdictRoute:"journal-destroy" };
        }
        /* 玩笑話裡說要做的事不是真的去做：不擲骰、不照關鍵字套進場景選項 */
        if (parse && (parse._understood || []).indexOf("joke") >= 0){
          var tj = "你說完自己先笑了。笑聲在霧裡散開，肩膀跟著鬆了一點。";
          return { attr:null, dc:0, sEff:{ text:tj }, fEff:{ text:tj }, label:sk.name + " · 說笑", optionIdx:null, verdictRoute:"joke" };
        }
        if (sk.id === "liar" && TRUST.test(String(text || "")) && !IntentParser._negated(String(text), String(text).search(TRUST))){
          var o0 = sk.options[0] || {};
          return { attr:"感", dc:12,
            sEff:{ gold:-5, att:1, text:"你跟著{npcName}走進一條窄路。近路是真的，走到盡頭時，{npcName}攤開手：「引路費，五枚就好。」你付了錢，省下了半天腳程。" },
            fEff:o0.f || { hp:-7, text:"你信了對方的話，走進一條死路。" },
            label:"相信對方，走那條近路", optionIdx:null, verdictRoute:"trust" };
        }
      }
    } catch (err){}
    return null;
  };
})();


/* 「不講價」不是講價 */
(function(){
  var RAW = BARGAIN_RE;
  BARGAIN_RE = { source:RAW.source, test:function(t){
    var s = String(t || ""), re = new RegExp(RAW.source, "g"), m;
    while ((m = re.exec(s)) !== null){
      var before = s.slice(Math.max(0, m.index - 2), m.index);
      if (!/(不|別|沒|免)$/.test(before) && !IntentParser._negated(s, m.index)) return true;
    }
    return false;
  } };
})();


/* 推理的認定：說出關鍵事實並下了判斷（「是假的」「是同一個人」）就算，不必非要「因為／所以」 */
(function(){
  var ASSERT = /(是假的|假的|偽造|騙|說謊|同一個|不對|對不上|矛盾|破綻|顯然|明顯|分明|一定是|其實|根本|原來|才是|就是|挑撥|看穿|發現|注意到|看出|察覺|讀到|：|——)/;
  var JUDGE = /(是假的|假的|偽造|騙|說謊|不對|對不上|矛盾|畫錯|錯了|挑撥)/;
  /* JudgePipeline 插槽，順序鍵 39（guard 結構後判定之內） */
  JudgePipeline.judgeBridgeAssert = function(r, text, skelId, regionId){
    if (r.pass) return r;
    try {
      var t = String(text || "");
      (SUGGESTION_SETS[skelId] || []).forEach(function(c){
        var f = (typeof fillSuggestion === "function" && S) ? fillSuggestion(c.text) : c.text;
        if (f && t.indexOf(f) >= 0) t = t.split(f).join(" ");
      });
      t = t.trim();
      var hits = function(list){ return (list || []).filter(function(k){ var at = t.indexOf(k); return at >= 0 && !IntentParser._negated(t, at); }); };
      var reasoning = /(因為|所以|因此|代表|說明|證明|也就是說|既然|可見|這表示|意味著|卻|可是|但是|明明)/.test(t);
      var conclusion = /(所以|因此|我會|我決定|應該|代表|說明|拆穿|識破|揭穿|點破)/.test(t);
      var assert = ASSERT.test(t);
      if (skelId === "guardian"){
        var ev = hits(GUARDIAN_LOGIC[regionId] || []);
        if (ev.length && assert && t.length >= 10) return { pass:true, reason:"evidence+assert", hits:ev };
        if (S && S.acts && Facts.canCite(S.regionIdx)){
          var ah = hits(ACT_GUARDIAN_KEYS[S.regionIdx + 1] || []);
          if (ah.length && (assert || reasoning) && t.length >= 10) return { pass:true, reason:"act-evidence", hits:ah };
        }
        return r;
      }
      var keys = LOGIC_KEYS[skelId];
      if (!keys) return r;
      var strong = hits(keys.strong), weak = hits(keys.weak);
      if (strong.length && (reasoning || conclusion || assert) && t.length >= 10) return { pass:true, reason:"keyword+assert", hits:strong.concat(weak) };
      if (weak.length >= 3 && JUDGE.test(t) && t.length >= 10) return { pass:true, reason:"weak+judgement", hits:weak };
    } catch (err){}
    return r;
  };
})();


/* 不是商人那一幕時，莉姆不再用賣貨的口氣回答 */
/* 同一個 NPC 在不同事件裡扮演不同角色：台詞、稱號、回答都跟著這一幕的角色走（莉姆在「說謊的旅人」裡不是貨攤主人） */
var NpcRole = (function(){
  var ROLES = {
    rim:{ liar:{ title:"路口的說客",
      lines:{ low:["「不信就算了。霧裡迷了路，可別說我沒提醒你。」","「你這眼神，像在查帳。放心，我今天不收錢——大概。」"],
              mid:["「近路就在那邊，走不走隨你，我只是好心。」","「靴子乾？我走得快，水沒來得及沾上。」","「信我一次，你能省下半天腳程。」"],
              high:["「好吧，跟你說句實話：那條路我也只走過一半。」","「你看得出我在說謊，還願意聽我說完。這種人不多。」"] },
      answers:["莉姆眨眨眼：「這問題問得好，可惜我現在只想知道你要不要走那條近路。」",
               "莉姆把帳本往懷裡一收：「知道的我都說了。剩下的，你自己看。」",
               "莉姆笑了笑，沒有正面回答：「霧裡的事，問一個人是不夠的。」"],
      off:/(貨單|有貨|藥水有貨|價格|付不起|要不要看看別的|童叟無欺|看貨|天平|錢袋|做生意|賒)/ } }
  };
  function roleOf(npcId){
    if (!S || !S.current || !S.current.skel || !ROLES[npcId]) return null;
    var sid = String(S.current.skel.id || ""), base = /liar/.test(sid) ? "liar" : (/merchant/.test(sid) ? "merchant" : sid);
    return ROLES[npcId][base] || null;
  }
  
  registerHookStage("npcLineFor", "story/bridge:npcLineFor#19", 39.018, function(next){
    return function(id){
    var r = roleOf(id);
    if (!r) return next.apply(this, arguments);
    var arr = r.lines[attTier(S.attitudes[id])] || r.lines.mid;
    var n = (S._npcLineCount && S._npcLineCount[id]) || 0;
    return arr[n % arr.length];
  };
  });
  if (typeof Teller === "object" && Teller.persona){
    
    registerHookStage("Teller.persona", "story/bridge:Teller.persona#20", 39.019, function(next){
      return function(npcId){
      var out = next.apply(this, arguments), r = roleOf(npcId);
      if (r && out){ out.title = r.title; out.samples = r.lines.mid.slice(0, 3); }
      return out;
    };
    });
  }
  
  registerHookStage("npcAnswer", "story/bridge:npcAnswer#21", 39.020, function(next){
    return function(text, npcId){
    var a = next.apply(this, arguments), r = roleOf(npcId);
    try {
      if (r && r.off.test(a)){
        S._roleAnsN = (S._roleAnsN || 0) + 1;
        a = r.answers[S._roleAnsN % r.answers.length];
      }
    } catch (err){}
    return a;
  };
  });
  /* 所有寫進故事的 NPC 台詞都經過 pushStory：在這裡統一換掉不屬於這個角色的稱號與台詞 */
  
  registerHookStage("pushStory", "story/bridge:pushStory#22", 39.021, function(next){
    return function(k, t, opts){
    try {
      if (S && S.current && S.current.npcId && opts && opts.who){
        var id = S.current.npcId, r = roleOf(id), n = NPCS[id];
        if (r && n && opts.who.indexOf(n.name + " · ") === 0){
          opts = Object.assign({}, opts, { who:n.name + " · " + r.title });
          if (k === "npc" && r.off.test(String(t))){ S._roleAnsN = (S._roleAnsN || 0) + 1; t = r.answers[S._roleAnsN % r.answers.length]; }
        }
      }
    } catch (err){}
    return next.call(this, k, t, opts);
  };
  });
  return { roleOf:roleOf };
})();


/* 對不在身邊的同伴做事（「盛一碗遞給洛恩」）：先說清楚人不在 */
(function(){
  
  var DIRECT = /(給|跟|和|與|陪|對|幫|替|向|叫|喊|找|讓|請|遞|交給|帶)\s*$/;
  registerHookStage("CompanionTalk.handle", "story/bridge:CompanionTalk.handle#23", 39.022, function(next){
    return function(text, parse){
    try {
      if (S && !S.busy && S.mode !== "tavern" && ["event","guardian","interlude"].indexOf(S.phase) >= 0){
        var t = String(text || ""), st = World.state();
        var here = S.current && S.current.skel ? COMP_EVENT[S.current.skel.id] : null;
        var miss = null;
        Object.keys(COMPANIONS).forEach(function(id){
          if (miss || id === here || st.partyIds.indexOf(id) >= 0) return;
          var n = COMPANIONS[id].name, i = t.indexOf(n);
          if (i > 0 && DIRECT.test(t.slice(Math.max(0, i - 3), i))) miss = id;
        });
        if (miss){
          pushStory("me", t); pushStory("n", CompanionTalk.absentLine(miss, st));
          S.log.push({ turn:S.turnsUsed + 1, type:"companion-absent", who:miss, input:t });
          renderAll(); saveGame(); return true;
        }
      }
    } catch (err){}
    return next.apply(this, arguments);
  };
  });
})();

/* 自創權柄：寫了幾點、哪個屬性、付出什麼代價，就照寫的算（仍受等級上限） */
(function(){
  
  var WORDS = [["力",/力量/],["敏",/敏捷/],["智",/智力|智慧/],["魅",/魅力/],["感",/感知/]];
  registerHookStage("SkillEvaluator.evaluate", "story/bridge:SkillEvaluator.evaluate#24", 39.023, function(next){
    return function(name, desc, level){
    var v = next.apply(this, arguments);
    try {
      var text = String(name || "") + " " + String(desc || "");
      var named = [];
      WORDS.forEach(function(w){ var m = w[1].exec(text); if (m && !IntentParser._negated(text, m.index)) named.push([w[0], m.index]); });
      named.sort(function(a, b){ return a[1] - b[1]; });
      named = named.map(function(x){ return x[0]; });
      if (named.length === 1){ v.attr = named[0]; v.attrs = null; }
      else if (named.length >= 2){ v.attr = named[0]; v.attrs = named.slice(0, 2); }
      var pm = /[+＋]\s*(\d+)/.exec(text);
      if (pm){
        var want = Number(pm[1]);
        v.requested = Math.max(v.requested, want);
        v.bonus = Math.max(1, Math.min(v.maxBonus, want) - (v.attrs ? 1 : 0));
        v.over = want > v.maxBonus || v.over;
      }
      var hp = /(消耗|扣|失去|付出|代價)[^0-9０-９]{0,4}(\d+)\s*(點)?\s*(HP|hp|生命|血)/.exec(text) || /(HP|hp|生命|血)\s*[-－]\s*(\d+)/.exec(text);
      if (hp){
        var n = Number(hp[2]);
        if (n > 0) v.debuff = "使用後 HP -" + n + "（自訂代價）";
      }
    } catch (err){}
    return v;
  };
  });
})();

/* 裁定報告：條目不編號，標題加粗 */
function authRow(r){
  var s = String(r).replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/, ""), i = s.indexOf("：");
  if (i > 0 && i <= 10) return "<b>" + esc(s.slice(0, i)) + "</b>：" + esc(s.slice(i + 1));
  return esc(s);
}

/* 回大廳：大廳裡有「接著走這一趟路」，試煉之門會先提醒正在進行的一趟 */
(function(){
  function hasSave(){ try { return !!StorageAdapter.get(SAVE_KEY); } catch (e){ return false; } }
  function resumeBtn(){
    var h = $("hall-home"); if (!h) return null;
    var b = $("btn-hall-resume");
    if (!b){
      b = document.createElement("button");
      b.type = "button"; b.id = "btn-hall-resume"; b.className = "hall-resume";
      b.innerHTML = '<span class="hr-k">接著走這一趟路</span><span class="hr-sub"></span>';
      var gate = $("btn-trial-gate");
      if (gate && gate.parentNode === h) h.insertBefore(b, gate); else h.insertBefore(b, h.firstChild);
      b.addEventListener("click", function(){
        if (!loadGame()){ toast("這一趟路的紀錄讀不出來，只能重新開始。"); refreshPrevNote(); showHallHome(); }
      });
    }
    return b;
  }
  
  registerHookStage("showHallHome", "story/bridge:showHallHome#25", 39.024, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      var b = resumeBtn(), on = hasSave();
      if (b){
        b.hidden = !on;
        if (on){
          var info = "";
          try { var sv = JSON.parse(StorageAdapter.get(SAVE_KEY)); if (sv && sv.charName) info = sv.charName + " · 第 " + ((sv.turnsUsed || 0) + 1) + " 幕"; } catch (e){}
          b.querySelector(".hr-sub").textContent = info;
        }
      }
      var g = $("btn-trial-gate");
      if (g){ g.removeAttribute("data-confirm"); var p = g.querySelector(".tg-plain"); if (p) p.textContent = on ? "重新開始一趟" : "開始冒險"; }
    } catch (err){}
    return r;
  };
  });
  try {
    var gate = $("btn-trial-gate");
    if (gate) gate.addEventListener("click", function(e){
      if (!hasSave() || gate.getAttribute("data-confirm")) return;
      e.stopImmediatePropagation(); e.preventDefault();
      gate.setAttribute("data-confirm", "1");
      var p = gate.querySelector(".tg-plain"); if (p) p.textContent = "再按一次：放下這一趟，重新開始";
      toast("你還有一趟路沒走完。重新開始的話，那一趟和帶進去的道具都不會留下。");
      setTimeout(function(){ if (gate.getAttribute("data-confirm")){ gate.removeAttribute("data-confirm"); if (p) p.textContent = "重新開始一趟"; } }, 5000);
    }, true);
  } catch (err){}
})();


/* ---------- 成因四：接了說書人時，規則層不再前攔後補 ---------- */
function extraIntentLine(list){
  list = (list || []).filter(function(v){ return typeof v === "string" && v.trim().length >= 2; });
  if (!list.length) return "";
  var x = list.join("、");
  var pool = ["至於" + x + "，眼前沒有空檔，只能先擱著。",
              "你還想" + x + "，可眼前的事沒給你空檔。",
              x + "的念頭閃過一下，眼前的事卻先把你拽住了。"];
  S._extraN = (S._extraN || 0) + 1;
  return pool[S._extraN % pool.length];
}

function guessWrongLine(cfg, resText){
  var g = regionNow().guardian, t = String(resText || "");
  var shook = /搖頭/.test(t), knocked = AFTERMATH_RE.test(t);
  var said = cfg._guessWrongRegion ? "「那是別片土地的帳。」" : "那不是" + g + "要的答案。";
  var head = shook ? "" : (cfg._guessWrongRegion ? g + "緩緩搖頭：" : g + "緩緩搖頭。");
  return head + said + (knocked ? "" : "威壓把你震退，胸口悶痛。");
}

/* 一段結果裡，「被震退、喘氣、站穩」這類後果只寫一次：已經寫過，就不再接另一條收尾 */
var AFTERMATH_RE = /(震退|退開|退回|站穩|站直|喘氣|喘著氣|扶著膝蓋|摔)/;

function aftermathOnce(text, add){
  add = String(add || "");
  if (!add) return "";
  return (AFTERMATH_RE.test(String(text || "")) && AFTERMATH_RE.test(add)) ? "" : add;
}


/* ---------- 成因五：行動句的文法 ---------- */
(function(){
  if (typeof Narration !== "object") return;
  var SAY = {
    hostile:["你壓低聲音", "你冷冷地說"], threaten:["你壓低聲音", "你往前逼近一步"],
    mock:["你嗤笑一聲", "你挑起眉"], dismiss:["你連頭都沒抬", "你不耐煩地揮手"],
    decline:["你擺了擺手", "你搖搖頭"], warm:["你放軟了語氣", "你點點頭"],
    accept:["你點點頭", "你想了想"], any:["你開口", "你清了清喉嚨", "你看著對方"]
  };
  var SHORT = /^(算了|不用|不要|不了|好|好啊|好的|行|可以|沒問題|走吧|謝謝|謝了|嗯|對|是|不是|才不要|免了|滾|走開|喂|嘿)/;
  var PROMISE = /^我(保證|承諾|發誓|答應你|一定會|會)/;
  function stanceOf(cfg){
    var v = cfg.verdict || {}, p = cfg.parse || {};
    return v.stance || p.stance || (cfg.intent === "threaten" ? "threaten" : "");
  }
  function who(){
    try {
      if (S.phase === "guardian") return regionNow().guardian;
      if (S.current && S.current.npcId && NPCS[S.current.npcId]) return NPCS[S.current.npcId].name;
    } catch (e){}
    return "對方";
  }
  /* 敘述部分：原句的「你」是對方，「我」是旅人 */
  function narrate(s){
    var o = who();
    s = String(s).replace(/[你妳您]/g, "\u0001").replace(/我/g, "你").replace(/\u0001/g, o);
    if (!/^你/.test(s)) s = "你" + s;
    return s;
  }
  function verbFor(cfg, head, raw){
    if (/[？?]$/.test(raw)) return "你問";
    var pool = SAY[stanceOf(cfg)] || SAY.any;
    return pool.filter(function(v){ return head.indexOf(v.slice(1, 3)) < 0; })[0] || pool[0];
  }
  function beat(cfg, resText){
    var raw = String(cfg.input || "").replace(/^自由行動：/, "").trim().replace(/^[…\.。，、\s]+/, "").replace(/[。．.!！…\s]+$/, "");
    if (!raw || raw.length > 60) return "";
    if (String(resText || "").indexOf(raw) >= 0) return "";
    var head = String(resText || "").slice(0, 24);
    var end = /[？?！!]$/.test(raw) ? "" : "。";
    var qi = raw.search(/[「『]/), ci = raw.indexOf("：");
    /* 有引號或冒號：前面是動作，後面是說出口的話 */
    if (qi > 0 || ci > 0){
      var cut = qi > 0 && (ci < 0 || qi < ci) ? qi : ci;
      var act = raw.slice(0, cut).replace(/[：，\s]+$/, ""), said = raw.slice(cut).replace(/^[：\s]+/, "");
      if (!/^[「『]/.test(said)) said = "「" + said.replace(/^[…\.\s]+/, "") + (/[？?！!。]$/.test(said) ? "" : "。") + "」";
      if (/^我/.test(act) || act.length <= 12) return narrate(act) + "：" + said;
    }
    if (/^我/.test(raw)){
      if (PROMISE.test(raw)) return "你承諾：「" + raw + end + "」";
      var a = narrate(raw);
      if (head.indexOf(a.slice(1, 4)) >= 0) return "";
      return a + end;
    }
    if (/^我們/.test(raw)) return narrate(raw) + end;
    /* 點選的做法（牌面文字）是動作，不是說出口的話 */
    var isCard = false;
    try { isCard = typeof isSuggestionText === "function" && isSuggestionText(raw); } catch (e){}
    /* 牌面文字是旅人自己的口吻：牌上的「你」就是旅人，不能換成對方的名字 */
    if (isCard){
      var c = String(raw).replace(/我/g, "你");
      return (/^你/.test(c) ? c : "你" + c) + end;
    }
    if (/^(用|以|把|將|先|再|跟|和|向|對|替|幫|往|朝)/.test(raw) && !/[你妳您？?]/.test(raw)) return narrate(raw) + end;
    /* 不是「我……」開頭：是說出口的話，或是你指出的事 */
    var spoken = /[你妳您]|喂|嘿/.test(raw) || SHORT.test(raw) || /[？?]$/.test(raw) || raw.length <= 6;
    if (spoken) return verbFor(cfg, head, raw) + "：「" + raw + end + "」";
    return "你指出：「" + raw + end + "」";
  }
  var AFTER = {
    ok:["你鬆了一口氣，手心還留著一點汗。", "四周安靜下來，只剩霧貼著地面慢慢流動。", "這件事算是過去了，你把它記在心裡。", "你把呼吸放慢，等心跳跟上腳步。"],
    fail:["你咬了咬牙，把剛才的狼狽吞了回去。", "風從背後吹過來，帶著一點涼意，像在提醒你別大意。", "你站在原地緩了一口氣，心裡記下這次的教訓。", "你甩了甩發麻的手，沒讓自己停太久。"],
    away:["你沒有回頭。霧很快把剛才那一幕蓋住了。", "你把這件事留在身後，腳下沒有停。", "身後安靜下來，你也沒再多想。"]
  };
  function tail(cfg, outcome, text){
    if (Narration.sentences(text) >= 2 && String(text).length >= 40) return "";
    var ok = outcome === "success" || outcome === "crit";
    var away = /^disengage|cold-farewell/.test(cfg.verdictRoute || "") || cfg.intent === "flee" || cfg.intent === "leave";
    var pool = away ? AFTER.away : (ok ? AFTER.ok : AFTER.fail);
    if (typeof afterLine === "function") return afterLine(away ? "away" : (ok ? "ok" : "fail"));
    S._afterN = (S._afterN || 0) + 1;
    return pool[S._afterN % pool.length];
  }
  function apply(text, p){
    var t = String(text || "");
    if (p.beat && t.indexOf(p.beat) < 0) t = p.beat + t;
    var tl = tail(p.cfg, p.outcome, t);
    if (tl && t.indexOf(tl) < 0) t += tl;
    return t;
  }
  function ensure(resText, cfg, outcome){
    try {
      if (!S || !cfg || S.mode === "tavern" && !cfg.input) return resText;
      var p = { beat:beat(cfg, resText), cfg:cfg, outcome:outcome };
      if (typeof Teller === "object" && Teller.on){ S._narrPend = p; return resText; }
      S._narrPend = null;
      return apply(resText, p);
    } catch (e){ return resText; }
  }
  Narration.beat = beat; Narration.apply = apply; Narration.ensure = ensure;
})();


/* ---------- 成因六：不佔幕的行動（守護者前的每一次嘗試）也讓冷卻往前走 ---------- */
(function(){
  
  registerHookStage("afterResolution", "story/bridge:afterResolution#26", 39.025, function(next){
    return function(special, outcome){
    try {
      var e = S && S.log ? S.log[S.log.length - 1] : null;
      if (e && e.type === "check" && !e._cdTick && S.skills && S.mode !== "tavern"){
        e._cdTick = true;
        var adj = e.pipeline && e.pipeline.adjudication, used = adj && adj.skill_used;
        if (adj && adj.no_turn){
          S.skills.forEach(function(sk){
            if (!sk || (used && (used === sk.name || used === sk.id))) return;
            if ((sk.cdUntil || 0) > S.turnsUsed) sk.cdUntil -= 1;
          });
        }
      }
    } catch (err){}
    return next.apply(this, arguments);
  };
  });
})();


/* ---------- 不屬於共同成因：抽屜、狀態列、版面 ---------- */
(function(){
  try {
    var d = $("drawer"), b = $("drawer-backdrop");
    if (b && b.parentNode !== document.body) document.body.appendChild(b);
    if (d && d.parentNode !== document.body) document.body.appendChild(d);
  } catch (err){}
  
  
  
  
})();


/* 圖說標籤（「藥婆的小屋」「又遇見的人」）是畫面說明，不是人的稱呼：要稱呼人時，取出屋主或改說「那個人」 */
function personRef(n){
  n = String(n || "");
  var m = /^(.{1,5}?)的(小屋|爐火|攤子|攤位|帳篷|營地|鋪子|店|船|渡船|爐子)$/.exec(n);
  if (m) return m[1];
  if (/^(又|被你|找上門|送信)?.{0,4}的人$/.test(n) && !/^(討債|送信)的人$/.test(n)) return "那個人";
  if (/攤$/.test(n)) return n.replace(/攤$/, "");
  return n;
}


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
