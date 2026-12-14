/* ============================================================
   擴充（三十）：讀得懂更多說法、失敗也有後續、自動前進、狀態收進背包頁。
   新增的存檔欄位都可有可無：舊存檔讀進來，沒有的欄位就當作 0／空。
   ============================================================ */
function gEaseDc(d){
  if (!(d > 0) || typeof S === "undefined" || !S || S.mode === "tavern") return d;
  var cut = (S.regionIdx || 0) === 0 ? 2 : ((S.regionIdx || 0) === 1 ? 1 : 0);
  return cut ? Math.max(9, d - cut) : d;
}
function guardianFailText(){
  var R = regionNow(), n = (S && S.guardianFails) || 0, left = guardianTriesLeft() - 1; /* 這次失手之後還剩幾次 */
  if (left <= 0)
    return R.guardian + "不再看你了。門檻上的光一寸寸暗下去，你知道，它已經不打算再聽你開口。";
  if (left === 1)
    return R.guardian + "的威壓沉了下來，像在數你剩下的機會：「最後一次。想清楚，再開口。」";
  if (n <= 0) return GUARDIAN_FAIL_LINE[R.id] || "";
  return [
    R.guardian + "沒有再開口，只是等著。你說的方向不對，或者還少了一樣能拿出來的證據。",
    R.guardian + "收回目光。這片土地上你經歷過的事，也許就是它要的答案。"
  ][n % 2];
}
function storyChoiceLine(s){
  var m = /^(.+?)：(.+)（(大成功|成功|大失敗|失敗)）$/.exec(String(s || ""));
  if (!m) return String(s || "");
  var how = m[2].charAt(0) === "「" ? "說了" + m[2] : "選擇" + m[2];
  var end = { "大成功":"做得漂亮", "成功":"事情成了", "失敗":"沒能如願", "大失敗":"栽了個跟頭" }[m[3]];
  return "在「" + m[1] + "」，你" + how + "——" + end + "。";
}
(function(){
  /* ---------- 樣式：狀態卡、自動前進、對話順序、手機字級 ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".status-card{ border:1px solid var(--line, #3a2f25); border-radius:10px; padding:10px 12px; margin:0 0 12px; background:rgba(0,0,0,.12); font-family:\"Noto Sans TC\",sans-serif; font-size:.9rem; }" +
    ".status-card .sc-name{ font-weight:700; font-size:1rem; }" +
    ".status-card .sc-row{ display:flex; align-items:center; gap:8px; margin-top:7px; flex-wrap:wrap; }" +
    ".status-card .sc-bar{ flex:1 1 120px; height:9px; border-radius:6px; background:rgba(255,255,255,.12); overflow:hidden; }" +
    ".status-card .sc-bar i{ display:block; height:100%; background:#b5432f; }" +
    ".status-card .sc-bar.xp i{ background:#c9a227; }" +
    ".status-card .sc-bar.low i{ background:#e0533a; }" +
    ".status-card .sc-cell{ min-width:64px; }" +
    ".status-card .sc-cell b{ font-size:1.05rem; }" +
    "#btn-pack .pk-hp{ display:none; }" +
    ".choice-btn.auto-go{ position:relative; overflow:hidden; }" +
    ".choice-btn.auto-go .auto-bar{ position:absolute; left:0; bottom:0; height:3px; width:100%; background:rgba(255,255,255,.08); }" +
    ".choice-btn.auto-go .auto-bar i{ display:block; height:100%; width:0; background:currentColor; opacity:.55; animation:autoGo linear forwards; }" +
    ".choice-btn.auto-go.paused .auto-bar i{ animation-play-state:paused; }" +
    "@keyframes autoGo{ from{ width:0; } to{ width:100%; } }" +
    ".dialogue .d-me{ font-family:\"Noto Sans TC\",sans-serif; font-size:.86rem; color:var(--ink-soft); margin:2px 0 6px; padding-left:8px; border-left:2px solid rgba(201,162,39,.45); }" +
    "@media (max-width:640px){" +
      ".statusbar .xpwrap, .statusbar .hpwrap, .statusbar .goldtag, .statusbar .suptag{ display:none; }" +
      "#btn-pack .pk-hp{ display:inline; margin-right:4px; font-weight:700; }" +
      "#btn-pack .pk-hp.low{ color:#ff7a5c; }" +
      ".dialogue .d-sub, .dialogue .d-me, .choice-btn .note, .suggest-card .smeta, .hint-card{ font-size:13px !important; }" +
    "}";
  document.head.appendChild(css);

  function lastRes(){
    for (var i = S.story.length - 1; i >= 0; i--){ if (S.story[i].k === "res") return S.story[i]; if (S.story[i].k === "h") return null; }
    return null;
  }
  function pickLine(arr, salt){ return arr[Math.abs((S.turnsUsed || 0) + (salt || 0)) % arr.length]; }

  /* ---------- 規則判讀：常見說法補漏 ---------- */
  var GREET_RE = /^(你好|您好|妳好|嗨|哈囉|哈嘍|嘿|早安|晚安|謝謝|謝啦|多謝|感謝|謝謝你|謝謝妳|謝了)[^，。？?]{0,4}[！!。…~～]*$/;
  var p1 = IntentParser.parse;
  function setIntent(out, id, word){
    out.intent = id; out.unknown = false; out.question = false;
    out.intents = [{ id:id, idx:0, word:word || "" }];
    INTENTS.forEach(function(it){ if (it.id === id){ out.attr = it.attr; out.echo = out.echo || it.echo || null; } });
  }
  IntentParser.parse = function(text, ctx){
    var t0 = String(text || "");
    var t = t0.replace(/我門/g, "我們").replace(/他門/g, "他們").replace(/妳門/g, "妳們").replace(/你門/g, "你們");
    var out = p1.call(this, t, ctx);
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
  var ofi = outcomeForIntent;
  outcomeForIntent = function(sk, intentId, text){
    try {
      if (sk && (intentId === "flee" || intentId === "advance") && !DANGER_EVENTS[sk.id] &&
          kindOf(sk.id) !== "fight" && !(typeof TAVERN_SKELS !== "undefined" && TAVERN_SKELS[sk.id]) &&
          sk.id !== "ambush" && !HUMAN_FOE[sk.id]){
        var base = ofi.apply(this, arguments);
        if (intentId === "advance" || (base.optionIdx == null && base.sEff && /^你成功脫身/.test(base.sEff.text || ""))) return leaveOutcome(sk);
        return base;
      }
    } catch (e){}
    return ofi.apply(this, arguments);
  };

  /* ---------- 說「好」「看看四周」這類輕的話，不必擲骰（有道具、線索的仍要判定） ---------- */
  var nc = needsCheck;
  needsCheck = function(skelId, intentId, text){
    var r = nc.apply(this, arguments);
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

  /* ---------- 難度：第一片土地與前兩位守護者放輕一點 ---------- */
  var edc = eventDc;
  eventDc = function(opt){
    var d = edc.apply(this, arguments);
    if (S && S.mode !== "tavern" && (S.regionIdx || 0) === 0 && d > 0) d = Math.max(8, d - 1);
    return d;
  };
  function easeG(o){
    if (o && o.dc > 0) o.dc = gEaseDc(o.dc);
    return o;
  }
  var go = guardianOutcome;
  guardianOutcome = function(){ return easeG(go.apply(this, arguments)); };
  var gto = guardianTrialOutcome;
  guardianTrialOutcome = function(){ return easeG(gto.apply(this, arguments)); };

  /* ---------- 地名不再疊成「……之下的石縫裡」 ---------- */
  var PLACE_NOOK = { forest:"古樹根", ruins:"斷牆", market:"灰燼堆", lake:"湖畔", mountain:"山隘", city:"王座廳" };
  var ft2 = fillText;
  fillText = function(){
    var r = ft2.apply(this, arguments);
    try {
      var R = regionNow();
      if (R && R.place && typeof r === "string" && r.indexOf(R.place + "的") >= 0 && PLACE_NOOK[R.id])
        r = r.split(R.place + "的").join(PLACE_NOOK[R.id] + "的");
    } catch (e){}
    return r;
  };

  /* ---------- 同一句「聽說你幫過人」：第二次換說法，第三次起不再提 ---------- */
  var ECHO_ALT = {
    promise:"「答應過的事，記得做到。」{who}只說了這麼一句，眼神卻一直跟著你。",
    lie:"{who}聽你說話時，總要停一下才點頭——你說過的謊，比你走得還快。",
    threat:"{who}跟你保持著一步的距離。你的狠話，這裡也有人聽過。",
    help:"{who}朝你點了點頭，沒多說什麼，讓出了路。",
    word:"{who}打量了你一會兒，像在對照什麼傳聞。"
  };
  var er2 = echoReference;
  echoReference = function(whoName){
    var r = er2.apply(this, arguments);
    if (!r || !S || !S.echoes || !S.echoes.length) return r;
    var type = S.echoes[S.echoes.length - 1].type;
    S._echoRefN = S._echoRefN || {};
    var n = S._echoRefN[type] = (S._echoRefN[type] || 0) + 1;
    if (n === 1) return r;
    if (n === 2 && ECHO_ALT[type]) return ECHO_ALT[type].replace("{who}", whoName || "對方");
    return null;
  };

  /* ---------- 對話框：先看見自己說的話，再看結果 ---------- */
  var rd = renderDialogue;
  renderDialogue = function(){
    rd.apply(this, arguments);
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

  /* ---------- 狀態收進「背包」頁；手機上狀態列只留必要的 ---------- */
  var rm = renderManual;
  renderManual = function(){
    rm.apply(this, arguments);
    try {
      var pk = $("panel-pack");
      if (!pk || !S) return;
      var hpPct = Math.round(S.hp / S.maxHp * 100), xpPct = Math.round(S.xp / xpNeed(S.level) * 100);
      var tav = S.mode === "tavern";
      var shards = tav ? "✦ " + (S.questWins || 0) + " / 6" : "◆".repeat(S.shards) + "◇".repeat(Math.max(0, 3 - S.shards));
      var turn = Math.min(turnCap(), (S.turnsUsed || 0) + (S.phase === "event" && !S.awaiting ? 1 : 0));
      var where = tav ? questById(S.quest).title : regionNow().name;
      var card = '<div class="status-card"><div class="sc-name">' + esc(S.charName || "") + ' <span style="font-weight:400;opacity:.75">Lv.' + S.level + " · " + esc(where) + "</span></div>" +
        '<div class="sc-row"><span class="sc-cell">生命 <b>' + S.hp + "</b> / " + S.maxHp + '</span><span class="sc-bar' + (hpPct <= 30 ? " low" : "") + '"><i style="width:' + hpPct + '%"></i></span></div>' +
        '<div class="sc-row"><span class="sc-cell">經驗</span><span class="sc-bar xp"><i style="width:' + xpPct + '%"></i></span></div>' +
        '<div class="sc-row"><span class="sc-cell">金幣 <b>' + S.gold + '</b></span><span class="sc-cell">補給 <b>' + S.sup + '</b></span>' +
        '<span class="sc-cell">' + (tav ? "委託 " : "碎片 ") + "<b>" + shards + "</b></span>" +
        '<span class="sc-cell">' + (tav ? "委託" : "旅程") + "第 <b>" + Math.max(1, turn) + "</b> / " + turnCap() + " 幕</span></div></div>";
      var h3 = pk.querySelector("h3");
      if (h3){ h3.textContent = "狀態與背包"; h3.insertAdjacentHTML("afterend", card); }
      else pk.insertAdjacentHTML("afterbegin", card);
    } catch (e){}
  };
  var rs = renderStatus;
  renderStatus = function(){
    rs.apply(this, arguments);
    try {
      var b = $("btn-pack");
      if (b && S) b.innerHTML = '<span class="pk-hp' + (S.hp / S.maxHp <= 0.3 ? " low" : "") + '">♥' + S.hp + "</span>狀態／背包";
    } catch (e){}
  };

  /* ---------- 輸入框：做決定的時候先鎖住，不讓打的字被吃掉 ---------- */
  var uis = updateInputState;
  updateInputState = function(){
    uis.apply(this, arguments);
    try {
      var input = $("free-input"), btn = $("free-send");
      if (!input || !btn || !S) return;
      var lock = !!(S._rerollPending || S.levelUpOpen || S.skillLearnOpen || (S.awaiting && S.pendingNext === "guardian-bargain"));
      input.disabled = lock;
      if (lock) btn.disabled = true;
      if (S.awaiting && S._autoArmed && !lock) input.placeholder = "下一幕馬上開始……打字送出會直接前進";
      else if (!S.busy && !S.awaiting && S.phase === "event")
        input.placeholder = "你想怎麼做？寫下你的行動，或點下面的建議";
    } catch (e){}
  };

  /* ---------- 建議卡：點了就做 ---------- */
  var rsc = renderSuggestionCards;
  renderSuggestionCards = function(cards){
    var area = rsc.apply(this, arguments);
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
  var sc2 = showContinue;
  showContinue = function(){
    stopAuto();
    var r = sc2.apply(this, arguments);
    try { if (autoEligible()) armAuto(); } catch (e){}
    try { updateInputState(); } catch (e2){}
    return r;
  };
  var pn = proceedNext;
  proceedNext = function(){ stopAuto(); return pn.apply(this, arguments); };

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
  var hf = handleFree;
  handleFree = function(){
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
    return hf.apply(this, arguments);
  };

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
  var nr = newRun;
  newRun = function(){
    var r = nr.apply(this, arguments);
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

  /* ---------- 失敗不再草草帶過：有餘波，也可能找上門 ---------- */
  var FAIL_AFTER = {
    person:["這件事沒能了結。那人勉強朝你點了點頭，眼神裡卻有什麼暗了下去——你有種感覺，你們還會再碰上。",
            "那人沒怪你，只是默默收拾殘局。你走開時回頭看了一眼，那人還站在原地，像在想下一步該怎麼辦。"],
    place:["你把這裡的樣子記在心裡。也許走遠一點，就會想通剛才漏了什麼。",
           "霧沒有給你第二次機會。你拍掉身上的灰，把這份不甘心一起帶上路。"]
  };
  var PERSON_ACTORS = { traveler:1, stall:1, npc:1 };
  var ar2 = afterResolution;
  afterResolution = function(special, outcome){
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
          if (res) res.t = String(res.t) + pickLine(person ? FAIL_AFTER.person : FAIL_AFTER.place, sid.length);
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
    return ar2.apply(this, arguments);
  };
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
  var pe2 = presentEvent;
  presentEvent = function(){
    var r = pe2.apply(this, arguments);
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
})();
