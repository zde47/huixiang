/* 故事：句池、人物聲音與去重。 */


/* ============================================================
   擴充（四十四）：依 12/16 複測回報補修剩下的項目（從成因修）
   一、結果區只顯示「這一回合」的輸入與骰子：以上一段結果為界，不跨回合抓舊的輸入。
      以物換門／讓同伴留下也記成你這一回合做的事。
   二、狀態列的同行者：寬度不夠時改用短寫（「洛恩」「洛恩等 2 人」），不靠裁切。
   三、同一類句子不連著重複：失敗的「就差一點」與結果補句由同一個挑句器挑，
      會避開最近用過的句子，也會看對象是人、野獸還是機關。
   四、對同伴說的請求（「請洛恩……」）在守護者面前也算數，走同伴那條路，吃同伴加成。
   五、自創權柄：裁定與技能庫照實寫出兩種屬性；自己寫的生命代價會換威力；
      裁定可以取消，技能庫裡的自創權柄可以改寫。
   六、舞台：沒有專屬人像的對象改用剪影，不再把區域風景裁一塊當人像；
      人像不再套第二層框；長台詞移到舞台下方，不在泡泡裡捲動。
   七、版面：四張行動卡排成兩排兩張；短標不留孤字；手機輸入列固定在下方。
   ============================================================ */

/* ---------- 三、挑句器：避開最近用過的句子 ---------- */
var LinePick = (function(){
  function mem(){
    if (!S) return { recent:[] };
    if (!S._lp || !S._lp.recent) S._lp = { recent:[] };
    return S._lp;
  }
  function pick(pool){
    pool = (pool || []).filter(Boolean);
    if (!pool.length) return "";
    var m = mem(), start = ((S && S.turnsUsed) || 0) % pool.length;
    for (var i = 0; i < pool.length; i++){
      var line = pool[(start + i) % pool.length];
      if (m.recent.indexOf(line) < 0){ remember(line); return line; }
    }
    /* 全都用過：挑最久以前用的那一句 */
    var best = pool[0], at = Infinity;
    pool.forEach(function(l){ var k = m.recent.indexOf(l); if (k < at){ at = k; best = l; } });
    remember(best);
    return best;
  }
  function remember(line){
    var m = mem();
    m.recent = m.recent.filter(function(x){ return x !== line; });
    m.recent.push(line);
    if (m.recent.length > 24) m.recent = m.recent.slice(-24);
  }
  return { pick:pick, remember:remember };
})();


var NEAR_MISS = {
  attack:{ any:["就差一點。你的攻擊擦過要害，偏的那一下你看得很清楚。",
                "就差一點。刃口碰到了，卻沒能吃進去；下一次你知道該壓低半寸。",
                "就差一點。對方側身的時機比你預想的早，你把那個節奏記住了。"] },
  search:{ any:["就差一點。關鍵的細節在指尖前滑走，你卻看清了它藏身的方向。",
                "就差一點。你翻到了邊角，最要緊的那一塊還壓在底下。",
                "就差一點。痕跡斷在半路，可你知道它是往哪邊去的。"] },
  talk:{ person:["就差一點。話到嘴邊，對方的眼神鬆動了一瞬，下一句你知道該怎麼說了。",
                 "就差一點。對方差點點頭，最後還是把話吞了回去。",
                 "就差一點。你看見對方嘴角動了一下，那是快被說動的樣子。"],
         beast:["就差一點。牠停下來歪著頭聽，像在分辨你的聲音，最後還是退回了原地。",
                "就差一點。你放低聲音，牠的耳朵轉向你，喉嚨裡的低吼小了一點。",
                "就差一點。牠沒有撲上來，只是死死盯著你，在等你下一步。"],
         machine:["就差一點。話音落下，齒輪停了一拍，又照原來的節奏轉起來。",
                  "就差一點。石面上的刻痕亮了一瞬，像聽見了，又暗了下去。"],
         guardian:["就差一點。那隻魘的輪廓晃了一下，像是聽進去了一半。",
                    "就差一點。地區之魘停頓得比平常久，周遭的白霧微微一顫。"],
         place:["就差一點。你的話落進霧裡，回聲比剛才近了一些。"] },
  move:{ any:["就差一點。指尖擦過落點，身體卻記住了那個距離。",
              "就差一點。腳下一滑，你及時抓住了邊緣，下一次會踩得更穩。"] },
  think:{ any:["就差一點。答案的輪廓浮出來了，只差最後一塊。",
               "就差一點。你想到一半，有一個環節還接不上。"] },
  flee:{ any:["就差一點。出口就在眼前，霧卻先一步合攏，你記住了它合攏的節奏。",
              "就差一點。你衝出幾步，又被逼了回來，退路的形狀卻看清了。"] },
  any:{ any:["就差一點。霧在最後一刻偏了方向，你伸手抓了個空，但它偏的方向你看懂了。",
             "就差一點。事情只差一步沒成，那一步在哪裡，你心裡有數。"] }
};

function nearMissLine(cfg){
  var set = NEAR_MISS[cfg && cfg.intent] || NEAR_MISS.any;
  var kind = sceneTargetKind(cfg);
  var pool = set[kind] || set.any || (kind === "machine" ? set.place : null) || set.person || NEAR_MISS.any.any;
  return LinePick.pick(pool);
}


/* 結果補句：依結果與對象挑，避開最近用過的 */
var AFTER_LINES = {
  ok:["你鬆了一口氣，手心還留著一點汗。", "四周安靜下來，只剩霧貼著地面慢慢流動。", "這件事算是過去了，你把它記在心裡。",
      "你把呼吸放慢，等心跳跟上腳步。", "你拍掉袖口的灰，往前看了一眼。", "肩上那股緊繃鬆了下來。",
      "霧往後退了一點，路比剛才清楚。", "你點點頭，把這一步走穩了。"],
  fail:["你咬了咬牙，把剛才的狼狽吞了回去。", "你站在原地緩了一口氣，記下這次的教訓。", "你甩了甩發麻的手，沒讓自己停太久。",
        "膝蓋還在發軟，你撐著站直了。", "你抹掉額上的汗，重新估量眼前的情況。", "這一下吃了虧，你把它記在帳上。",
        "你把氣息壓穩，沒讓慌亂寫在臉上。", "疼歸疼，你還站得住。"],
  away:["你沒有回頭。霧很快把剛才那一幕蓋住了。", "你把這件事留在身後，腳下沒有停。", "身後安靜下來，你也沒再多想。",
        "你繞開了，腳步聲很快被霧吞掉。", "那一幕留在原地，你走你的路。"]
};

function afterLine(which){ return LinePick.pick(AFTER_LINES[which] || AFTER_LINES.ok); }


/* ============================================================
   擴充（四十五）：真瀏覽器複測兩項，從成因修
   一、過場提沒見過的人：npcId 被排程指派、metNpc 在開場文字推出後
       就設 true，後續過場／回顧把「指派過」當「玩家看見過」。
       改為「實際呈現」才算見過：首次出場在開場文字裡明說名號，
       並記入 _seenNpc；過場、回顧、事實守門只引用 _seenNpc 裡的人，
       沒見過就走無人稱寫法。舊存檔由已呈現的故事文字推回 _seenNpc。
   二、離開類結果近義重複：行動句、結果句、補句三層各自寫一次
       「轉身離開／留在身後」，拼接時沒有語意去重。
       改為同一段文字裡同一語意（離開、震退喘氣）只留一句，
       留資訊量最高的那句，其餘同義句拿掉；不針對單一句刪字。
   ============================================================ */

/* ---------- 一、實際呈現才算見過 ---------- */
var SeenNpc = (function(){
  function ensure(){
    if (!S) return {};
    if (!S._seenNpc){
      S._seenNpc = {};
      /* 舊存檔相容：故事裡真的出現過名字（敘述或台詞署名），才算見過 */
      (S.story || []).forEach(function(e){
        var t = String(e.t || "") + " " + String(e.who || "");
        Object.keys(NPCS).forEach(function(id){
          if (t.indexOf(NPCS[id].name) >= 0) S._seenNpc[id] = true;
        });
      });
    }
    return S._seenNpc;
  }
  function seen(id){ return !!(id && ensure()[id]); }
  function mark(id){ if (id) ensure()[id] = true; }
  function intro(id){
    var n = NPCS[id]; if (!n) return "";
    return "來人先報了名號：「" + n.name + "。」——" + n.title + "。";
  }
  /* 沒見過的人：名字換成稱號，不假裝玩家認得 */
  function scrub(t, hereId){
    if (!S || S.mode === "tavern") return t;
    var out = String(t == null ? "" : t);
    Object.keys(NPCS).forEach(function(id){
      if (id === hereId || seen(id)) return;
      var n = NPCS[id].name;
      if (out.indexOf(n) >= 0) out = out.split(n).join(NPCS[id].title);
    });
    return out;
  }
  return { ensure:ensure, seen:seen, mark:mark, intro:intro, scrub:scrub };
})();


(function(){
  /* 首次出場：開場文字裡明說名號，呈現了才記為見過 */
  
  registerHookStage("presentEvent", "story/voice:presentEvent#1", 41.000, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      if (S && S.mode !== "tavern" && S.current && S.current.npcId && NPCS[S.current.npcId]){
        var id = S.current.npcId;
        if (!SeenNpc.seen(id)){
          for (var i = S.story.length - 1; i >= 0; i--){
            if (S.story[i].k === "h") break;
            if (S.story[i].k === "n"){
              if (S.story[i].t.indexOf(SeenNpc.intro(id)) < 0)
                S.story[i].t += SeenNpc.intro(id);
              break;
            }
          }
          SeenNpc.mark(id);
          renderAll();
        }
      }
    } catch (e){}
    return r;
  };
  });
  /* 過場：上一幕的人沒實際見過，就不寫他的離場句，走無人稱承接 */
  
  registerHookStage("prevConsequence", "story/voice:prevConsequence#2", 41.001, function(next){
    return function(prev, nextNpcId, R){
    try {
      if (prev && prev.npcId && !SeenNpc.seen(prev.npcId)){
        var p2 = {}; for (var k in prev) p2[k] = prev[k];
        p2.npcId = null;
        return next.call(this, p2, null, R);
      }
      if (nextNpcId && !SeenNpc.seen(nextNpcId)) nextNpcId = null;
    } catch (e){}
    return next.call(this, prev, nextNpcId, R);
  };
  });
  /* 回顧／收束想起的人：只算實際見過的 */
  if (typeof World === "object" && World.state){
    
    registerHookStage("World.state", "story/voice:World.state#3", 41.002, function(next){
      return function(){
      var st = next.apply(this, arguments);
      try { if (st && st.met) st.met = st.met.filter(function(id){ return SeenNpc.seen(id); }); } catch (e){}
      return st;
    };
    });
  }
  if (typeof Tags === "object" && Tags.payoffLine){
    
    registerHookStage("Tags.payoffLine", "story/voice:Tags.payoffLine#4", 41.003, function(next){
      return function(st){
      try { if (st && st.met) st.met = st.met.filter(function(id){ return SeenNpc.seen(id); }); } catch (e){}
      return next.apply(this, arguments);
    };
    });
  }
  /* 事實守門：metNpc 不再是依據，沒見過的名字一律換稱號（眼前這位除外） */
  if (typeof FactGuard === "object" && FactGuard.clean){
    
    registerHookStage("FactGuard.clean", "story/voice:FactGuard.clean#5", 41.004, function(next){
      return function(t, ev){
      var here = (ev && ev.npcId) || (S && S.current && S.current.npcId) || null;
      return SeenNpc.scrub(next.apply(this, arguments), here);
    };
    });
  }
})();


/* ---------- 二、同一段文字同一語意只留一句 ---------- */
var SemanticDedupe = (function(){
  var GROUPS = [
    /(轉身離開|轉身走進霧裡|沒有多停留|就讓它留在身後|把這件事留在身後|把剛才的事留在身後|留在身後，腳下沒有停|你沒有回頭。霧|身後安靜下來|那一幕留在原地|繞開了，腳步聲)/,
    /(震退|退回門檻外|扶著膝蓋|喘著氣重新站穩|喘氣.*站直)/
  ];
  function sentences(t){
    return String(t || "").match(/[^。！？!?]+[。！？!?」]*/g) || [];
  }
  function fix(t){
    var parts = sentences(t);
    if (parts.length < 2) return t;
    GROUPS.forEach(function(re){
      var hits = [];
      parts.forEach(function(p, i){ if (re.test(p)) hits.push(i); });
      if (hits.length < 2) return;
      /* 留資訊量最高（最長）的一句，放在第一次出現的位置 */
      var best = hits[0];
      hits.forEach(function(i){ if (parts[i].length > parts[best].length) best = i; });
      var keep = parts[best];
      hits.forEach(function(i){ parts[i] = null; });
      parts[hits[0]] = keep;
    });
    var out = parts.filter(Boolean).join("");
    return out || t;
  }
  return { fix:fix };
})();


(function(){
  if (typeof Narration === "object" && Narration.ensure){
    
    registerHookStage("Narration.ensure", "story/voice:Narration.ensure#6", 41.005, function(next){
      return function(){ return SemanticDedupe.fix(next.apply(this, arguments)); };
    });
    if (Narration.apply) registerHookStage("Narration.apply", "story/voice:Narration.apply#7", 41.006, function(next){
    return function(){ return SemanticDedupe.fix(next.apply(this, arguments)); };
  });
  }
  
  registerHookStage("pushStory", "story/voice:pushStory#8", 41.007, function(next){
    return function(k, t, extra){
    try {
      if (S && S.mode !== "tavern" && (k === "res" || k === "n") && typeof t === "string")
        t = SemanticDedupe.fix(t);
    } catch (e){}
    return next.call(this, k, t, extra);
  };
  });
})();


/* ============================================================
   擴充（四十六）：競品對照後的低成本劇情修正（從成因修）
   一、結果文複誦輸入：Narration.beat 把玩家輸入改成「你……。」前置
       在每段結果前，讀起來像念回自己的字。拿掉複誦前置，結果直接
       從後果句開始；玩家原話仍在對話紀錄（me）與判定卡／日誌。
   二、守護者成功句同一句：專屬試煉三區共用一句模板。改依區域×路線
       分池（每區三條路線各一句），答題／承諾／挑戰／以物換門／同伴
       原本就各有說法，維持不動。
   三、開場三段疊床：召喚段講目標、進區段再講一次、第 1 幕才進手記。
       合併為短召喚（目標只講一次）＋短進區（只留線索與守護者）＋
       手記開場直接亮鉤子，第一個選擇前字數約減半。
   四、NPC 泡泡原句重複、不回應上一動：同行者 like/hate/ask 只有一句，
       NPC 台詞池輪完就重複。改為同一句一輪只出現一次（用過就換
       依上一動成敗的反應句），同行者反應依成敗分池輪替。
   五、順手：升級／營火整段重複，改句池輪替。
   ============================================================ */

/* ---------- 共用：泡泡用過的句子（一輪內不重複，舊存檔由故事推回） ---------- */
var BubbleCool = (function(){
  function used(){
    if (!S) return {};
    if (!S._bubbleUsed46){
      S._bubbleUsed46 = {};
      (S.story || []).forEach(function(e){
        if (e.k === "npc" && e.t) S._bubbleUsed46[e.t] = true;
      });
    }
    return S._bubbleUsed46;
  }
  function seen(t){ return !!used()[t]; }
  function mark(t){ if (t) used()[t] = true; }
  function pick(pool){
    var u = used();
    for (var i = 0; i < pool.length; i++) if (!u[pool[i]]){ mark(pool[i]); return pool[i]; }
    return null;
  }
  function lastOk(){
    var o = S && (S._outcome46 || S._lastOutcome);
    return o === "success" || o === "crit";
  }
  return { seen:seen, mark:mark, pick:pick, lastOk:lastOk };
})();


/* ---------- 一、結果不再複誦輸入 ---------- */
(function(){
  if (typeof Narration !== "object" || !Narration.ensure) return;
  function echoOf(raw){
    raw = String(raw || "").replace(/^自由行動：/, "").trim().replace(/[。．.!！…\s]+$/, "");
    if (!raw || raw.length > 40) return "";
    var m = raw.match(/^我(想要|想|要|打算|決定|試著|試試看|試試|先|就|會)?(.*)$/);
    if (m && m[1] && m[2].replace(/[，。,\s]/g, "").length <= 3) return "你" + m[1] + m[2].replace(/我/g, "你") + "。";
    var t = raw.replace(/^我們/, "你們").replace(/^我(想要|想|要|打算|決定|試著|試試看|試試|先|就|會)?/, "你").replace(/我/g, "你");
    if (!/^你/.test(t)) t = "你" + t;
    return t + "。";
  }
  
  registerHookStage("Narration.ensure", "story/voice:Narration.ensure#9", 41.008, function(next){
    return function(resText, cfg, outcome){
    var r = next.apply(this, arguments);
    try {
      /* 接說書人時：待補的複誦前置直接清空，說書人寫完也不會補回來 */
      if (S && S._narrPend) S._narrPend.beat = "";
      var raw = cfg && (cfg.input || cfg.label);
      var echo = echoOf(raw);
      if (echo && typeof r === "string" && r.indexOf(echo) === 0) r = r.slice(echo.length);
      /* 說話型複誦（你開口：「……」）同樣拿掉，原文在對話紀錄 */
      if (typeof r === "string" && raw && r.indexOf("：「") > 0 && r.indexOf(String(raw).replace(/^自由行動：/, "").trim()) >= 0)
        r = r.replace(/^[^。！？]*：「[^」]*」/, "");
    } catch (e){}
    return r;
  };
  });
  if (Narration.beat) Narration.beat = function(){ return ""; };
})();


/* ---------- 二、地區之魘戰鬥成功句依區域×路線分池 ---------- */
var TRIAL_PASS46 = {
  forest:[
    "你借著手邊隨身物件正面撞開糾纏的枝影，哭聲在林道盡頭停了一拍，通往出口的小徑重新浮現。",
    "你點破它一直等在原地不敢回家的念頭。樹影慢慢退回霧裡，只剩那雙小球鞋安靜留在路邊。",
    "你放慢語氣，告訴它天黑了也可以回家。林道上的冷霧散開，出口就在你面前。"
  ],
  ruins:[
    "你頂住走廊裡倒灌的冷氣，硬是推開擋路的推車衝出長廊，叫號機的紅燈終於熄滅。",
    "你看穿空推車和叫號聲只是重複沒來得及說再見的那一夜，白霧從天花板緩緩退開。",
    "你站在病房門口輕聲說了一句好好休息。長廊盡頭的安全門應聲打開。"
  ],
  market:[
    "你掀開鐵捲門卡死的扣鎖，正面壓過翻湧的焦味黑霧，夜市主巷重新敞開。",
    "你指著空紙盒點破沒賣完的遺憾不必一再重演，鐵棚下的陰冷氣息瞬間鬆動。",
    "你誠懇地誇了一句這攤的手藝，空攤後的霧影停頓了一會兒，安靜讓出通道。"
  ],
  lake:[
    "你抓住欄杆穩住重心，頂著狂雨般的壓迫感衝上末班車門，月台白霧在身後合攏。",
    "你念出廣播裡反覆漏掉的那個站名，雨絲瞬間停在半空，剪票口的燈亮了起來。",
    "你對著空月台說了一句該上車了。遠方的車燈穿透雨幕，為你照出離開的路。"
  ],
  mountain:[
    "你直接撞開頂樓那道反鎖的厚重鐵門，冷風湧進來，鬼打牆的樓梯終於不再循環。",
    "你點出門鎖明明能從裡面打開、只是當年不敢跨出一步，樓梯間的感應燈一盞盞亮起。",
    "你隔著門板說了一句不需要再躲在樓梯間了，緊鎖的門把輕輕轉動，讓出出口。"
  ],
  city:[
    "你頂著沉重得讓人喘不過氣的夕陽餘暉，硬是拉開教室後門跨出了這段凝結的黃昏。",
    "你把黑板上沒擦掉的缺席名字念了出來，點破這場放學已經結束，空課桌化作淡淡白霧。",
    "你對著空蕩蕩的座位道了聲再見。下課鐘聲完整響完，走廊盡頭露出出口。"
  ]
};

var TRIAL_FAIL46 = [
  "地區之魘的壓迫把你逼退了兩步，你扶著膝蓋喘氣——",
  "白霧像牆一樣把你推回原位，耳邊嗡嗡作響。你得換一種做法。",
  "你退回出口邊緣站穩，呼吸有些急促。這一次沒過，但它的破綻你更清楚了。"
];

(function(){
  if (typeof guardianTrialOutcome !== "function") return;
  
  registerHookStage("guardianTrialOutcome", "story/voice:guardianTrialOutcome#10", 41.009, function(next){
    return function(text, R){
    var oc = next.apply(this, arguments);
    try {
      if (oc && R && TRIAL_PASS46[R.id]){
        var idx = guardianTrialMatch(text, R);
        if (idx >= 0 && TRIAL_PASS46[R.id][idx]){
          oc = Object.assign({}, oc, {
            sEff:Object.assign({}, oc.sEff, { text:TRIAL_PASS46[R.id][idx] }),
            fEff:Object.assign({}, oc.fEff, { text:TRIAL_FAIL46[(idx + (S ? S.guardianFails || 0 : 0)) % TRIAL_FAIL46.length] })
          });
        }
      }
    } catch (e){}
    return oc;
  };
  });
})();


/* ---------- 三、進場簡化：保留新版穿越開場（由 narrator.js wovenOpening 負責） ---------- */
(function(){
  if (typeof presentInterlude === "function"){
    
    registerHookStage("presentInterlude", "story/voice:presentInterlude#11", 41.010, function(next){
      return function(first){
      var r = next.apply(this, arguments);
      try {
        if (first && S && S.mode !== "tavern"){
          var R = regionNow();
          for (var i = S.story.length - 1; i >= 0; i--){
            if (S.story[i].k === "h") break;
            if (S.story[i].k === "n"){
              S.story[i].t = "白霧退開一條路，你站在" + R.name + "邊緣。" + (REGION_CLUES[R.id] || "");
              break;
            }
          }
          renderAll();
        }
      } catch (e){}
      return r;
    };
    });
  }
})();


/* ---------- 四、泡泡冷卻＋依上一動成敗反應 ---------- */
var COMP_REACT46 = {
  bard:{
    likeOk:["阿哲撥了一下吉他弦：「這一段，我要寫進歌裡。」","阿哲笑出聲，輕輕拍了下琴身：「成了。這幕值得一個副歌。」","阿哲點點頭：「好，剛才那一下很穩。」"],
    likeFail:["阿哲沒笑，只是收緊了背帶：「沒成也沒關係，你沒有退。」","阿哲低聲說：「剛才那一下，我替你記著。」"],
    hateOk:["阿哲沒再撥弦，過了一會兒才說：「成了是成了……可這感覺不太對。」","阿哲別開臉：「你贏了，只是我不想這麼做。」"],
    hateFail:["阿哲抱緊吉他袋，聲音很輕：「你看，硬來連霧都不給面子。」","阿哲搖搖頭，眉頭皺得緊緊的。"],
    ask:["阿哲撥了一下弦：「這個問題等離開這段霧再聊吧。」","阿哲歪著頭想了想：「先顧好眼前，回頭我慢慢跟你說。」"]
  },
  hunter:{
    likeOk:["陳叔點了一下頭：「不錯，你不怕。」","陳叔把手電筒壓低：「乾淨俐落。這樣走，活得久。」"],
    likeFail:["陳叔嘆了口氣：「沒成。但你沒亂逃，這點算數。」","陳叔看了一眼你的手：「抖成這樣還站著，行。」"],
    hateOk:["陳叔皺起眉：「又躲？霧裡躲得掉一次，躲不掉最後。」","陳叔搖頭：「成了？靠躲過去的，不算。」"],
    hateFail:["陳叔冷冷看著你：「躲成這樣，還不是沒躲掉。」","陳叔轉身照向前方：「下次站穩了再動。」"],
    ask:["陳叔的目光沒離開前方：「問題留到安全點再說，現在先看路。」","陳叔照了照地面：「問路之前，先看腳下。」"]
  },
  thief:{
    likeOk:["小葵吹了聲口哨：「你這人，越來越對我胃口了。」","小葵眼睛發亮：「成了！這一手真漂亮。」"],
    likeFail:["小葵聳聳肩：「沒成啊？不過這膽子我服氣。」","小葵拍拍你的肩：「差一點。下次我先幫你探路。」"],
    hateOk:["小葵翻了個白眼：「又當好人？在這片霧裡太吃虧了啦。」","小葵撇嘴：「成了是成了，真老實。」"],
    hateFail:["小葵抱著手臂：「你看，老實人還沒撈到好。」","小葵嘆氣：「早聽我的哪會這樣。」"],
    ask:["小葵聳聳肩：「問我？我只知道哪裡有物資、哪裡有麻煩。」","小葵晃了晃鑰匙圈：「問題可以問，先走出這裡再說。」"]
  },
  mason:{
    likeOk:["阿凱握了握扳手：「這樣做才站得住腳。」","阿凱眼睛亮起來：「成了……穩紮穩打果然沒錯。」"],
    likeFail:["阿凱低聲說：「沒成也沒關係，下次我先幫你頂著。」","阿凱把扳手握緊：「剛才那一下我記住了。」"],
    hateOk:["阿凱低著頭走在後面，很久都沒說話。","阿凱小聲說：「成了……可有些底線還是別踩吧。」"],
    hateFail:["阿凱看著地面：「你看，硬拗是走不通的。」","阿凱搖搖頭，沒再說話。"],
    ask:["阿凱握緊工具袋，低聲說：「以前的事……等安全點我再跟你說。」","阿凱想了想：「先把眼前這道坎過去吧。」"]
  },
  gang:{
    likeOk:["阿豪咧嘴一笑：「這才像樣。」","阿豪拍了拍手：「成了！就該這麼乾脆。」"],
    likeFail:["阿豪哼了一聲：「沒成？但你敢上，我認你。」","阿豪拍了拍你的背：「下次叫我一起壓上去。」"],
    hateOk:["阿豪把外套往肩上一拉：「手軟可走不出這片霧。」","阿豪嘖了一聲：「成了？軟趴趴的。」"],
    hateFail:["阿豪抱著手臂：「你看，縮手縮腳還沒討到好。」","阿豪轉身看路：「別再猶豫了。」"],
    ask:["阿豪哼了一聲：「少廢話，先把眼前這關過了。」","阿豪抬下巴：「先站穩再問。」"]
  }
};

(function(){
  /* 記下上一動成敗，泡泡反應照它寫 */
  if (typeof storyAfterCheck === "function"){
    
    registerHookStage("storyAfterCheck", "story/voice:storyAfterCheck#13", 41.012, function(next){
      return function(special, outcome){
      try { if (S) S._outcome46 = outcome; } catch (e){}
      return next.apply(this, arguments);
    };
    });
  }
  /* NPC 台詞池：用過的原句不再出現，池子輪完就換成敗反應句 */
  if (typeof npcLineFor === "function"){
    
    registerHookStage("npcLineFor", "story/voice:npcLineFor#14", 41.013, function(next){
      return function(id){
      var line = next.apply(this, arguments);
      try {
        var tries = 0;
        while (line && BubbleCool.seen(line) && tries < 6){
          if (S._npcLineCount) S._npcLineCount[id] = (S._npcLineCount[id] || 0) + 1;
          line = next.apply(this, arguments);
          tries++;
        }
        if (line && BubbleCool.seen(line) && NPCS[id]){
          var n = NPCS[id], ok = BubbleCool.lastOk();
          var pool = ok
            ? [n.name + "看著你，點了點頭：「剛才那一下，不錯。」", n.name + "把話收了回去，只留下一句：「走吧，趁霧還沒合上。」"]
            : [n.name + "看了你一眼，沒多說什麼：「沒成也沒關係。路還在。」", n.name + "搖搖頭：「剛才那一下，霧記住了。你也記住。」"];
          line = BubbleCool.pick(pool) || line;
        }
        BubbleCool.mark(line);
      } catch (e){}
      return line;
    };
    });
  }
  /* 同行者 like/hate/ask：依成敗分池輪替，同一句一輪只出現一次；
     其他 NPC 泡泡原句重複時，同樣換成敗反應句 */
  
  registerHookStage("pushStory", "story/voice:pushStory#15", 41.014, function(next){
    return function(k, t, extra){
    try {
      if (S && S.mode !== "tavern" && k === "npc" && typeof t === "string"){
        var replaced = null;
        Object.keys(COMPANIONS).forEach(function(id){
          if (replaced) return;
          var C = COMPANIONS[id], kind = null;
          if (t === C.lines.like) kind = BubbleCool.lastOk() ? "likeOk" : "likeFail";
          else if (t === C.lines.hate) kind = BubbleCool.lastOk() ? "hateOk" : "hateFail";
          else if (t === C.lines.ask) kind = "ask";
          if (kind && COMP_REACT46[id] && COMP_REACT46[id][kind])
            replaced = BubbleCool.pick(COMP_REACT46[id][kind]);
        });
        if (replaced) t = replaced;
        else if (BubbleCool.seen(t)){
          var who = extra && extra.who ? String(extra.who).split(" · ")[0] : "對方";
          var ok = BubbleCool.lastOk();
          var pool = ok
            ? [who + "看著剛才的結果，點了點頭，沒再多說。", who + "把話嚥了回去，只說：「走吧。」"]
            : [who + "看了你一眼：「沒成也沒關係。路還在。」", who + "搖搖頭，轉身看向霧裡。"];
          t = BubbleCool.pick(pool) || t;
        }
        BubbleCool.mark(t);
      }
    } catch (e){}
    return next.call(this, k, t, extra);
  };
  });
  /* 同行者在場小動作：原句用過就換成敗反應，不重複 */
  if (typeof Tags === "object" && Tags.presentLine){
    
    registerHookStage("Tags.presentLine", "story/voice:Tags.presentLine#16", 41.015, function(next){
      return function(st, ev){
      var line = next.apply(this, arguments);
      try {
        if (line && BubbleCool.seen(line)){
          var ok = BubbleCool.lastOk();
          var pool = ok
            ? ["身邊的人跟上你的腳步，剛才那一下讓隊伍的氣氛鬆了一點。", "同行者看了你一眼，點點頭，繼續往前走。"]
            : ["身邊的人沒說話，只是把腳步放慢，等你緩過來。", "同行者看了看剛才的狼狽，默默走到了你前面探路。"];
          line = BubbleCool.pick(pool) || "";
        }
        if (line) BubbleCool.mark(line);
      } catch (e){}
      return line;
    };
    });
  }
})();


/* ---------- 五、升級／營火句池輪替 ---------- */
var LEVEL_N46 = [
  "霧在你腳邊打了個旋，三張命運牌浮起，牌面映著你的臉。選一張——這是你成長的形狀。",
  "腳邊的霧忽然靜下來，三張牌從霧裡升起，每一張都寫著一種以後的你。選一張。",
  "掌心的記號熱了一下，三張命運牌在你面前展開。霧在等你決定，自己要變成什麼樣子。"
];

var REST46 = [
  "你生起營火，煮了熱食，在火邊沉沉睡了一覺。醒來時霧還沒散，傷口卻不那麼疼了。",
  "火生起來的時候，你才發現自己有多累。熱食下肚，靠著背包就睡著了；醒來時，霧退開了一小圈。",
  "你把柴堆得穩穩的，火光把霧推在圈外。這一覺睡得很沉，夢裡沒有回聲，只有火星偶爾爆一聲。"
];

(function(){
  
  registerHookStage("pushStory", "story/voice:pushStory#17", 41.016, function(next){
    return function(k, t, extra){
    try {
      if (S && typeof t === "string"){
        if (k === "n" && t === LEVEL_N46[0]) t = BubbleCool.pick(LEVEL_N46) || t;
        else if (k === "res" && t === REST46[0]) t = BubbleCool.pick(REST46) || t;
        else if (k === "res" && t.indexOf("你用手邊食材煮出一鍋熱湯") === 0){
          t = BubbleCool.pick([
            "你用手邊食材煮出一鍋熱湯，暖意從胃裡散開。火邊這一夜，霧沒有靠近。",
            "熱湯下肚，肩膀慢慢鬆下來。你靠著背包睡了一覺，醒來時火還留著一點紅。",
            "你把乾糧掰進湯裡慢慢吃完。夜裡很安靜，只有火星偶爾爆一聲。"
          ]) || t;
        }
        else if (k === "res" && /^你翻開命運牌——〈.+〉。牌面化作細光沉進掌心，身體裡有什麼悄悄變了。$/.test(t)){
          var nm = t.match(/〈(.+)〉/)[1];
          var pool = [
            "你翻開命運牌——〈" + nm + "〉。牌面化作細光沉進掌心，身體裡有什麼悄悄變了。",
            "牌面在你指尖碎成細光，〈" + nm + "〉沉進掌心。你活動了一下手指，感覺和剛才不一樣了。",
            "〈" + nm + "〉的光沿著手臂爬上來，又慢慢退去。你站起身，腳步比來時穩。"
          ];
          t = BubbleCool.pick(pool) || t;
        }
      }
    } catch (e){}
    return next.call(this, k, t, extra);
  };
  });
})();
