/* 故事核心：事件排程、連鎖、守護者與結局身分的事實層。 */

var CN_NUM = ["零","一","兩","三","四","五","六","七","八","九","十"];

function cnNum(n){ return n <= 10 ? CN_NUM[n] : String(n); }

STORY_SKELS.forEach(function(e){
  var sk = { id:e.id, name:e.name, desc:e.d, actorLabel:e.al, extra:true, story:true,
    options:e.o.map(function(o, i){ return { t:o[0], attr:o[1], dc:o[2], s:o[3], f:o[4], fear:(e.kind === "fight" && i === 1) }; }),
    gSuc:e.gs, gFail:e.gf };
  if (e.chain) sk.chain = true;
  if (e.act) sk.act = e.act;
  SKELETONS.push(sk);
  STORY_IDS[e.id] = 1;
  EVENT_KIND[e.id] = e.kind;
  if (e.d2) EVENT_DESC2[e.id] = e.d2;
  EVENT_HINTS[e.id] = e.h;
  SUGGESTION_SETS[e.id] = e.g.map(function(g){ return { tag:g[0], text:g[1] }; });
  INTENT_OPTION_MAP[e.id] = e.m;
  TEXT_ROUTES[e.id] = e.r;
  EVENT_ACTOR[e.id] = e.a;
  if (e.lk) LOGIC_KEYS[e.id] = e.lk;
  if (e.danger) DANGER_EVENTS[e.id] = 1;
  if (e.key) KEY_EVENTS[e.id] = 1;
  if (e.x) EXTRA_EXIT[e.id] = e.x;
  EVENT_NAME_SKEL[e.name] = e.id;
});

(function(){
  
  registerHookStage("fillText", "story/core:fillText#1", 31.000, function(next){
    return function(tpl, ev){ return next(storyFill(tpl), ev); };
  });
  
  registerHookStage("fillSuggestion", "story/core:fillSuggestion#2", 31.001, function(next){
    return function(text){ return next(storyFill(text)); };
  });
})();


/* ---------- 行程：16 幕分三段（5+5+6），第 5/10/15 幕為個人夢魘三階段，每段一處補給、低機率出現渡口 ---------- */
buildSchedule = function(rng, regions){
  regions = regions || [];
  var sizes = [5,5,6], used = {}, out = [], liarNpc = "lin";
  /* 渡口代筆攤屬於低機率填充事件，不必每輪必遇；若出現，不會緊鄰重複 */
  var ferryReg1 = rng.next() < 0.45 ? rng.int(2) : -1;
  var ferryReg2 = rng.next() < 0.30 ? 2 : -1;
  var echoRegion = 1 + rng.int(2);
  function eligible(kind, rid, prev){
    return SKELETONS.filter(function(sk){
      if (kindOf(sk.id) !== kind || sk.chain || sk.act || sk.quest || SUPPLY_SKELS[sk.id] || sk.id === "echo" || sk.id === "ferry") return false;
      if (sk.region && sk.region !== rid) return false;
      if (COMP_EVENT[sk.id] && used[sk.id]) return false; /* 同一位夥伴只出現一次 */
      return sk.id !== prev;
    });
  }
  for (var r = 0; r < 3; r++){
    var rid = regions[r], slots = [], prev = out.length ? out[out.length - 1].skel : null;
    var wantFerry = (r === ferryReg1 || r === ferryReg2) && skelById("ferry");
    var wantEcho = (r === echoRegion) && skelById("echo");
    var nRandom = sizes[r] - 1 - (ACTS_ON ? 1 : 0) - (wantEcho ? 1 : 0) - (wantFerry ? 1 : 0);
    if (nRandom < 1) nRandom = 1;
    for (var k = 0; k < nRandom; k++){
      var kind, cands, fresh;
      for (var tries = 0; tries < 6; tries++){
        kind = pickKind(rng);
        cands = eligible(kind, rid, prev);
        fresh = cands.filter(function(sk){ return !used[sk.id]; });
        if (fresh.length) break;
      }
      if (!cands.length){ kind = "explore"; cands = eligible("explore", rid, prev); fresh = cands.filter(function(sk){ return !used[sk.id]; }); }
      var sk = rng.pick(fresh.length ? fresh : cands);
      used[sk.id] = (used[sk.id] || 0) + 1;
      slots.push({ skel:sk.id, slot:"r", kind:kind });
      prev = sk.id;
    }
    var supCands = ["campfire","merchant","hermit"].filter(function(id){ return !used[id]; });
    var sup = rng.pick(supCands.length ? supCands : ["campfire","merchant","hermit"]);
    used[sup] = (used[sup] || 0) + 1;
    slots.splice(Math.floor(rng.next() * (slots.length + 1)), 0, { skel:sup, slot:"sup", kind:kindOf(sup) });
    if (wantEcho) slots.splice(Math.floor(rng.next() * (slots.length + 1)), 0, { skel:"echo", slot:"echo", kind:"puzzle" });
    if (wantFerry) slots.splice(Math.floor(rng.next() * (slots.length + 1)), 0, { skel:"ferry", slot:"ferry", kind:"explore" });
    /* 補齊或裁切到固定段長（留 1 格給本段收束點 act） */
    var targetBeforeAct = sizes[r] - (ACTS_ON ? 1 : 0);
    while (slots.length > targetBeforeAct) slots.pop();
    while (slots.length < targetBeforeAct){
      var fillCands = eligible("explore", rid, prev);
      var fsk = rng.pick(fillCands.length ? fillCands : [skelById("lostpack")]);
      slots.push({ skel:fsk.id, slot:"r", kind:kindOf(fsk.id) });
    }
    /* 個人夢魘三階段：第 5 幕（index 4）= act1、第 10 幕（index 9）= act2、第 15 幕（index 14）= act3 */
    if (ACTS_ON){
      var actEntry = { skel:"act" + (r + 1), slot:"act", kind:"act" };
      if (r === 2) slots.splice(Math.min(4, slots.length), 0, actEntry);
      else slots.push(actEntry);
    }
    /* 同一件事不要緊貼著出現兩次 */
    for (var i = 1; i < slots.length; i++){
      if (slots[i].skel === slots[i - 1].skel && i + 1 < slots.length && !skelById(slots[i].skel).act && !skelById(slots[i + 1].skel).act){
        var t = slots[i]; slots[i] = slots[i + 1]; slots[i + 1] = t;
      }
    }
    out = out.concat(slots);
  }
  return out.map(function(e){
    var sk = skelById(e.skel), affix = null, affixPool = AFFIX_POOLS[e.skel];
    if (affixPool && rng.next() < 0.6) affix = rng.pick(affixPool);
    var npc = null;
    if (sk.npc === "any") npc = liarNpc; else if (sk.npc) npc = sk.npc;
    return { skel:e.skel, affix:affix, npc:npc, slot:e.slot, kind:e.kind };
  });
};

/* 段末分岔選了新的地區後，把該段原本抽到別區限定的骨架換成符合新地區的事件 */
function adaptScheduleForRegion(segIdx, newRegionId){
  if (!S || !S.schedule || S.mode === "tavern") return;
  var counts = S.regionCounts || [5,5,6];
  var start = 0;
  for (var i = 0; i < segIdx; i++) start += counts[i] || 5;
  var end = start + (counts[segIdx] || 5);
  var used = {};
  S.schedule.forEach(function(e){ if (e && e.skel) used[e.skel] = 1; });
  for (var idx = start; idx < end && idx < S.schedule.length; idx++){
    var entry = S.schedule[idx];
    if (!entry) continue;
    var sk = skelById(entry.skel);
    if (sk && sk.region && sk.region !== newRegionId){
      var pool = SKELETONS.filter(function(cand){
        if (cand.chain || cand.act || cand.quest || SUPPLY_SKELS[cand.id] || cand.id === "ferry" || cand.id === "echo") return false;
        if (cand.region && cand.region !== newRegionId) return false;
        return !used[cand.id];
      });
      var regSpecific = pool.filter(function(cand){ return cand.region === newRegionId; });
      var pick = regSpecific[0] || pool[0] || skelById("lostpack");
      if (pick){
        used[pick.id] = 1;
        S.schedule[idx] = { skel:pick.id, affix:null, npc:pick.npc && pick.npc !== "any" ? pick.npc : null, slot:entry.slot, kind:kindOf(pick.id) };
      }
    }
  }
}


/* ---------- 事件開場：連鎖事件替換隨機格；標出型態 ---------- */
(function(){
  
  registerHookStage("presentEvent", "story/core:presentEvent#3", 31.002, function(next){
    return function(){
    storyState();
    var entry = S.schedule[S.schedIdx];
    if (S.mode !== "tavern" && entry && entry.slot === "r" && S.chains.length){
      for (var i = 0; i < S.chains.length; i++){
        if (S.turnsUsed >= S.chains[i].at){
          var c = S.chains.splice(i, 1)[0];
          S._chainFoe = c.foe || null;
          S.schedule[S.schedIdx] = { skel:c.skel, affix:null, npc:c.npc || null, slot:"chain", kind:kindOf(c.skel) };
          S.log.push({ turn:S.turnsUsed + 1, type:"chain", skel:c.skel, from:c.from || null });
          break;
        }
      }
    }
    var cur = S.schedule[S.schedIdx];
    next.apply(this, arguments);
    if (S.mode === "tavern" || !cur) return;
    /* 受傷時遊戲會把補給事件提前；以實際端上來的事件為準 */
    var sid = S.current && S.current.skel ? S.current.skel.id : cur.skel;
    var kind = sid === cur.skel ? (cur.kind || kindOf(sid)) : kindOf(sid);
    if (!(sid === cur.skel && cur.slot === "sup") && !SUPPLY_SKELS[sid] && kind && KIND_NAME[kind]){
      for (var j = S.story.length - 1; j >= 0; j--){
        if (S.story[j].k === "h"){
          S.story[j].t = String(S.story[j].t).replace(/^(第 \d+ 幕 · )/, "$1" + KIND_NAME[kind] + " · ");
          break;
        }
      }
    }
    /* 名聲只有人聽得懂；每片土地最多提一次 */
    if (kind === "fight" && S.notoriety >= 3 && HUMAN_FOE[sid] && S._notorietyRegion !== S.regionIdx){
      S._notorietyRegion = S.regionIdx;
      pushStory("n", sid === "chain_revenge" ? "他們盯著你口袋裡的物資，你的名字在旅人之間已經不是第一次出現。"
                                             : "領頭的那個先打量了你一眼。你的名聲在霧裡傳得比你走得快——有人怕你，也有人想試試你。");
    }
    /* 回響卡〈未接來電〉：每座地區第一次遇見魘前提前預警並給予 +2 洞察 */
    if (S.echoCard === "missed_call" && (kind === "fight" || sid === "ambush" || sid === "wolves" || sid === "revenant")){
      S.echoCardUsed = S.echoCardUsed || {};
      S.echoCardUsed.warnedRegions = S.echoCardUsed.warnedRegions || {};
      if (!S.echoCardUsed.warnedRegions[S.regionIdx]){
        S.echoCardUsed.warnedRegions[S.regionIdx] = true;
        S.flags = S.flags || {}; S.flags.insight = true;
        pushStory("n", "口袋裡沒訊號的手機忽然震動了一下，螢幕閃過一則未接來電——你搶先察覺到白霧裡的異動（本次行動判定 +2）。");
      }
    }
    /* 渡口代筆攤：每次造訪最多丟 2 個細微異狀，不劇透江萊身分 */
    if (sid === "ferry"){
      S.ferryVisits = (S.ferryVisits || 0) + 1;
      S.ferryAnomaliesShown = S.ferryAnomaliesShown || [];
      S.metNpc = S.metNpc || {};
      S.metNpc.jianglai = true; S.metNpc.xiaoman = true;
      try { codexUnlock("npcs", "jianglai"); codexUnlock("npcs", "xiaoman"); } catch (err){}
      var ANOMALY_POOL = [
        ["only_ferry_rains", "你回頭看了一眼來路——十步之外的地面全是乾的，整片白霧裡似乎只有渡口這塊在下著細雨。"],
        ["same_people_line", "攤前排隊等寫信的幾個人看著有點眼熟，像是來來回回永遠只有這幾張面孔。"],
        ["no_write_return", "前面有人想請小滿在信尾補一句「我會回來」，小滿停筆搖了搖頭：「這句不寫。寫了也送不到。」"],
        ["no_nightmares_here", "屋簷外安靜得異乎尋常，一路纏著你的壓迫感和魘的動靜，到了渡口邊竟全不敢靠近。"]
      ];
      var unseen = ANOMALY_POOL.filter(function(a){ return S.ferryAnomaliesShown.indexOf(a[0]) < 0; });
      var picked = (unseen.length ? unseen : ANOMALY_POOL).slice(0, 2);
      var addLines = picked.map(function(a){
        if (S.ferryAnomaliesShown.indexOf(a[0]) < 0) S.ferryAnomaliesShown.push(a[0]);
        return a[1];
      }).join("");
      if (addLines){
        for (var fn = S.story.length - 1; fn >= 0; fn--){
          if (S.story[fn].k === "h") break;
          if (S.story[fn].k === "n"){
            if (S.story[fn].t.indexOf(picked[0][1].slice(0, 10)) < 0) S.story[fn].t += addLines;
            break;
          }
        }
      }
    }
    renderAll(); saveGame();
  };
  });
  
  registerHookStage("eventDc", "story/core:eventDc#4", 31.003, function(next){
    return function(opt){
    var dc = next(opt);
    storyState();
    if (opt && opt.fear && S.notoriety >= 3 && dc > 0) dc = Math.max(8, dc - 2);
    return dc;
  };
  });
  
  registerHookStage("actorForState", "story/core:actorForState#5", 31.004, function(next){
    return function(){
    var a = next.apply(this, arguments);
    if (S && S.phase === "event" && S.current && S.current.skel && STORY_IDS[S.current.skel.id] && S.current.skel.actorLabel)
      a.label = S.current.skel.actorLabel;
    return a;
  };
  });
})();

(function(){
  
  registerHookStage("loadCodex", "story/core:loadCodex#6", 31.005, function(next){
    return function(){ return codexNorm(next.apply(this, arguments)); };
  });
})();

Object.keys(NO_ROLL_OPTS).forEach(function(id){
  var sk = skelById(id); if (!sk || !sk.options) return;
  NO_ROLL_OPTS[id].forEach(function(i){ if (sk.options[i]){ sk.options[i].attr = null; sk.options[i].dc = 0; } });
});

Object.keys(FLEE_LEAVE).forEach(function(id){ if (INTENT_OPTION_MAP[id]) delete INTENT_OPTION_MAP[id].flee; });

(function(){
  
  registerHookStage("outcomeForIntent", "story/core:outcomeForIntent#7", 31.006, function(next){
    return function(sk, intentId, text){
    if (intentId === "flee" && sk && FLEE_LEAVE[sk.id]) return leaveOutcome(sk);
    return next.apply(this, arguments);
  };
  });
})();

(function(){
  
  registerHookStage("chooseOption", "story/core:chooseOption#8", 31.007, function(next){
    return function(idx){
    var ev = S.current, sk = ev && ev.skel, opt = sk && sk.options && sk.options[idx];
    if (sk && sk.id === "chain_revenge" && idx === 1){ handleYield("把搜刮來的東西還一部分", { intents:[{ id:"yield" }], intent:"yield" }); return; }
    if (opt && !opt.attr){
      var why = cantAfford(sk, opt);
      if (why){ refuseNoTurn(why, null, opt.t); return; }
    }
    return next.apply(this, arguments);
  };
  });
})();

(function(){
  
  registerHookStage("checkModeText", "story/core:checkModeText#9", 31.008, function(next){
    return function(skelId){
    if (typeof TAVERN_SKELS !== "undefined" && TAVERN_SKELS[skelId])
      return "酒館委託：交付、承諾、打聽、分東西免判定；討價還價、動手這類關鍵行動需要判定，寫出推理（證據＋結論）可直接通過。";
    var t = next.apply(this, arguments);
    return YIELD_HINT[skelId] ? t + YIELD_HINT[skelId] : t;
  };
  });
  
  registerHookStage("suggestionMeta", "story/core:suggestionMeta#10", 31.009, function(next){
    return function(text, card){
    if (card && card.meta) return card.meta;
    try {
      if (S.phase === "event" && S.current && S.current.skel){
        var p = IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
        var k = yieldKind(text, p), yo = k ? yieldOutcome(S.current.skel, k, text) : null;
        if (yo && (yo.s || (yo.opt != null && !(S.current.skel.options[yo.opt] || {}).attr)))
          return "<b>免判定</b> · 照對方的要求付出代價";
      }
    } catch (e){}
    return next.apply(this, arguments);
  };
  });
})();

/* 規則判讀補漏：「給琪可一點錢」「吃點東西」這類說法 */
(function(){
  /* IntentPipeline 插槽，順序鍵 31（guard 之內） */
  IntentPipeline.parseStoryYield = function(out, text){
    try {
      var t = String(text || "");
      if (out && !out.intent && !out.cheat && !out.modern && !out.item && !out.rest && !/[？?]\s*$/.test(t)){
        var m = YIELD_RE.exec(t);
        var ex = EXACT_INTENT[t.replace(/[\s，。！!～~…]+$/g, "")];
        if (ex){
          out.intent = ex; out.unknown = false; out.question = false; out.intents = [{ id:ex, idx:0, word:t }];
          INTENTS.forEach(function(it){ if (it.id === ex){ out.attr = it.attr; out.echo = out.echo || it.echo || null; } });
        } else if (m && !IntentParser._negated(t, m.index) && !YIELD_BLOCK.test(t)){
          out.intent = "yield"; out.attr = "魅"; out.unknown = false; out.question = false;
          out.intents = [{ id:"yield", idx:m.index, word:m[0] }];
        } else if (/(吃東西|吃點東西|吃乾糧|吃飯|填飽肚子|填肚子)/.test(t) && !IntentParser._negated(t, t.search(/吃|填/))){
          out.rest = true; out.unknown = false; out.question = false;
        }
      }
      if (out && out.question && /^(告訴|跟(他|她|牠|它|你|妳|江萊|小滿|林姐)說|對(他|她|牠|它|你|妳|江萊|小滿|林姐)說|回答(他|她|你|妳)|答覆)/.test(t) && !/[？?嗎呢]\s*$/.test(t)){
        out.question = false;
      }
    } catch (e){}
    return out;
  };
})();

/* 舊存檔：進行中的事件改用新的規則 */
(function(){
  
  registerHookStage("loadGame", "story/core:loadGame#11", 31.010, function(next){
    return function(){
    var ok = next.apply(this, arguments);
    try {
      if (ok && S && S.current && S.current.skel && !S.current.guardian){
        var fresh = skelById(S.current.skel.id);
        if (fresh && fresh.options) S.current.skel = fresh;
      }
    } catch (e){}
    return ok;
  };
  });
})();

(function(){
  
  registerHookStage("saveGame", "story/core:saveGame#12", 31.011, function(next){
    return function(){
    try { codexSeeItems(); } catch (err){}
    return next.apply(this, arguments);
  };
  });
  
  registerHookStage("storyAfterCheck", "story/core:storyAfterCheck#13", 31.012, function(next){
    return function(special, outcome){
    var e = S && S.log[S.log.length - 1];
    var fresh = e && e.type === "check" && !e._story && S.mode !== "tavern" && !special;
    next.apply(this, arguments);
    if (fresh) try { codexSeeCheck(e); } catch (err){}
  };
  });
  
  registerHookStage("codexProgress", "story/core:codexProgress#14", 31.013, function(next){
    return function(c){
    c = codexNorm(c || loadCodex());
    var p = next(c);
    var extra = [[c.items, codexItemList()], [c.foes, codexFoeList()], [c.sides, codexSideList()]];
    extra.forEach(function(x){
      p.total += x[1].length;
      p.got += x[1].filter(function(it){ return x[0][typeof it === "string" ? it : it.id]; }).length;
    });
    return p;
  };
  });
  
  registerHookStage("codexHtml", "story/core:codexHtml#15", 31.014, function(next){
    return function(){
    var c = loadCodex(), h = next.apply(this, arguments);
    function cat(title, list, got){
      var n = list.filter(function(it){ return got[it.id]; }).length;
      return '<div class="codex-cat">' + title + '<span class="prog">' + n + " / " + list.length + '</span></div><div class="codex-grid">' +
        list.map(function(it){ return codexCard(!!got[it.id], it.art, it.name, it.desc); }).join("") + "</div>";
    }
    var items = codexItemList().map(function(n){
      return { id:n, name:n, desc:(ITEMS[n].desc || "").replace(/^被動：|^使用：/, ""), art:'<span class="codex-icon">' + itemIcon(n) + "</span>" };
    });
    h += cat("道具", items, c.items) + cat("霧中之敵", codexFoeList(), c.foes) + cat("路上的事", codexSideList(), c.sides);
    return h;
  };
  });
})();

(function(){
  
  registerHookStage("queueChain", "story/core:queueChain#16", 31.015, function(next){
    return function(skel, foe, from, delay, npc){
    var n = S.chains.length;
    next.apply(this, arguments);
    if (S.chains.length > n && npc) S.chains[S.chains.length - 1].npc = npc;
  };
  });
  
  registerHookStage("storyAfterCheck", "story/core:storyAfterCheck#17", 31.016, function(next){
    return function(special, outcome){
    var e = S && S.log[S.log.length - 1];
    var fresh = e && e.type === "check" && !e._story && S.mode !== "tavern";
    next.apply(this, arguments);
    if (!fresh || !e.skel || !CHAIN_NEXT[e.skel] || special) return;
    var ok = outcome === "success" || outcome === "crit";
    try { CHAIN_NEXT[e.skel](ok, optionIndexOf(skelById(e.skel), e), e); } catch (err){ if (window.console) console.error(err); }
  };
  });
})();

/* 說謊者、陣營開場多給一個看得見的破綻：說得出來就能用推理免擲骰 */
(function(){
  var L = skelById("liar"), F = skelById("faction");
  if (L && L.desc.indexOf("鞋底") < 0) L.desc += "對方說自己剛涉過雨巷抄近路過來，可帆布鞋鞋底乾乾淨淨，連一點水漬都沒有。";
  if (F && F.desc.indexOf("第三個方向") < 0) F.desc += "一邊說物資箱昨夜被人撬開搬走，另一邊卻說昨夜根本沒人靠近；地上的推車輪印是新的，往第三個方向去了。";
  if (EVENT_DESC2.liar && EVENT_DESC2.liar.indexOf("積水") < 0) EVENT_DESC2.liar += "這次對方說巷口那邊積水很深得繞遠路，可風裡一點潮濕水氣都沒有。";
  LOGIC_KEYS.liar.strong = LOGIC_KEYS.liar.strong.concat(["鞋底是乾的","鞋底乾的","靴子是乾的","靴子乾的","沒涉水","沒有水漬","沒走過","沒有走過","沒有積水"]);
  LOGIC_KEYS.faction.strong = LOGIC_KEYS.faction.strong.concat(["第三個方向","推車輪印","車轍","第三方","另有其人"]);
  EVENT_HINTS.liar = "對方的眼神比話先飄開。看出話裡哪裡說不通，就直接說出來——想通了，就不必碰運氣。";
  EVENT_HINTS.faction = "兩批人都繃緊了神經。雙方說詞哪裡對不上，說出來就能找到挑撥的人——想通了，就不必碰運氣。";
})();

(function(){
  
  registerHookStage("afterResolution", "story/core:afterResolution#18", 31.017, function(next){
    return function(special, outcome){
    try {
      /* 個人夢魘（act1/act2/act3）與渡口代筆記憶收集：只認玩家親口說出的細節，亂打視為霧聽不清楚 */
      if (S && S.mode !== "tavern" && !special){
        var lastE = S.log && S.log[S.log.length - 1];
        if (lastE && lastE.type === "check" && !lastE._memCaptured &&
            (lastE.skel === "act1" || lastE.skel === "act2" || lastE.skel === "act3" || lastE.skel === "ferry")){
          lastE._memCaptured = true;
          S.nightmareMemory = S.nightmareMemory || { who:"", place:"", object:"", details:[], answered:0, foggy:0 };
          var rawIn = String(lastE.input || "").replace(/^自由行動：/, "").trim();
          var isCard = typeof isSuggestionText === "function" && isSuggestionText(rawIn);
          if (/想不起來|不知道|忘了|不記得|不清楚/.test(rawIn) || (lastE.skel === "act1" && optionIndexOf(skelById("act1"), lastE) === 2) ||
              (lastE.skel === "act2" && optionIndexOf(skelById("act2"), lastE) === 2)){
            S.nightmareMemory.foggy = (S.nightmareMemory.foggy || 0) + 1;
          } else if (rawIn && !isCard){
            var clean = rawIn.replace(/[\s，。！？、：；「」『』（）…~～!?,.:;]+/g, "");
            var gibberish = clean.length < 2 || /^(.)\1+$/.test(clean) || /^[a-zA-Z0-9]+$/.test(clean);
            if (gibberish){
              for (var mi = S.story.length - 1; mi >= 0 && mi >= S.story.length - 6; mi--){
                if (S.story[mi].k === "res"){
                  if (S.story[mi].t.indexOf("霧聽不清楚") < 0)
                    S.story[mi].t += "霧聽不清楚你的話，只好照原本模糊的樣子繼續演下去。";
                  break;
                }
              }
            } else {
              var clipped = rawIn.slice(0, 36);
              if (S.nightmareMemory.details.indexOf(clipped) < 0){
                S.nightmareMemory.details.push(clipped);
                if (S.nightmareMemory.details.length > 6) S.nightmareMemory.details = S.nightmareMemory.details.slice(-6);
              }
              S.nightmareMemory.answered = (S.nightmareMemory.answered || 0) + 1;
            }
          }
        }
      }
      storyAfterCheck(special, outcome);
    } catch (err){ if (window.console) console.error(err); }
    return next.apply(this, arguments);
  };
  });
  
  registerHookStage("showContinue", "story/core:showContinue#19", 31.018, function(next){
    return function(){
    storyState();
    if (S._spoils && S.phase === "event"){
      S.awaiting = true;
      var sp = S._spoils;
      renderChoices([
        { label:"放過" + sp.foe, note:HUMAN_FOE[sp.skel] ? "放走的人，也許哪天會回來。" : ((SPOIL_TEXT[sp.skel] || {}).note || "讓對方退回霧裡。"), fn:function(){ if (!S.busy) takeSpoils(true); } },
        { label:"翻找殘留物資", note:"零錢 +12。名聲會更響——怕你的人會更多，記恨你的人也是。", fn:function(){ if (!S.busy) takeSpoils(false); } }
      ]);
      return;
    }
    return next.apply(this, arguments);
  };
  });
})();


/* ---------- 判定加值：夥伴、手記線索 ---------- */
(function(){
  
  registerHookStage("bonusBreakdown", "story/core:bonusBreakdown#20", 31.019, function(next){
    return function(attr, guardian, ctx){
    var r = next.apply(this, arguments);
    if (!S || S.mode === "tavern") return r;
    storyState();
    var fight = S.phase === "event" && S.current && S.current.skel && kindOf(S.current.skel.id) === "fight";
    S.party.forEach(function(p){
      var C = COMPANIONS[p.id], v = 0;
      if (C.attr === attr) v += 2;
      if (fight && C.fight) v += C.fight;
      if (v){ r.parts.push(["同行〈" + C.name + "〉", v]); r.total += v; }
    });
    var clue42 = guardian ? Facts.clue(S.regionIdx) : null;
    if (clue42){ r.parts.push([clue42, 2]); r.total += 2; }
    return r;
  };
  });
})();

(function(){
  
  registerHookStage("presentGuardian", "story/core:presentGuardian#21", 31.020, function(next){
    return function(){
    storyState();
    var first = !S.guardianIntro;
    next.apply(this, arguments);
    if (first && S.mode !== "tavern"){
      var R = regionNow();
      if (S.echoCard === "left_first" && R && R.bossClue){
        pushStory("n", "〈先走的人〉的直覺讓你一眼看清這隻魘的弱點所在：" + R.bossClue + "。");
      }
      var line = actGuardianLine();
      if (line){
        pushStory("npc", line, { who:R.guardian });
      }
      renderAll(); saveGame();
    }
  };
  });
  /* JudgePipeline 插槽，順序鍵 31（guard 結構後判定之內） */
  JudgePipeline.judgeStoryAct = function(r, text, skelId, regionId){
    if (skelId !== "guardian" || r.pass || !S || !S.acts) return r;
    var a = S.acts[S.regionIdx + 1];
    if (!a || !Facts.canCite(S.regionIdx)) return r;
    var t = String(text || "");
    var hit = (ACT_GUARDIAN_KEYS[S.regionIdx + 1] || []).filter(function(k){ var at = t.indexOf(k); return at >= 0 && !IntentParser._negated(t, at); });
    var reason = /(因為|所以|因此|代表|說明|證明|也就是說|既然|可見|這表示|意味著|我會|我承諾|我決定|我選擇|我答應|我回答|應該)/.test(t);
    if (hit.length && reason && t.length >= 10) return { pass:true, reason:"act-evidence", hits:hit };
    return r;
  };
  
  registerHookStage("renderGuardianChoices", "story/core:renderGuardianChoices#22", 31.021, function(next){
    return function(){
    next.apply(this, arguments);
    if (!S || S.mode === "tavern") return;
    storyState();
    var area = $("choices"); if (!area) return;
    var R = regionNow();
    function addBtn(html, dis, fn){
      var b = document.createElement("button");
      b.className = "choice-btn"; b.type = "button"; b.style.gridColumn = "1/-1";
      b.innerHTML = html; if (dis) b.disabled = true;
      b.addEventListener("click", function(){ if (!S.busy && !dis) fn(); });
      /* 放在「逃：轉身撤退」之前 */
      var anchor = null;
      Array.prototype.forEach.call(area.querySelectorAll(".choice-btn"), function(x){ if (!anchor && /撤退|逃/.test(x.textContent)) anchor = x; });
      area.insertBefore(b, anchor);
      return b;
    }
    var ans = addBtn("<span>看穿 · 直接點破這隻魘的執念（不擲骰）</span><span class=\"note\">用這座地區的線索" + Facts.clueNote(S.regionIdx) + "說出它卡在哪一件事裡。</span>", false, function(){
      var inp = $("free-input"); if (inp){ inp.value = "我看穿了，這隻魘卡在："; inp.focus({ preventScroll:true }); }
    });
    var goldOk = S.gold >= GUARDIAN_TRADE_GOLD;
    addBtn("<span>以物換路：交出 " + GUARDIAN_TRADE_GOLD + " 塊零錢繞過這隻魘（不擲骰）</span><span class=\"note\">" +
      (goldOk ? "交出帶在身上的東西，能安穩穿過，但會留下代價。" : "零錢不夠（現有 " + S.gold + " 塊）。") + "</span>", !goldOk, function(){ tradeGuardian("gold"); });
    S.party.forEach(function(p){
      var C = COMPANIONS[p.id];
      addBtn("<span>讓" + C.name + "留下替你牽制這隻魘，讓你先過去</span><span class=\"note\">" + C.name + "會離開你的隊伍，留在" + R.name + "。</span>", false, function(){ tradeGuardian("companion", p.id); });
    });
  };
  });
})();


/* ---------- 判語 ---------- */
(function(){
  
  registerHookStage("computeScore", "story/core:computeScore#23", 31.022, function(next){
    return function(type){
    var r = next.apply(this, arguments);
    if (!S || S.mode === "tavern") return r;
    storyState();
    if (S.feats.trades) r.parts.push(["以物換門 " + S.feats.trades + "×-60", -(S.feats.trades * 60)]);
    if (S.party.length) r.parts.push(["同行的夥伴 " + S.party.length + "×30", S.party.length * 30]);
    r.total = r.parts.reduce(function(a, x){ return a + x[1]; }, 0);
    r.grade = r.total >= 1750 ? "S" : (r.total >= 1450 ? "A" : (r.total >= 1100 ? "B" : "C"));
    return r;
  };
  });
})();

(function(){
  
  registerHookStage("endRun", "story/core:endRun#24", 31.023, function(next){
    return function(type){
    if (!S || S.mode === "tavern") return next.apply(this, arguments);
    storyState();
    var idn = computeIdentity(type);
    var isDedicated = /^(face|letgo|evade|immerse|rewrite|mend|true-wake|true-dream|early-settle|early-accident|lost-mind)$/.test(type);
    var homeward = /^(return|face|letgo|mend|true-wake)/.test(type);
    S.identityEnd = idn;
    next.apply(this, arguments);
    S.log.push({ turn:S.turnsUsed, type:"identity", identity:idn.id, title:idn.title, facts:idn.facts });
    var storyEl = $("end-story"), tail = "";
    if (!isDedicated && !homeward){
      var E = ENDINGS[type] || { title:"", text:"" };
      var base = E.text.replace("{route}", S.regions.map(regionName).join("、"));
      tail = storyEl.textContent.indexOf(base) === 0 ? storyEl.textContent.slice(base.length) : "";
      var body;
      if (type === "lost-hp"){
        $("end-title").textContent = idn.id === "shade" ? E.title : "結局 · 迷失 · " + idn.title + "的殘影";
        body = base + (idn.ghost ? "\n" + idn.ghost : "");
      } else if (type === "stay" && idn.id === "keeper"){
        $("end-title").textContent = "隱藏結局 · " + idn.title;
        body = base;
      } else {
        $("end-title").textContent = (type === "stay" ? "結局 · " : "結局 · ") + idn.title;
        body = (IDENTITY_OPEN[type] || "") + "\n" + idn.text;
      }
      body += keeperEndLine(type);
      storyEl.textContent = body + tail;
    } else if (storyEl){
      storyEl.textContent += keeperEndLine(type);
    }
    var codex = loadCodex();
    codex.identities = codex.identities || {};
    codex.identities[idn.id] = true;
    saveCodex(codex);
    try {
      var prev = JSON.parse(StorageAdapter.get(PREV_KEY) || "null");
      if (prev && !S.devDirty){ /* dev 局不改寫上一位正式旅人的結局 */ prev.ending = $("end-title").textContent.replace(/^(真|提早|隱藏)?結局 · /, ""); StorageAdapter.set(PREV_KEY, JSON.stringify(prev)); }
    } catch (e){}
    if (Teller.on && typeof Teller._post === "function" && !homeward){
      var ctx = Teller.ctx();
      ctx.phase = "ended";
      ctx.other_guardians = REGIONS.filter(function(r){ return S.regions.indexOf(r.id) < 0; }).map(function(r){ return r.guardian; });
      ctx.mentioned_npcs = Object.keys(NPCS).filter(function(id){ return S.metNpc[id]; }).map(function(id){ return NPCS[id].name; });
      var payload = { ctx:ctx, input:"", mode:"ending", identity:idn.title, ending:type, facts:idn.facts,
        template:storyEl ? storyEl.textContent : "", outcome:"結局", gained:[], lost:[], changes:[] };
      Teller._post("narrate", payload, 20000).then(function(j){
        if (!j || !j.text || S.phase !== "ended" || S.identityEnd !== idn) return;
        if (storyEl) storyEl.textContent = j.text;
        S.log.push({ turn:S.turnsUsed, type:"teller-ending", text:j.text });
      }).catch(function(){});
    }
    var sum = $("end-summary");
    if (sum){
      var rows = [];
      var card = typeof echoCardById === "function" ? echoCardById(S.echoCard) : null;
      if (card) rows.push(["回響卡", card.name]);
      var dom = typeof dominantReaction === "function" ? dominantReaction() : null;
      var domDef = dom && typeof REACTIONS !== "undefined" ? REACTIONS[dom] : null;
      if (domDef) rows.push(["主要反應", domDef.name]);
      if (S.maxMind) rows.push(["最終心神", S.mind + " / " + S.maxMind]);
      if (!(homeward && idn.id === "shade")) rows.push([homeward ? "霧裡記得你是" : "這一輪的你", idn.title]);
      if (S.party.length || S.partyLeft.length){
        var gk = gateKeeperIds(), lf = leftIds(), parts = [];
        if (S.party.length) parts.push(partyNames().join("、") + "走到了最後");
        if (gk.length) parts.push("留下牽制：" + compNames(gk));
        if (lf.length) parts.push("中途離開：" + compNames(lf));
        rows.push(["同行", parts.join(" · ")]);
      }
      if (S.feats.force || S.feats.plunder || S.feats.spare)
        rows.push(["遭遇衝突", "擊退 " + S.feats.force + " · 放過 " + S.feats.spare + " · 翻找 " + S.feats.plunder + " · 名聲 " + S.notoriety]);
      endPrependRows(sum, rows);
    }
  };
  });
})();


/* ---------- 圖鑑：成為過的人（未解鎖不露名） ---------- */
(function(){
  
  registerHookStage("codexHtml", "story/core:codexHtml#25", 31.024, function(next){
    return function(){
    var h = next.apply(this, arguments);
    var c = loadCodex(), got = c.identities || {};
    var n = END_IDENTITIES.filter(function(I){ return got[I.id]; }).length;
    h += '<div class="codex-cat">成為過的人<span class="prog">' + n + " / " + END_IDENTITIES.length + '</span></div><div class="codex-grid">' +
      END_IDENTITIES.map(function(I){ return codexCard(!!got[I.id], artImg(ART.endLost), I.title, "沒有回家的那一趟"); }).join("") + "</div>";
    return h;
  };
  });
})();


/* ---------- 狀態列：同行與名聲 ---------- */
(function(){
  
  registerHookStage("renderStatus", "story/core:renderStatus#26", 31.025, function(next){
    return function(){
    next.apply(this, arguments);
    if (!S || S.mode === "tavern") return;
    storyState();
    var tag = document.querySelector("#statusbar .regiontag");
    if (!tag) return;
    var bits = [];
    if (S.party.length){ var pn44 = partyNames(); bits.push('<span class="partytag" title="同行：' + esc(pn44.join("、")) + '">同行 <b class="pt-full">' + esc(pn44.join("、")) + '</b><b class="pt-short">' + esc(pn44.length > 1 ? pn44[0] + "等 " + pn44.length + " 人" : pn44[0]) + "</b></span>"); }
    if (S.notoriety >= 2) bits.push('<span class="partytag">名聲 <b>' + S.notoriety + "</b></span>");
    if (bits.length) tag.insertAdjacentHTML("afterend", bits.join(""));
  };
  });
  /* TellerPipeline 插槽：ctx 補同行夥伴（core 之後、world 之前） */
  if (typeof TellerPipeline !== "undefined") TellerPipeline.ctxCompanions = function(teller, c){
    if (S && S.party && S.party.length)
      c.companions = S.party.map(function(p){ return COMPANIONS[p.id].name + "（" + COMPANIONS[p.id].title + "）"; });
  };
})();


/* ---------- 書中規矩：補上新世界觀白話說明 ---------- */
HELP_HTML = HELP_HTML.replace("<h3>成長</h3>",
  "<h3>霧與旅人</h3><p>霧是由遺憾長出來的「憶」。沒有劍與魔法，你只是帶著原本的現代身分、隨身物件與記憶被拉進來的普通人。三段旅程共 16 幕，每段末可在兩座未去過的地區之間二選一，第 5、10、15 幕會收束進屬於你自己的夢魘三階段：看見、認清、選擇。</p>" +
  "<h3>體力與心神</h3><p>這片霧傷身也傷神：體力歸零會倒在路上，心神歸零會忘記自己原本是誰。面對魘時可勾選「引用記憶細節」換取判定 +3，代價是消耗 10 點心神（畫家「描摹」免消耗）。</p>" +
  "<h3>面對「魘」的四種打法</h3><p>每一隻魘都有四條路：<b>打</b>（力/敏，帶現代物件加值）、<b>看穿</b>（智/感，配合地區線索甚至可免骰直接點破）、<b>說</b>（魅，安撫或對談）、<b>逃</b>（敏，脫身同時累積「逃避」）。致命檢定擲出大失敗（1）時會先詢問是否動用保命重骰道具。</p>" +
  "<h3>六種反應與結局</h3><p>一路上的選擇會累積六種面對遺憾的反應：面對、放手、逃避、沉溺、改寫、彌補。最後階段累積最多的反應最容易走通；第二段亦可選擇留在此處提早結束。偶爾在霧裡遇見的下雨渡口代筆攤，還藏著另一條真結局線索。</p>" +
  "<h3>同行的夥伴</h3><p>路上能結識最多兩位現代旅人同行。夥伴會給予對應屬性判定 +2，也會記得你在這片霧裡做過的事。</p>" +
  "<h3>成長</h3>");


/* ---------- 連貫性修正 ---------- */
/* 人的事件不用「它的動作帶著傷」「喉嚨裡滾著低吼」這種寫獸的詞綴 */
AFFIXES.push({ id:"hurtP", name:"受傷的", dcMod:-1, failHp:0, goldBonus:0, note:"傷口還沒包紮好，說話時一直在忍痛。" });

AFFIXES.push({ id:"hungryP", name:"饑餓的", dcMod:0, failHp:-2, goldBonus:0, note:"嘴唇餓得乾裂，眼睛一直往你的背包飄。" });

AFFIX_POOLS.traveler = ["hurtP","hungryP","fake","night"];

AFFIX_POOLS.pilgrims = ["hungryP","hurtP","night"];


/* 同一片土地上剛發生的事，不說「我在這裡就聽說了」 */
(function(){
  
  registerHookStage("echoReference", "story/core:echoReference#27", 31.026, function(next){
    return function(){
    var r = next.apply(this, arguments);
    if (!r || !S || !S.echoes || !S.echoes.length) return r;
    var reg = S.echoes[S.echoes.length - 1].region, here = regionNow();
    if (!reg || !here || reg !== here.name) return r;
    return r.replace("我在" + reg + "就聽說了", "剛才我就聽見了")
            .replace("你在" + reg + "說的那句謊", "你剛才說的那句謊")
            .replace(reg + "那邊的人，都聽說了", "這附近的人，都聽見了")
            .replace("聽說你在" + reg + "幫過人", "我看見你剛才幫了人")
            .replace("你在" + reg + "說過的話，我聽說了", "你剛才說的話，我聽見了");
  };
  });
})();



(function(){
  
  registerHookStage("pushStory", "story/core:pushStory#28", 31.027, function(next){
    return function(kind, text){
    if (ERA_ACTIVE && typeof text === "string"){
      var a = Array.prototype.slice.call(arguments); a[1] = eraSub(text);
      if (S && S.mode !== "tavern" && kind === "n" && S.turnsUsed === 0 && !S._eraIntroShown && a[1].indexOf(ERA_DEFS[ERA_ACTIVE].intro) < 0){
        S._eraIntroShown = true;
        a[1] = ERA_DEFS[ERA_ACTIVE].intro + "\n" + a[1];
      }
      return next.apply(this, a);
    }
    return next.apply(this, arguments);
  };
  });
  
  registerHookStage("newRun", "story/core:newRun#29", 31.028, function(next){
    return function(seedStr, charInput, opts){
    opts = opts || {};
    var era = (opts.mode === "tavern") ? null : (opts.era || pendingEra || null);
    pendingEra = null;
    if (era && !ERA_DEFS[era]) era = null;
    applyEra(era);
    var keepA = ANOMALIES;
    if (era){
      var forced = keepA.filter(function(a){ return a.id === ERA_DEFS[era].anomaly; });
      if (forced.length) ANOMALIES = forced;
    }
    try { return next.apply(this, arguments); }
    finally {
      ANOMALIES = keepA;
      if (S) S.era = era;
    }
  };
  });
  
  registerHookStage("loadGame", "story/core:loadGame#30", 31.029, function(next){
    return function(){
    var ok = next.apply(this, arguments);
    applyEra(ok && S && S.era && ERA_DEFS[S.era] ? S.era : null);
    return ok;
  };
  });
  
  registerHookStage("clearFactor", "story/core:clearFactor#31", 31.030, function(next){
    return function(key, cleared){
    if (key === "main" && S && S.era && ERA_DEFS[S.era]) key = "main-" + S.era;
    return next.call(this, key, cleared);
  };
  });
  
  registerHookStage("endRun", "story/core:endRun#32", 31.031, function(next){
    return function(type){
    var era = S && S.era && ERA_DEFS[S.era] ? S.era : null;
    if (era){
      var c = loadCodex();
      c.eras = c.eras || {};
      if (/^(return|stay|face|letgo|evade|immerse|rewrite|mend|true-)/.test(type)) c.eras["era_" + era] = true;
      Object.keys(NPCS).forEach(function(id){ if (S.metNpc && S.metNpc[id]) c.eras[era + "_" + id] = true; });
      saveCodex(c);
    }
    var r = next.apply(this, arguments);
    if (era){
      try { var st = $("end-story"); if (st) st.textContent += ERA_DEFS[era].ending; } catch(e){}
    }
    return r;
  };
  });
})();

(function(){
  
  registerHookStage("codexNorm", "story/core:codexNorm#33", 31.032, function(next){
    return function(c){ c = next(c); if (!c.eras || typeof c.eras !== "object") c.eras = {}; return c; };
  });
  
  registerHookStage("codexProgress", "story/core:codexProgress#34", 31.033, function(next){
    return function(c){
    c = codexNorm(c || loadCodex());
    var p = next(c), list = codexEraList();
    p.total += list.length;
    p.got += list.filter(function(it){ return c.eras[it.id]; }).length;
    return p;
  };
  });
  
  registerHookStage("codexHtml", "story/core:codexHtml#35", 31.034, function(next){
    return function(){
    var keep = ERA_ACTIVE;
    applyEra(null);
    try {
      var c = codexNorm(loadCodex()), h = next.apply(this, arguments), list = codexEraList();
      var n = list.filter(function(it){ return c.eras[it.id]; }).length;
      h += '<div class="codex-cat">另一段時光<span class="prog">' + n + " / " + list.length + '</span></div><div class="codex-grid">' +
        list.map(function(it){ return codexCard(!!c.eras[it.id], it.art, it.name, it.desc); }).join("") + "</div>";
      return h;
    } finally { applyEra(keep); }
  };
  });
  
  registerHookStage("sysAction", "story/core:sysAction#36", 31.035, function(next){
    return function(act, arg, btn){
    if (act === "main-trial") pendingEra = null;
    if (!window.__eraGateBound){ window.__eraGateBound = 1;
      document.addEventListener("click", function(ev){
        if (ev.target && ev.target.closest && ev.target.closest("#btn-trial-gate")) pendingEra = null;
      }, true); }
    if (act === "era-trial"){
      if (!ERA_DEFS[arg] || !eraUnlocked()) return;
      closeHomeModal();
      pendingNewTraveler = false;
      openHallCreate(false);
      pendingEra = arg;
      return;
    }
    return next.apply(this, arguments);
  };
  });
  
  registerHookStage("openQuests", "story/core:openQuests#37", 31.036, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      /* 他界之門已無重複的主試煉卡：時代卡接在彈窗內容最後。 */
      var host = document.getElementById("home-modal-body");
      if (host){
        var m = loadMeta(), t = activeTraveler(m), clears = (t && t.clears) || {}, open = eraUnlocked();
        var h = "";
        ["past", "mirror"].forEach(function(era){
          var D = ERA_DEFS[era], n = clears["main-" + era] || 0;
          h += "<div class='sys-card'><div class='sys-card-head'><b>" + esc(D.name) + "</b>" +
            (open ? (n ? "<span class='sys-tag'>已通過 " + n + " 次 · 再走只算三成</span>" : (t ? "<span class='sys-tag gold'>首次通過 · 恩賜全額</span>" : ""))
                  : "<span class='sys-tag'>霧還沒散開</span>") + "</div>" +
            "<p>" + esc(open ? D.desc : "先走完一次霧中旅程，霧才會讓你看見這段路。") + "</p>" +
            (open ? "<button type='button' class='btn sys-btn' data-sys='era-trial' data-arg='" + era + "'>走進" + esc(D.short) + "</button>" : "") + "</div>";
        });
        host.insertAdjacentHTML("beforeend", h);
        Array.prototype.forEach.call(document.querySelectorAll("[data-sys='era-trial']"), function(b){
          b.addEventListener("click", function(){ sysAction("era-trial", b.getAttribute("data-arg"), b); });
        });
      }
    } catch(e){}
    return r;
  };
  });
  
  registerHookStage("openHallCreate", "story/core:openHallCreate#38", 31.037, function(next){
    return function(){
    var r = next.apply(this, arguments);
    pendingEra = null;
    return r;
  };
  });
})();


