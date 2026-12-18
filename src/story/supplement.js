/* 故事補漏層：常見說法判讀、對話順序、輸入鎖定與自動前進停用。 */

(function(){
  /* ---------- 樣式：狀態卡、自動前進、對話順序、手機字級 ---------- */
  
  
  

  function lastRes(){
    for (var i = S.story.length - 1; i >= 0; i--){ if (S.story[i].k === "res") return S.story[i]; if (S.story[i].k === "h") return null; }
    return null;
  }
  function pickLine(arr, salt){ return arr[Math.abs((S.turnsUsed || 0) + (salt || 0)) % arr.length]; }

  /* ---------- 規則判讀：常見說法補漏 ---------- */
  var GREET_RE = /^(你好|您好|妳好|嗨|哈囉|哈嘍|嘿|早安|晚安|謝謝|謝啦|多謝|感謝|謝謝你|謝謝妳|謝了)[^，。？?]{0,4}[！!。…~～]*$/;
  /* IntentPipeline 插槽，順序鍵 34；inner 為其內鏈（core/drawer/Core） */
  function setIntent(out, id, word){
    out.intent = id; out.unknown = false; out.question = false;
    out.intents = [{ id:id, idx:0, word:word || "" }];
    INTENTS.forEach(function(it){ if (it.id === id){ out.attr = it.attr; out.echo = out.echo || it.echo || null; } });
  }
  IntentPipeline.parseSupplementCommon = function(text, ctx, inner){
    var t0 = String(text || "");
    var t = t0.replace(/我門/g, "我們").replace(/他門/g, "他們").replace(/妳門/g, "妳們").replace(/你門/g, "你們");
    var out = inner(t, ctx);
    try {
      if (!out || out.cheat || out.modern || out.item || out.rest) return out;
      var neg = function(re){ var m = re.exec(t); return m && !IntentParser._negated(t, m.index) ? m : null; };
      if (!out.intent && !/[？?]\s*$/.test(t)){
        var m;
        if ((m = neg(/(不想管|不關我的事|不關我事|不插手|不想插手|不想蹚|不想淌|別管了|不管了)/))) setIntent(out, "flee", m[0]);
        else if ((m = neg(/(我不相信|我才不信|不相信你|騙人|你在說謊|你說謊|鬼才信)/))) setIntent(out, "search", m[0]);
        else if ((m = neg(/(拳頭|揍|捶|一拳|踹|打它|打牠|打他|打她|打過去)/))) setIntent(out, "attack", m[0]);
        else if ((m = neg(/(幫他|幫她|幫牠|幫你|幫妳|幫忙|搭把手|幫一把|幫一下)/))) setIntent(out, "help", m[0]);
        else if ((m = neg(/(划船|撐船|搖櫓|划過去|往左|往右|左轉|右轉|左邊走|右邊走|走左邊|走右邊)/))) setIntent(out, "move", m[0]);
        else if ((m = neg(/(拿起|撿起|撿來|拿來看|摸一下|摸摸|碰一下|伸手|看看|瞧瞧|翻看|翻翻|看一下)/))) setIntent(out, "search", m[0]);
        else if (GREET_RE.test(t.trim())) setIntent(out, "talk", t.trim());
      }
      /* 「幫忙」被當成動手、「划船」被當成攻擊：沒有明確的攻擊字眼就改回來 */
      if (out.intent === "attack" && !/(攻擊|砍|殺|揍|打它|打牠|打他|打她|拳|踹|捶|刺|劈|射)/.test(t)){
        if (/(幫忙|幫他|幫她|搭把手|幫一把|把忙幫|忙幫到)/.test(t)) setIntent(out, "help", "幫");
        else if (/(划船|撐船|搖櫓|划過去)/.test(t)) setIntent(out, "move", "划");
      }
    } catch (e){}
    return out;
  };

  /* ---------- 非危險場面裡的「離開」就是離開，不擲骰、不寫成「脫身」 ---------- */
  
  registerHookStage("outcomeForIntent", "story/supplement:outcomeForIntent#1", 34.000, function(next){
    return function(sk, intentId, text){
    try {
      if (sk && (intentId === "flee" || intentId === "advance") && !DANGER_EVENTS[sk.id] &&
          kindOf(sk.id) !== "fight" && !(typeof TAVERN_SKELS !== "undefined" && TAVERN_SKELS[sk.id]) &&
          sk.id !== "ambush" && !HUMAN_FOE[sk.id]){
        var base = next.apply(this, arguments);
        if (intentId === "advance" || (base.optionIdx == null && base.sEff && /^你成功脫身/.test(base.sEff.text || ""))) return leaveOutcome(sk);
        return base;
      }
    } catch (e){}
    return next.apply(this, arguments);
  };
  });

  /* ---------- 說「好」「看看四周」這類輕的話，不必擲骰（有道具、線索的仍要判定） ---------- */
  
  registerHookStage("needsCheck", "story/supplement:needsCheck#2", 34.001, function(next){
    return function(skelId, intentId, text){
    var r = next.apply(this, arguments);
    try {
      if (!r || skelId === "guardian" || DANGER_EVENTS[skelId] || KEY_EVENTS[skelId]) return r;
      if (typeof TAVERN_SKELS !== "undefined" && TAVERN_SKELS[skelId]) return r;
      if (kindOf(skelId) === "fight") return r;
      if (["talk","search","think","pray"].indexOf(intentId) < 0) return r;
      var tt = String(text || "").trim();
      if (!(tt.length <= 4 || /^(看看|四處看|四下看|讀|唸|念|聽|問問|好|好啊|好的|謝)/.test(tt))) return r;
      if (S && S.current && S.current.skel && S.current.skel.id === skelId){
        var e = outcomeForIntent(S.current.skel, intentId, tt).sEff || {};
        if (e.item || e.clue || e.flag) return r;
      }
      return false;
    } catch (e2){ return r; }
  };
  });

  /* ---------- 難度：第一片土地與前兩位守護者放輕一點 ---------- */
  
  registerHookStage("eventDc", "story/supplement:eventDc#3", 34.002, function(next){
    return function(opt){
    var d = next.apply(this, arguments);
    if (S && S.mode !== "tavern" && (S.regionIdx || 0) === 0 && d > 0) d = Math.max(8, d - 1);
    return d;
  };
  });
  function easeG(o){
    if (o && o.dc > 0) o.dc = gEaseDc(o.dc);
    return o;
  }
  
  registerHookStage("guardianOutcome", "story/supplement:guardianOutcome#4", 34.003, function(next){
    return function(){ return easeG(next.apply(this, arguments)); };
  });
  
  registerHookStage("guardianTrialOutcome", "story/supplement:guardianTrialOutcome#5", 34.004, function(next){
    return function(){ return easeG(next.apply(this, arguments)); };
  });

  /* ---------- 地名不再疊成「……之下的石縫裡」 ---------- */
  var PLACE_NOOK = { forest:"古樹根", ruins:"斷牆", market:"灰燼堆", lake:"湖畔", mountain:"山隘", city:"王座廳" };
  
  registerHookStage("fillText", "story/supplement:fillText#6", 34.005, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      var R = regionNow();
      if (R && R.place && typeof r === "string" && r.indexOf(R.place + "的") >= 0 && PLACE_NOOK[R.id])
        r = r.split(R.place + "的").join(PLACE_NOOK[R.id] + "的");
    } catch (e){}
    return r;
  };
  });

  /* ---------- 同一句「聽說你幫過人」：第二次換說法，第三次起不再提 ---------- */
  var ECHO_ALT = {
    promise:"「答應過的事，記得做到。」{who}只說了這麼一句，眼神卻一直跟著你。",
    lie:"{who}聽你說話時，總要停一下才點頭——你說過的謊，比你走得還快。",
    threat:"{who}跟你保持著一步的距離。你的狠話，這裡也有人聽過。",
    help:"{who}朝你點了點頭，沒多說什麼，讓出了路。",
    word:"{who}打量了你一會兒，像在對照什麼傳聞。"
  };
  
  registerHookStage("echoReference", "story/supplement:echoReference#7", 34.006, function(next){
    return function(whoName){
    var r = next.apply(this, arguments);
    if (!r || !S || !S.echoes || !S.echoes.length) return r;
    var type = S.echoes[S.echoes.length - 1].type;
    S._echoRefN = S._echoRefN || {};
    var n = S._echoRefN[type] = (S._echoRefN[type] || 0) + 1;
    if (n === 1) return r;
    if (n === 2 && ECHO_ALT[type]) return ECHO_ALT[type].replace("{who}", whoName || "對方");
    return null;
  };
  });

  /* ---------- 對話框：先看見自己說的話，再看結果 ---------- */
  
  registerHookStage("renderDialogue", "story/supplement:renderDialogue#8", 34.007, function(next){
    return function(){
    next.apply(this, arguments);
    try {
      var box = $("dialogue"), sub = box && box.querySelector(".d-sub"), txt = box && box.querySelector(".d-text");
      if (!sub || !txt) return;
      var s = sub.textContent, at = s.indexOf("你：");
      if (at < 0) return;
      var me = null;
      for (var i = S.story.length - 1; i >= 0; i--){ if (S.story[i].k === "me"){ me = S.story[i].t; break; } if (S.story[i].k === "h") break; }
      if (!me) return;
      var seg = "你：" + me, p = s.indexOf(seg);
      if (p < 0) return;
      var tail = s.slice(p + seg.length), extra = "";
      var mt = /^ · (霧在聽你說……|骰子滾動中……)/.exec(tail);
      if (mt){ extra = mt[0]; tail = tail.slice(mt[0].length); }
      var rest = (s.slice(0, p) + tail).replace(/^\s*·\s*|\s*·\s*$/g, "").trim();
      var d = document.createElement("div");
      d.className = "d-me";
      d.textContent = seg + extra;
      txt.parentNode.insertBefore(d, txt);
      if (rest) sub.textContent = rest; else sub.parentNode.removeChild(sub);
    } catch (e){}
  };
  });

  /* ---------- 狀態收進「背包」頁；手機上狀態列只留必要的 ---------- */
  
  registerHookStage("renderManual", "story/supplement:renderManual#9", 34.008, function(next){
    return function(){
    next.apply(this, arguments);
    try {
      var pk = $("panel-pack");
      if (!pk || !S) return;
      var hpPct = Math.round(S.hp / S.maxHp * 100), xpPct = Math.round(S.xp / xpNeed(S.level) * 100);
      var tav = S.mode === "tavern";
      var core = QuestActions.active(S);
      var shards = core ? (9 - S.questRun.timeUsed) + " 段時光" : tav ? "✦ " + (S.questWins || 0) + " / 6" : "◆".repeat(S.shards) + "◇".repeat(Math.max(0, 3 - S.shards));
      var turn = Math.min(turnCap(), (S.turnsUsed || 0) + (S.phase === "event" && !S.awaiting ? 1 : 0));
      var where = tav ? questById(S.quest).title : regionNow().name;
      var card = '<div class="status-card"><div class="sc-name">' + esc(S.charName || "") + ' <span style="font-weight:400;opacity:.75">Lv.' + S.level + " · " + esc(where) + "</span></div>" +
        '<div class="sc-row"><span class="sc-cell">生命 <b>' + S.hp + "</b> / " + S.maxHp + '</span><span class="sc-bar' + (hpPct <= 30 ? " low" : "") + '"><i style="width:' + hpPct + '%"></i></span></div>' +
        '<div class="sc-row"><span class="sc-cell">經驗 <b>' + S.xp + "</b> / " + xpNeed(S.level) + '</span><span class="sc-bar xp"><i style="width:' + xpPct + '%"></i></span></div>' +
        '<div class="sc-row"><span class="sc-cell">金幣 <b>' + S.gold + '</b></span><span class="sc-cell">補給 <b>' + S.sup + '</b></span>' +
        '<span class="sc-cell">' + (tav ? "委託 " : "碎片 ") + "<b>" + shards + "</b></span>" +
        (core ? "" : '<span class="sc-cell">' + (tav ? "委託" : "旅程") + "第 <b>" + Math.max(1, turn) + "</b> / " + turnCap() + " 幕</span>") + "</div></div>";
      var h3 = pk.querySelector("h3");
      if (h3){ h3.textContent = "狀態與背包"; h3.insertAdjacentHTML("afterend", card); }
      else pk.insertAdjacentHTML("afterbegin", card);
    } catch (e){}
  };
  });
  
  registerHookStage("renderStatus", "story/supplement:renderStatus#10", 34.009, function(next){
    return function(){
    next.apply(this, arguments);
    try {
      var b = $("btn-pack");
      if (b && S) b.innerHTML = '<span class="pk-hp' + (S.hp / S.maxHp <= 0.3 ? " low" : "") + '">♥' + S.hp + "</span><span class=\"pk-k\">狀態／</span>背包";
    } catch (e){}
  };
  });

  /* ---------- 輸入框：做決定的時候先鎖住，不讓打的字被吃掉 ---------- */
  
  registerHookStage("updateInputState", "story/supplement:updateInputState#11", 34.010, function(next){
    return function(){
    next.apply(this, arguments);
    try {
      var input = $("free-input"), btn = $("free-send");
      if (!input || !btn || !S) return;
      var npcAsk = S.phase === "event" && S.current && (S.current.npcId || (typeof tavernSpeaker === "function" && tavernSpeaker()));
      var lock = !!(S._rerollPending || S.levelUpOpen || S.skillLearnOpen || (S.awaiting && S.pendingNext === "guardian-bargain") || (S.awaiting && !npcAsk));
      if (S.awaiting && npcAsk && !lock) input.placeholder = "可向眼前的人提問，或按繼續";
      input.disabled = lock;
      if (lock) btn.disabled = true;
      if (S.awaiting && S._autoArmed && !lock) input.placeholder = "下一幕就要開始，打字直接前進";
      else if (!S.busy && !S.awaiting && S.phase === "event")
        input.placeholder = "你想怎麼做？直接寫下來…";
    } catch (e){}
  };
  });

  /* ---------- 建議卡：點了就做 ---------- */
  
  registerHookStage("renderSuggestionCards", "story/supplement:renderSuggestionCards#12", 34.011, function(next){
    return function(cards){
    var area = next.apply(this, arguments);
    try {
      Array.prototype.forEach.call(area.querySelectorAll("[data-suggest]"), function(btn){
        btn.addEventListener("click", function(){
          if (!S || S.busy || S.awaiting) return;
          var input = $("free-input");
          if (!input || !input.value.trim()) return;
          handleFree();
        });
      });
    } catch (e){}
    return area;
  };
  });

  /* ---------- 自動前進：一幕結束後，讀完自己往下走 ---------- */
  function autoEligible(){
    if (!S || !S.awaiting || S.busy || S.phase === "ended") return false;
    if (S.pendingLevels > 0 || S.pendingSkill > 0 || S._spoils || S._rerollPending || S.levelUpOpen || S.skillLearnOpen) return false;
    var n = S.pendingNext;
    if (n === "event") return true;
    if (n === "interlude") return true;
    if (n === "guardian" && S.phase !== "guardian") return true;
    return false;
  }
  function autoDelay(){
    var r = lastRes(), len = r ? String(r.t || "").length : 60;
    return Math.max(4500, Math.min(11000, 2600 + len * 60));
  }
  function stopAuto(){ if (S){ S._autoTok = (S._autoTok || 0) + 1; S._autoArmed = false; } }
  function armAuto(){
    var tok = S._autoTok = (S._autoTok || 0) + 1, pending = S.pendingNext;
    S._autoArmed = true;
    var ms = autoDelay();
    var btn = $("choices") && $("choices").querySelector(".choice-btn");
    if (btn){
      btn.classList.add("auto-go");
      var span = btn.querySelector("span");
      if (span) span.textContent = "下一幕（自動前進，點一下立刻走）";
      btn.insertAdjacentHTML("beforeend", '<span class="auto-bar"><i style="animation-duration:' + ms + 'ms"></i></span>');
    }
    var started = Date.now(), paused = 0, pauseAt = 0;
    function waiting(){
      var dr = $("drawer");
      var r = lastRes();
      return (dr && dr.classList.contains("open")) || (r && typeof Teller !== "undefined" && Teller.isPending && Teller.isPending(r)) ||
        document.hidden;
    }
    (function tick(){
      if (!S || S._autoTok !== tok || !S.awaiting || S.pendingNext !== pending || !autoEligible()) return;
      if (waiting()){
        if (!pauseAt){ pauseAt = Date.now(); if (btn) btn.classList.add("paused"); }
        return setTimeout(tick, 400);
      }
      if (pauseAt){ paused += Date.now() - pauseAt; pauseAt = 0; if (btn) btn.classList.remove("paused"); }
      if (Date.now() - started - paused < ms) return setTimeout(tick, 250);
      S._autoArmed = false;
      try { proceedNext(); } catch (err){ recoverFromError(err); }
    })();
  }
  
  registerHookStage("showContinue", "story/supplement:showContinue#13", 34.012, function(next){
    return function(){
    stopAuto();
    var r = next.apply(this, arguments);
    /* 擴充（四十一）：不再自動前進，下一幕由旅人自己按 */
    try { updateInputState(); } catch (e2){}
    return r;
  };
  });
  
  registerHookStage("proceedNext", "story/supplement:proceedNext#14", 34.013, function(next){
    return function(){ stopAuto(); return next.apply(this, arguments); };
  });

  /* ---------- 打招呼、道謝：對方回一句，不算行動 ---------- */
  var GREET_NPC = [
    "「嗯。」{who}點了點頭，視線又回到眼前的事上。",
    "{who}愣了一下，嘴角動了動：「客氣什麼。」",
    "「省省吧，事情還沒完呢。」{who}這麼說，語氣倒是軟了一點。"
  ];
  var GREET_NONE = [
    "霧把你的話輕輕帶走了。四周還是那個樣子，等著你決定下一步。",
    "你的聲音在霧裡繞了一圈，沒有人接話。眼前的事還在原地。"
  ];
  
  registerHookStage("handleFree", "story/supplement:handleFree#15", 34.014, function(next){
    return function(){
    try {
      var input = $("free-input"), raw = input ? (input.value || "").trim() : "";
      if (S && raw && S.awaiting && S._autoArmed && !S.busy){
        /* 一幕剛結束時打字：直接走到下一幕，字留在框裡給下一幕用 */
        stopAuto();
        proceedNext();
        toast("下一幕到了，你剛寫的話還在輸入框裡。");
        return;
      }
      if (S && raw && S.phase === "guardian" && !S.awaiting && !S.busy && !S._rerollPending && GREET_RE.test(raw)){
        input.value = "";
        pushStory("me", raw);
        pushStory("n", regionNow().guardian + "沒有回禮，只是靜靜看著你。它在等的，是你真正的答案。");
        renderAll(); saveGame(); scrollDialogue();
        return;
      }
      if (S && raw && S.phase === "event" && !S.awaiting && !S.busy && !S._rerollPending && !S.levelUpOpen && !S.skillLearnOpen &&
          GREET_RE.test(raw) && S.current){
        input.value = "";
        pushStory("me", raw);
        var npc = S.current.npcId ? NPCS[S.current.npcId] : null;
        var who = npc ? npc.name : (S.mode === "tavern" && typeof tavernSpeaker === "function" && tavernSpeaker() ? tavernSpeaker().name : null);
        S._greetN = (S._greetN || 0) + 1;
        if (npc) pushStory("npc", GREET_NPC[(S._greetN - 1) % GREET_NPC.length].replace("{who}", npc.name), { who:npc.name + " · " + npc.title });
        else if (who) pushStory("npc", GREET_NPC[(S._greetN - 1) % GREET_NPC.length].replace("{who}", who), { who:who });
        else pushStory("n", GREET_NONE[(S._greetN - 1) % GREET_NONE.length]);
        S.log.push({ turn:S.turnsUsed, type:"small-talk", input:raw });
        renderAll(); saveGame(); scrollDialogue();
        return;
      }
    } catch (e){}
    return next.apply(this, arguments);
  };
  });

  /* ---------- 角色背景：更多說法讀得出來 ---------- */
  TRAIT_RULES.forEach(function(r){
    if (r.name === "武者") r.kw = r.kw.concat(["拳腳","打架","功夫","練武","會打"]);
    if (r.name === "野外好手") r.kw = r.kw.concat(["手腳很快","手腳快","動作快","身手敏捷","跑得快","身手好"]);
    if (r.name === "交涉者") r.kw = r.kw.concat(["酒館","打工","店員","服務生","跑堂"]);
  });
  WEAKNESS_RULES.push({ kw:["怕蟲","蟲子","昆蟲","蟑螂","蜘蛛"], name:"怕蟲", attr:"感", desc:"細細的腳爬過的聲音，就能讓你整個人僵住。" });
  WEAKNESS_TAGS["怕蟲"] = ["search","sneak","forest"];
  var START_ITEM = { "潛行者":"舊鑰匙串", "武者":"鍛錘", "劍士":"細長劍", "醫者":"治療繃帶", "辨毒者":"石藥缽", "表演者":"魯特琴",
    "野外好手":"長弓", "觀察者":"提燈", "博學者":"筆記本", "工匠":"鍛錘", "交涉者":"鼓脹的錢袋" };
  
  registerHookStage("newRun", "story/supplement:newRun#16", 34.015, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      if (S && S.turnsUsed === 0 && S.traits && S.traits.length && !S._traitItem){
        for (var i = 0; i < S.traits.length; i++){
          var it = START_ITEM[S.traits[i].name];
          if (it && ITEMS[it] && S.inventory.indexOf(it) < 0){ S.inventory.push(it); S._traitItem = it; break; }
        }
      }
    } catch (e){}
    return r;
  };
  });

  /* ---------- 失敗不再草草帶過：有餘波，也可能找上門 ---------- */
  var FAIL_AFTER = {
    person:["這件事沒能了結。那人勉強朝你點了點頭，眼神裡卻有什麼暗了下去——你有種感覺，你們還會再碰上。",
            "那人沒怪你，只是默默收拾殘局。你走開時回頭看了一眼，那人還站在原地，像在想下一步該怎麼辦。"],
    place:["你把這裡的樣子記在心裡。也許走遠一點，就會想通剛才漏了什麼。",
           "霧沒有給你第二次機會。你拍掉身上的灰，把這份不甘心一起帶上路。"]
  };
  var PERSON_ACTORS = { traveler:1, stall:1, npc:1 };
  
  registerHookStage("afterResolution", "story/supplement:afterResolution#17", 34.016, function(next){
    return function(special, outcome){
    try {
      var ok = outcome === "success" || outcome === "crit";
      var e = S && S.log[S.log.length - 1];
      if (!ok && e && e.type === "check" && !e._after && !special && S.phase === "event" && e.skel){
        e._after = true;
        var sid = e.skel, kind = kindOf(sid);
        var calm = !DANGER_EVENTS[sid] && kind !== "fight" && !HUMAN_FOE[sid];
        var intent = e.intent || "";
        var actor = EVENT_ACTOR[sid] || "", person = PERSON_ACTORS[actor] || !!e.npcId;
        var quiet = ["flee","advance","attack","threaten"].indexOf(intent) >= 0;
        if (calm && !quiet && S.mode !== "tavern" && !/^chain_/.test(sid)){
          var res = lastRes();
          if (res){ var fa42 = failAfterLine(e, person, res.t); if (fa42) res.t = String(res.t) + fa42; }
        }
        if (S.mode === "tavern"){
          if (sid === "qcat4" || sid === "qcat3") S._catSlipped = true;
        } else if (calm && person && !quiet &&
                   !/^chain_/.test(sid) && !CHAIN_NEXT[sid] && !(skelById(sid) || {}).act && (S._amendsN || 0) < 2 && S.chains){
          S._amendsN = (S._amendsN || 0) + 1;
          queueChain("chain_amends", "上回在「" + e.event + "」沒能了結的那個人", sid, 2);
        }
      }
    } catch (err){}
    return next.apply(this, arguments);
  };
  });
  /* 新的連鎖：沒幫上、沒說通的人，過兩幕後又遇上 */
  [{ id:"chain_amends", kind:"choice", chain:1, name:"沒了結的事", a:"traveler", al:"又遇見的人",
     d:"霧裡有人認出了你——是{foe}。那人的處境比上次更糟：包袱少了一半，鞋底也磨穿了。「又是你。」那人沒有走開，像在等你先開口。",
     o:[["這次把忙幫到底","力",11,{ sup:1, bond:1, text:"你沒再多問，捲起袖子把事情做完。那人看著你，半晌才說：「上次的事，算了。」臨走前硬塞給你一份乾糧。" },
                                 { hp:-4, text:"你還是沒做好，可這回那人看見你拚了命。「夠了，」那人拉住你，「心意我收到了。」" }],
        ["先道歉，問清楚發生了什麼","魅",10,{ bond:1, flag:"insight", text:"你先把上次的事認了下來。那人的肩膀鬆了一點，把這一路在霧裡看見的事都告訴你——連守護者附近的動靜也說了。" },
                                 { text:"那人聽完你的道歉，只是搖頭：「話誰都會說。」可走之前，還是朝你點了點頭。" }],
        ["坦白說幫不上，指一條路給對方",null,0,{ text:"你老實說自己幫不了，把剛走過、比較安全的那條路指給那人。那人愣了愣，道了聲謝，往那邊去了。" },
                                 { text:"你老實說自己幫不了。那人嘆了口氣，自己走了。" }]],
     gs:{ text:"那人朝你點點頭，這次是真的走了。" }, gf:{ text:"那人看了你最後一眼，消失在霧裡。" },
     h:"上回沒能了結的事又找上門。這次幫到底、先道歉問清楚，或老實說你幫不了。",
     g:[["幫 忙","這次把忙幫到底"],["道 歉","先道歉，問清楚發生了什麼"],["坦 白","坦白說幫不上，指一條比較安全的路給對方"]],
     m:{ help:0, heal:0, attack:0, move:0, talk:1, promise:1, think:1, search:1, pray:1, lie:1, threaten:1, trade:2, sneak:2 },
     r:[[/道歉|對不起|抱歉|問清楚|發生/,1],[/坦白|老實|指路|幫不了|幫不上|安全的路/,2],[/幫|做完|到底|扛|修|搬/,0]],
     x:"霧把那人的腳步聲慢慢吞掉了。" }
  ].forEach(function(e){
    if (skelById(e.id)) return;
    var sk = { id:e.id, name:e.name, desc:e.d, actorLabel:e.al, extra:true, story:true, chain:true,
      options:e.o.map(function(o){ return { t:o[0], attr:o[1], dc:o[2], s:o[3], f:o[4], fear:false }; }),
      gSuc:e.gs, gFail:e.gf };
    SKELETONS.push(sk);
    STORY_IDS[e.id] = 1; EVENT_KIND[e.id] = e.kind;
    EVENT_HINTS[e.id] = e.h;
    SUGGESTION_SETS[e.id] = e.g.map(function(g){ return { tag:g[0], text:g[1] }; });
    INTENT_OPTION_MAP[e.id] = e.m; TEXT_ROUTES[e.id] = e.r; EVENT_ACTOR[e.id] = e.a;
    EXTRA_EXIT[e.id] = e.x; EVENT_NAME_SKEL[e.name] = e.id;
    FLEE_LEAVE[e.id] = 1;
  });
  /* 酒館：煤球從你懷裡溜走過，下一幕要先把牠找回來 */
  
  registerHookStage("presentEvent", "story/supplement:presentEvent#18", 34.017, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      if (S && S.mode === "tavern" && S._catSlipped && S.current && S.current.skel && S.current.skel.id === "qcat5"){
        S._catSlipped = false;
        for (var i = S.story.length - 1; i >= 0; i--){
          if (S.story[i].k === "n"){ S.story[i].t = "煤球剛才從你臂彎裡竄走，你在柴堆後頭找了好一陣，才又把牠哄回懷裡。" + S.story[i].t; break; }
          if (S.story[i].k === "h") break;
        }
        renderAll();
      }
    } catch (e){}
    return r;
  };
  });
})();
