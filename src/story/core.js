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


/* ---------- 行程：每區一處補給、一頁手記，其餘從六種型態完全隨機抽 ---------- */
buildSchedule = function(rng, regions){
  regions = regions || [];
  var sizes = [6,5,5], used = {}, out = [], liarNpc = rng.pick(["rim","kain"]);
  /* 諾瓦（上一輪的殘影）每輪一定會在第二或第三區出現一次：留下、門前那句話都靠它接上 */
  var echoRegion = 1 + rng.int(2);
  function eligible(kind, rid, prev){
    return SKELETONS.filter(function(sk){
      if (kindOf(sk.id) !== kind || sk.chain || sk.act || sk.quest || SUPPLY_SKELS[sk.id] || sk.id === "echo") return false;
      if (sk.region && sk.region !== rid) return false;
      if (COMP_EVENT[sk.id] && used[sk.id]) return false; /* 同一位夥伴只出現一次 */
      return sk.id !== prev;
    });
  }
  for (var r = 0; r < 3; r++){
    var rid = regions[r], slots = [], prev = out.length ? out[out.length - 1].skel : null;
    var nRandom = sizes[r] - 1 - (ACTS_ON ? 1 : 0) - (r === echoRegion ? 1 : 0);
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
    if (r === echoRegion) slots.splice(Math.floor(rng.next() * (slots.length + 1)), 0, { skel:"echo", slot:"echo", kind:"puzzle" });
    if (ACTS_ON){
      var actEntry = { skel:"act" + (r + 1), slot:"act", kind:"act" };
      if (r === 2) slots.push(actEntry);
      else if (r === 0) slots.splice(Math.floor(rng.next() * Math.min(4, slots.length + 1)), 0, actEntry);
      else slots.splice(Math.floor(rng.next() * (slots.length + 1)), 0, actEntry);
    }
    /* 同一件事不要緊貼著出現兩次 */
    for (var i = 1; i < slots.length; i++){
      if (slots[i].skel === slots[i - 1].skel && i + 1 < slots.length){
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
      pushStory("n", sid === "chain_revenge" ? "他們盯著你腰間的錢袋，你的名字在他們嘴裡已經不是第一次出現。"
                                             : "領頭的那個先打量了你一眼。你的名字在霧裡傳得比你走得快——有人怕你，也有人想試試你。");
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
      if (out && out.question && /^(告訴|跟(他|她|牠|它|你|妳|諾瓦)說|對(他|她|牠|它|你|妳|諾瓦)說|回答(他|她|你|妳)|答覆)/.test(t) && !/[？?嗎呢]\s*$/.test(t)){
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
  if (L) L.desc += "{npcName}說自己剛從那條近路涉溪過來，可靴子上只有灰，沒有泥，衣襬也是乾的。";
  if (F) F.desc += "東邊的人說糧車昨夜被劫，西邊的人卻說昨夜根本沒出營；地上的車轍是新的，往第三個方向去了。";
  if (EVENT_DESC2.liar) EVENT_DESC2.liar += "這次對方說近路上有座橋，可剛才的霧裡，你只聽見水聲從另一頭傳來。";
  LOGIC_KEYS.liar.strong = LOGIC_KEYS.liar.strong.concat(["靴子是乾的","靴子乾的","沒涉水","沒走過","沒有走過","水聲從另一頭","沒有橋"]);
  LOGIC_KEYS.faction.strong = LOGIC_KEYS.faction.strong.concat(["第三個方向","車轍","第三方","另有其人"]);
  EVENT_HINTS.liar = "對方的眼神比話先飄開。看出話裡哪裡說不通，就直接說出來——想通了，就不必碰運氣。";
  EVENT_HINTS.faction = "兩邊的手都按在腰間。雙方說詞哪裡對不上，說出來就能找到挑撥的人——想通了，就不必碰運氣。";
})();

(function(){
  
  registerHookStage("afterResolution", "story/core:afterResolution#18", 31.017, function(next){
    return function(special, outcome){
    try { storyAfterCheck(special, outcome); } catch (err){ if (window.console) console.error(err); }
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
        { label:"饒過" + sp.foe, note:HUMAN_FOE[sp.skel] ? "放走的人，也許哪天會回來。" : ((SPOIL_TEXT[sp.skel] || {}).note || "讓牠帶著傷離開。"), fn:function(){ if (!S.busy) takeSpoils(true); } },
        { label:"搜刮戰利品", note:"金幣 +12。名聲會更響——怕你的人會更多，記恨你的人也是。", fn:function(){ if (!S.busy) takeSpoils(false); } }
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
      var line = actGuardianLine();
      if (line){
        /* 第三幕答應過的事，守護者只說一次：拿掉同一刻冒出的「你答應過的事」 */
        var a3 = S.acts[S.regionIdx + 1];
        if (S.regionIdx === 2 && a3 && a3.idx === 0){
          for (var k = S.story.length - 1; k >= 0 && k >= S.story.length - 4; k--){
            var it = S.story[k];
            if (it && it.k === "npc" && /^「你答應過的事/.test(it.t)){ S.story.splice(k, 1); break; }
          }
        }
        pushStory("npc", line, { who:regionNow().guardian }); renderAll(); saveGame();
      }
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
      /* 放在「繞道撤退」之前：專屬試煉卡在上，換碎片的路在下 */
      var anchor = null;
      Array.prototype.forEach.call(area.querySelectorAll(".choice-btn"), function(x){ if (!anchor && /繞道撤退/.test(x.textContent)) anchor = x; });
      area.insertBefore(b, anchor);
      return b;
    }
    var ans = addBtn("<span>回答試煉之問（不擲骰）</span><span class=\"note\">用你在這片土地上看到的東西" + Facts.clueNote(S.regionIdx) + "當證據，說出你的結論。</span>", false, function(){
      var inp = $("free-input"); if (inp){ inp.value = "我的回答是："; inp.focus({ preventScroll:true }); }
    });
    var goldOk = S.gold >= GUARDIAN_TRADE_GOLD;
    addBtn("<span>以物換門：交出 " + GUARDIAN_TRADE_GOLD + " 枚金幣換這枚碎片（不擲骰）</span><span class=\"note\">" +
      (goldOk ? "守護者收下的東西，評價會記上一筆。" : "錢袋不夠（現有 " + S.gold + " 枚）。") + "</span>", !goldOk, function(){ tradeGuardian("gold"); });
    S.party.forEach(function(p){
      var C = COMPANIONS[p.id];
      addBtn("<span>讓" + C.name + "留下來替你守門，換這枚碎片</span><span class=\"note\">" + C.name + "會離開你的隊伍，留在" + R.name + "。</span>", false, function(){ tradeGuardian("companion", p.id); });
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
    var homeward = type.indexOf("return") === 0;
    S.identityEnd = idn;
    next.apply(this, arguments);
    S.log.push({ turn:S.turnsUsed, type:"identity", identity:idn.id, title:idn.title, facts:idn.facts });
    var storyEl = $("end-story"), tail = "";
    if (!homeward){
      var E = ENDINGS[type] || { title:"", text:"" };
      var base = E.text.replace("{route}", S.regions.map(regionName).join("、"));
      tail = storyEl.textContent.indexOf(base) === 0 ? storyEl.textContent.slice(base.length) : "";
      var body;
      if (type === "lost-hp"){
        /* 倒下的人成了殘影；這一趟的作為變成殘影身上的樣子 */
        $("end-title").textContent = idn.id === "shade" ? E.title : "結局 · 迷失 · " + idn.title + "的殘影";
        body = base + (idn.ghost ? "\n" + idn.ghost : "");
      } else if (type === "stay" && idn.id === "keeper"){
        $("end-title").textContent = "隱藏結局 · " + idn.title;
        body = base;
      } else {
        $("end-title").textContent = (type === "stay" ? "隱藏結局 · " : "結局 · ") + idn.title;
        body = (IDENTITY_OPEN[type] || "") + "\n" + idn.text;
      }
      body += keeperEndLine(type);
      storyEl.textContent = body + tail;
      var codex = loadCodex();
      codex.identities = codex.identities || {};
      codex.identities[idn.id] = true;
      saveCodex(codex);
      try {
        var prev = JSON.parse(StorageAdapter.get(PREV_KEY) || "null");
        if (prev && !S.devDirty){ /* dev 局不改寫上一位正式旅人的結局 */ prev.ending = $("end-title").textContent.replace(/^(隱藏)?結局 · /, ""); StorageAdapter.set(PREV_KEY, JSON.stringify(prev)); }
      } catch (e){}
      if (Teller.on && typeof Teller._post === "function"){
        var ctx = Teller.ctx();
        ctx.phase = "ended";
        ctx.other_guardians = REGIONS.filter(function(r){ return S.regions.indexOf(r.id) < 0; }).map(function(r){ return r.guardian; });
        ctx.mentioned_npcs = Object.keys(NPCS).filter(function(id){ return S.metNpc[id]; }).map(function(id){ return NPCS[id].name; });
        var payload = { ctx:ctx, input:"", mode:"ending", identity:idn.title, ending:type, facts:idn.facts,
          template:body, outcome:"結局", gained:[], lost:[], changes:[] };
        Teller._post("narrate", payload, 20000).then(function(j){
          if (!j || !j.text || S.phase !== "ended" || S.identityEnd !== idn) return;
          storyEl.textContent = j.text + tail;
          S.log.push({ turn:S.turnsUsed, type:"teller-ending", text:j.text });
        }).catch(function(){});
      }
    } else if (S.acts[3]){
      var homeLine = ["\n你回家後寫下的第一個名字，是" + Facts.writer() + "的名字。",
                      "\n你一直記得那個名字，連同它被霧收走之前的寫法。",
                      "\n那一頁的灰，有時會在你的夢裡飄一下。"][S.acts[3].idx];
      if (!S.acts[3].ok) homeLine = ["\n你回家後一直想著那個名字，不確定當時那句承諾，霧那頭的人聽見了沒有。",
                      "\n封底那道刮痕你一直沒比對完，可那一頁上的簽名，你記得很清楚。",
                      "\n指尖那道燙傷好了很久，那一頁上的話卻一直沒忘。"][S.acts[3].idx];
      /* 燒掉那一頁的收尾，只在真的燒了時才寫 */
      if (S.acts[3].idx === 2 && !(S.story || []).some(function(en){ return en.k === "res" && /(化成灰|火舌捲起)/.test(en.t || ""); })) homeLine = "";
      if (homeLine) storyEl.textContent += homeLine;
    }
    if (homeward) storyEl.textContent += keeperEndLine(type);
    var sum = $("end-summary");
    if (sum){
      var rows = (homeward && idn.id === "shade") ? [] : [[homeward ? "霧裡的人記得你是" : "這一輪的你", idn.title]];
      if (S.party.length || S.partyLeft.length){
        var gk = gateKeeperIds(), lf = leftIds(), parts = [];
        if (S.party.length) parts.push(partyNames().join("、") + "走到了最後");
        if (gk.length) parts.push("留下守門：" + compNames(gk));
        if (lf.length) parts.push("中途離開：" + compNames(lf));
        rows.push(["同行", parts.join(" · ")]);
      }
      if (S.feats.force || S.feats.plunder || S.feats.spare)
        rows.push(["遭遇戰", "打贏 " + S.feats.force + " · 饒過 " + S.feats.spare + " · 搜刮 " + S.feats.plunder + " · 名聲 " + S.notoriety]);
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


/* ---------- 書中規矩：補上這次改版的白話說明 ---------- */
HELP_HTML = HELP_HTML.replace("<h3>成長</h3>",
  "<h3>路上會遇到什麼</h3><p>每個區域有一處補給（營火、商人或隱士）和一頁無名者的手記，其餘幕從六種事件裡完全隨機抽：遭遇戰、同行、交易、謎題、抉擇、探索。運氣不好可能接連遇到好幾場戰鬥。同一個命運刻印會走出同一條路。手記一共三頁，分散在三個區域，讀到的內容會讓守護者對你說不同的話，也能當成回答試煉之問的證據。</p>" +
  "<h3>遭遇戰與名聲</h3><p>遭遇戰可以正面打、交涉或閃開。正面打贏後可以選擇饒過對手或搜刮戰利品：放走的人可能回來報答，被搜刮的人可能找上門。打贏和搜刮會讓名聲變響；名聲夠響時，交涉類的判定會容易一點，也可能有人想來投靠你。</p>" +
  "<h3>同行的夥伴</h3><p>有些事件能讓人加入隊伍，最多同時兩位。夥伴會讓對應屬性的判定 +2，有些人在遭遇戰另有加值。每位夥伴有自己喜歡和看不慣的做法，他們會記得你在哪裡做了什麼；看不慣的事做多了，他們會離開，離開前會說出是哪件事。</p>" +
  "<h3>取得碎片的方法</h3><p>除了擲骰挑戰和回答試煉之問，也可以交出 40 枚金幣換碎片，或讓一位夥伴留下替你守門。用東西換的碎片，判語會扣分；第三次失手後還可以以血換門。</p>" +
  "<h3>沒有回家的結局</h3><p>沒有走進歸還之門時，你這一趟的作為會決定你在這片大陸成為什麼樣的人：常動刀、常搜刮、常說謊、常幫人、帶著夥伴，或留下守門，結局都不一樣。成為過的人會記進圖鑑。</p>" +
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
      if (a[1].indexOf("主神的聲音剛從耳邊退去") >= 0 && S && S.mode !== "tavern") a[1] = ERA_DEFS[ERA_ACTIVE].intro + "\n" + a[1];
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
      if (/^(return|stay)/.test(type)) c.eras["era_" + era] = true;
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
            "<p>" + esc(open ? D.desc : "先走完一次碎片之路，霧才會讓你看見這段路。") + "</p>" +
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


