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
         guardian:["就差一點。守護者的光晃了一下，像是聽進去了一半。",
                    "就差一點。守護者沉默得比平常久，碎片的光微微一顫。"],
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


/* ---------- 二、守護者專屬試煉成功句依區域×路線分池 ---------- */
var TRIAL_PASS46 = {
  forest:[
    "你把旅途中的故事說給古樹聽，銀鈴在枝葉間輕輕響了一聲。根鬚讓開一條路，碎片垂到你掌心。",
    "年輪上的古文字被你一一讀懂，樹皮深處傳來木頭舒展的輕響。古樹之靈垂下枝條，碎片落在你手裡。",
    "你攀上樹冠摘下銀鈴，鈴聲驚起一林霧鳥。古樹之靈睜開眼睛，碎片的光從葉縫裡落進你掌心。"
  ],
  ruins:[
    "謎語的答案落了地，石像衛兵胸口的凹槽緩緩打開。碎片帶著石頭的涼意，躺進你掌心。",
    "巨石門被你推開一道縫，封印的灰塵簌簌落下。石像衛兵側身讓路，門縫裡漏出一線碎片的光。",
    "你從機關的間隙穿過去，箭矢擦著衣角釘進石壁。石像衛兵收起武器，碎片落入你掌心。"
  ],
  market:[
    "價錢談到掮客心服口服，天平第一次停得穩穩的。他把碎片推過桌面：「這一筆，你贏了。」",
    "契約裡的陷阱條款被你一條條挑出來，掮客的笑容僵了一瞬。碎片被他親手放進你掌心。",
    "你露的一手讓攤子周圍安靜下來，掮客不敢再耍花樣。他收起天平，碎片推到你面前。"
  ],
  lake:[
    "你直視倒影說出真心話，水面輕輕震了一下。倒影伸出手，碎片在兩隻手之間發亮，落進你掌心。",
    "幻象被你看穿，水面下的真路浮了上來。你涉水走過去，碎片就躺在湖心石上。",
    "你潛入湖底取回銀鏡，鏡面映出你的臉。湖中倒影點了點頭，碎片浮上水面，落進你手裡。"
  ],
  mountain:[
    "你頂住狂風一步步走完隘口，風在最後一刻讓開了路。風暴巨鷹收起翅膀，碎片落入你掌心。",
    "上升氣流托著你躍過斷崖，碎石在腳下滾落。巨鷹的影子掠過，碎片的光落在你手邊。",
    "你模仿鷹鳴，山風把聲音送得很遠。風暴巨鷹俯衝下來又拉起，碎片被風送進你掌心。"
  ],
  city:[
    "你以完整的王室禮儀覲見，無冕之王從王座上站起身。水面映出你的臉，碎片被他親手交到你手裡。",
    "封印銘文被你逐字解開，王座廳的水退了一寸。無冕之王側身讓路，碎片在王座扶手上發亮。",
    "威壓如牆壓來，你一步也沒退。水面平靜下來，無冕之王點了點頭，碎片落入你掌心。"
  ]
};

var TRIAL_FAIL46 = [
  "試煉的門檻把你震退，你扶著膝蓋喘氣——",
  "霧牆把你推回原點，耳邊嗡嗡作響。守護者沒有催你，只是等你換一種走法。",
  "你退回門檻外站穩，掌心還麻著。這一次沒走完，但路的形狀你記住了。"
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


/* ---------- 三、開場合併：目標只講一次，手記鉤子先亮 ---------- */
(function(){
  if (typeof wovenOpening === "function"){
    wovenOpening = function(){
      var R = regionNow();
      return "主神的聲音退去，只留下你的名字——" + S.charName +
        "，和來歷「" + S.charBg + "」。弱點〈" + S.weakness.name +
        "〉也跟著來了。三枚歸還碎片散在三片土地深處，集齊它們，歸還之門才會打開；你說過的每一句話，都會有人記得。";
    };
  }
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
              S.story[i].t = "霧散開一條路，你站在" + R.name + "邊緣。" + REGION_CLUES[R.id] +
                "";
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
  if (typeof eventOpening === "function"){
    
    registerHookStage("eventOpening", "story/voice:eventOpening#12", 41.011, function(next){
      return function(ev){
      try {
        if (S && S.mode !== "tavern" && S.turnsUsed === 0 && ev && ev.skel && ev.skel.id === "act1"){
          return "石縫裡卡著一本被霧泡軟的手記，封面記號和你掌心一模一樣。" +
            "第一頁只有一句話：「碎片不是鑰匙。」下一行被劃掉了，劃得很用力，紙都破了。你醒來前最後聽見的，是水壺燒開的尖叫，和媽媽在廚房喊你的名字，喊到一半，聲音就斷了。";
        }
      } catch (e){}
      return next.apply(this, arguments);
    };
    });
  }
})();


/* ---------- 四、泡泡冷卻＋依上一動成敗反應 ---------- */
var COMP_REACT46 = {
  bard:{
    likeOk:["洛恩撥了一下接好的弦：「這一段，要寫進歌裡。」","洛恩笑出聲，琴聲跟著輕快起來：「成了。這一幕值得一個副歌。」","洛恩把剛才那一下記在琴頸上：「好，這句我收下了。」"],
    likeFail:["洛恩沒笑，只是把弦調緊：「沒成也沒關係，這一段我照樣寫——寫你沒退。」","洛恩低聲哼了半句，又停下：「剛才那一下，歌裡會記得。」"],
    hateOk:["洛恩的琴沒有響。過了一會兒才說：「成了是成了……這一段，我不知道該怎麼唱。」","洛恩別開臉：「你贏了。歌裡這一段，我先空著。」"],
    hateFail:["洛恩抱緊琴，聲音很輕：「你看，連霧都不站在那邊。」","洛恩搖搖頭，斷弦在指間晃：「這一段，我唱不下去。」"],
    ask:["洛恩撥了一下斷過的弦：「這個問題值一首歌，可惜不是現在唱。」","洛恩歪著頭想了想：「等走完這段路，我用歌回答你。」"]
  },
  hunter:{
    likeOk:["薩爾把弓弦拉緊又放鬆：「不錯。你不怕。」","薩爾點了一下頭：「乾淨俐落。這樣走，活得久。」"],
    likeFail:["薩爾吐掉嘴裡的草根：「沒成。但你沒跑，這點算數。」","薩爾看了一眼你的手：「抖成這樣還站著。行。」"],
    hateOk:["薩爾吐掉嘴裡的草根：「又躲？霧裡躲得掉一次，躲不掉一輩子。」","薩爾把弓往背後一甩：「成了？靠躲成的，不算。」"],
    hateFail:["薩爾冷冷看著你：「躲成這樣，還不是沒躲掉。」","薩爾轉身看路：「下次站穩了再說話。」"],
    ask:["薩爾的目光沒離開前方：「問題留到火堆邊再說。現在先看路。」","薩爾蹲下來摸了摸地面：「問路之前，先看腳下。」"]
  },
  thief:{
    likeOk:["琪可吹了聲口哨：「你這人，越來越對我胃口了。」","琪可眼睛發亮：「成了！這一手，我得學起來。」"],
    likeFail:["琪可聳聳肩：「沒成啊？不過你這膽子，我喜歡。」","琪可拍拍你的肩：「差一點。下次我幫你望風。」"],
    hateOk:["琪可翻了個白眼：「又來？好人在霧裡活不長的。」","琪可撇嘴：「成了是成了，無聊也是真無聊。」"],
    hateFail:["琪可抱著手臂：「你看，做好人還沒做成。」","琪可嘆氣：「早聽我的，哪會這樣。」"],
    ask:["琪可聳聳肩：「問我？我只知道哪裡有錢、哪裡有麻煩——眼前這個是麻煩。」","琪可轉著髮夾：「問題可以問，答案要收錢。」"]
  },
  mason:{
    likeOk:["鐸摸了摸腰間的鑿子：「師傅也會這樣做。」","鐸眼睛亮起來：「成了……師傅說，這就叫站得穩。」"],
    likeFail:["鐸低聲說：「沒成也沒關係。石頭也不是一次就刻好的。」","鐸把鑿子握緊：「剛才那一下，我記住了。下次我幫你頂著。」"],
    hateOk:["鐸低著頭走在後面，很久都沒說話。","鐸小聲說：「成了……可是師傅說，有些事不能這樣成。」"],
    hateFail:["鐸看著地面：「你看，硬來是刻不出好石頭的。」","鐸搖搖頭，沒再說話。"],
    ask:["鐸握緊腰間的鑿子，低聲說：「師傅的事……等這段路走完，我再慢慢跟你說。」","鐸想了想：「我只懂石頭。石頭說，往前走。」"]
  },
  gang:{
    likeOk:["灰牙咧開缺了門牙的嘴：「這才像樣。」","灰牙大笑，霧狼幫跟著起鬨：「成了！這才是頭狼的樣子。」"],
    likeFail:["灰牙哼了一聲：「沒成？但你敢上，老子認你。」","灰牙拍拍你的背，力道大得你踉蹌一步：「下次帶上我們。」"],
    hateOk:["灰牙把狼皮往肩上一甩：「手軟的人帶不動霧狼幫。」","灰牙啐了一口：「成了？軟趴趴的成了。」"],
    hateFail:["灰牙抱著手臂：「你看，手軟還沒撈到好。」","灰牙轉身就走：「霧狼幫不跟這樣的人。」"],
    ask:["灰牙哼了一聲：「少廢話，先把眼前這關過了。」","灰牙咧嘴：「問老子？先打贏再說。」"]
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
        if (line && BubbleCool.seen(line)){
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
