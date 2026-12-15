/* ============================================================
   擴充（四十二）：依測試回報，從共同成因修
   成因一：沒有記下「實際發生了什麼」→ Facts：手記、說謊者、殘影的狀態都從紀錄推出，後面的文字照它寫
   成因二：輸入理解由關鍵字層依序搶答 → Understand：先看推理、反問、對象、裝備、玩笑，再交給判讀
   成因三：說明與規則各算各的 → 面板、大廳、裁定報告、自創權柄都改用同一份計算
   成因四：接了模型時，規則層前攔後補 → 說書人拿到整段結果，回來時整段替換
   成因五：文字拼接沒有文法 → 行動句先分出「動作」與「說出口的話」，代名詞照身分
   成因六：冷卻只算「幕」，守護者的回合不算 → 不佔幕的行動也讓冷卻往前走
   ============================================================ */

/* ---------- 成因一：實際發生的事 ---------- */
var Facts = (function(){
  var DESTROY = /(劈爛|劈碎|劈開|劈成|撕爛|撕碎|撕掉|撕成|燒掉|燒了|燒成|點火燒|丟掉|丟進|丟到|扔掉|扔進|扔到|踢進|踢到|毀掉|毀了|砸爛|砸碎|踩爛|踩碎|踩進)/;
  var UNREAD = /(不(打算|想|要|願|去|必)?(翻開|翻|讀|看|打開)|沒(有)?(翻開|翻|讀|打開)|懶得(翻|讀|看)|看都不看|連看都不看)/;
  var AMNESIA = /(失憶|忘了自己|不記得自己|記不得自己|沒有記憶|想不起自己)/;
  function hit(t, re){
    var m = re.exec(String(t || ""));
    return !!(m && !IntentParser._negated(String(t), m.index));
  }
  function lastCheck(skel){
    var L = (S && S.log) || [];
    for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check" && L[i].skel === skel) return L[i];
    return null;
  }
  function routeOf(e){ return (e && e.verdict && e.verdict.route) || ""; }
  /* 手記：毀掉、沒拿、沒翻開、讀過、讀得零碎、循著路標、對霧喊 */
  function journal(){
    if (!S || !S.acts) return "none";
    var e = lastCheck("act1"), a = S.acts[1];
    if (!e && !a) return "none";
    var t = String((e && e.input) || ""), r = routeOf(e);
    if (/^journal-destroy/.test(r) || (t && hit(t, DESTROY))) return "gone";
    if (/^disengage|cold-farewell/.test(r)) return "left";
    if (t && UNREAD.test(t)) return "unread";
    var idx = a ? a.idx : null;
    if (idx === 0) return a.ok ? "read" : "skimmed";
    if (idx === 1) return "followed";
    if (idx === 2) return "called";
    return a && a.ok ? "read" : "skimmed";
  }
  function hasJournal(){ return ["read","skimmed","followed","called","unread"].indexOf(journal()) >= 0; }
  /* 看過手記上的筆跡（讀過，或循著手記裡畫的路標） */
  function knowsHand(){ return ["read","skimmed","followed"].indexOf(journal()) >= 0; }
  function writer(){ return knowsHand() ? "寫手記的那個人" : "寫那一頁的人"; }
  /* 守護者前能拿來當線索的東西：只有真的讀到、看到、聽到的才算 */
  function clue(regionIdx){
    if (!S || !S.acts) return null;
    var a = S.acts[regionIdx + 1];
    if (!a || !a.ok) return null;
    if (regionIdx === 0){
      var j = journal();
      if (j === "gone" || j === "left") return null;
      return ["手記的線索", "路標旁的刻字", "霧裡的回答"][a.idx] || (j === "read" ? "手記的線索" : null);
    }
    if (regionIdx === 1) return ["界碑上的稱號", "界碑上的筆跡"][a.idx] || null;
    if (regionIdx === 2) return ["答應帶回的名字", "讀出的真名", "只信自己的判斷"][a.idx] || null;
    return null;
  }
  function clueNote(regionIdx){
    var c = clue(regionIdx);
    if (!c) return "";
    return { "手記的線索":"或手記裡讀到的事", "路標旁的刻字":"或路標旁刻著的字", "霧裡的回答":"或霧裡應你的那句話",
             "界碑上的稱號":"或界碑上讀到的事", "界碑上的筆跡":"或界碑上比對出的事",
             "答應帶回的名字":"或那一頁上寫的事", "讀出的真名":"或那一頁上讀出的名字", "只信自己的判斷":"或你自己的判斷" }[c] || "";
  }
  function canCite(regionIdx){ return !!clue(regionIdx); }
  function act3Fact(){
    var a = S && S.acts && S.acts[3];
    if (!a) return "讀過那一頁";
    var w = writer();
    return ["答應過把" + w + "的名字帶回家", "讀出了" + w + "的真名", "燒掉了那最後一頁"][a.idx] || "讀過那一頁";
  }
  /* 說謊的旅人：上一次實際怎麼收場（下一次見面時對方怎麼記得你） */
  function liarFoe(ok, idx, e){
    var r = routeOf(e);
    if (r === "trust") return ok ? "上次收了你引路費的" : "上次把你騙進死路的";
    if (/^disengage|cold-farewell/.test(r)) return "上次被你晾在路口的";
    if (idx === 0) return ok ? "上次被你當場拆穿的" : "上次把你騙進死路的";
    if (idx === 1) return ok ? "上次被你反將一軍的" : "上次跟你互相試探的";
    if (idx === 2) return ok ? "上次被你當場逼問的" : "上次被你質問卻沒說實話的";
    return ok ? "上次被你看穿的" : "上次把你騙進死路的";
  }
  /* 諾瓦：聽完了、聽了一半、轉身不理 */
  function nova(){
    var e = lastCheck("echo");
    if (!e) return "none";
    var r = routeOf(e);
    if (/^disengage|cold-farewell/.test(r) || e.intent === "flee") return "ignored";
    return (e.outcome === "success" || e.outcome === "crit") ? "listened" : "half";
  }
  function amnesia(){ return !!(S && S.charBg && AMNESIA.test(String(S.charBg))); }
  /* 事件描述：照目前的事實換掉不成立的句子 */
  function desc(sk, base){
    var d = String(base == null ? (sk && sk.desc) || "" : base);
    try {
      if (!S || S.mode === "tavern" || !sk) return d;
      var j = journal();
      if (sk.id === "act2" && !knowsHand()){
        d = d.replace("是手記上的筆跡：", (j === "called" || j === "unread")
          ? "字跡說不上來在哪見過，只認得旁邊那枚記號："
          : "字跡你沒見過，旁邊畫著同一枚記號：");
      }
      if (sk.id === "act3" && !knowsHand()){
        d = d.replace("被撕掉的那一頁夾在{place}的石縫裡，像在等你。", "一頁被撕下來的紙夾在{place}的石縫裡，像有人特意留給你。紙上寫著：");
      }
      if (sk.id === "chain_echo2" && nova() === "ignored"){
        d = d.replace("「上次那句話，我說了一半。」", "「上次你沒停下來。這次，聽我說完。」");
      }
      if (sk.id === "rift" && amnesia()){
        d = d.replace("光裡隱約是你房間的一角——桌角、燈影，近得讓人喉嚨發緊。", "光裡隱約是一個房間的一角——桌角、燈影。你想不起那是哪裡，喉嚨卻先發緊了。")
             .replace("光裡還是你房間的一角，這一次，桌上的燈亮著。", "光裡還是那個房間的一角，這一次，桌上的燈亮著。你還是想不起那是哪裡。");
      }
    } catch (err){}
    return d;
  }
  return { journal:journal, hasJournal:hasJournal, knowsHand:knowsHand, writer:writer, clue:clue, clueNote:clueNote,
           canCite:canCite, act3Fact:act3Fact, liarFoe:liarFoe, nova:nova, amnesia:amnesia, desc:desc,
           DESTROY:DESTROY, destroyed:function(t){ return hit(t, DESTROY); }, lastCheck:lastCheck };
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
      a3.options[1].t = "從字裡讀出寫這一頁的人真正的名字";
      a3.name = "被撕下的最後一頁"; a3.actorLabel = "被撕下的最後一頁";
      (SUGGESTION_SETS.act3 || []).forEach(function(c){ var k = oldL.indexOf(c.text); if (k >= 0) c.text = a3.options[k].t; });
      if (EVENT_HINTS.act3) EVENT_HINTS.act3 = "這一頁說，守在門前的就是寫下它的人。答應帶那個名字回家、讀出真名，或燒掉這一頁。";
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
  var sf = storyFill;
  storyFill = function(t){
    var r = sf.apply(this, arguments);
    return String(r).indexOf("{writer}") >= 0 ? String(r).replace(/\{writer\}/g, Facts.writer()) : r;
  };
})();

/* 守護者對手記的那句話：照手記的實際下落說 */
(function(){
  var ag = actGuardianLine;
  actGuardianLine = function(){
    var i = S.regionIdx, a = S.acts[i + 1], g = regionNow().guardian;
    if (!a) return null;
    if (i === 0){
      var j = Facts.journal();
      if (j === "gone") return "「那本手記，你丟在路上了。」" + g + "說，「寫的人也從這裡走過，問過我同一個問題。你不想知道他問了什麼，那就自己回答。」";
      if (j === "left") return "「你從那本手記旁邊走過去了。」" + g + "說，「寫的人也從這裡走過。他留下的話，你沒有帶來。」";
      if (j === "unread" || j === "called") return "「你懷裡那本手記，你沒有翻開。」" + g + "說，「寫的人也從這裡走過，問過我同一個問題。」";
    }
    if (i === 2 && a.idx == null) return "「那一頁你讀過了。」" + g + "說，「讀完之後怎麼對待它，你沒有說，霧也就不替你說。」";
    return ag.apply(this, arguments);
  };
})();

/* 幕間銜接：碎片還沒拿到時不說「碎片在發燙」；沒看過那種字跡就不說「熟悉的字跡」；失憶的旅人認不得自己的房間 */
(function(){
  var lu = Bridge.lure, tg = Bridge.toGuardian;
  Bridge.lure = function(ev){
    var id = ev && ev.skel ? ev.skel.id : "";
    if (S && S.mode !== "tavern"){
      if (id === "act3" && !Facts.knowsHand()) return "石縫裡有一角紙片在風裡抖，像有人特意把它留在這裡。";
      if (id === "rift" && Facts.amnesia()) return "空氣裡忽然有一股不屬於這裡的味道，像舊書。你說不上來在哪聞過，腳卻先停了下來。";
      if (id === "act2" && Facts.journal() === "gone") return "路邊有一塊被人特意擺正的石頭，上面刻著你掌心那枚記號。";
    }
    return lu.apply(this, arguments);
  };
  Bridge.toGuardian = function(R){
    var r = tg.apply(this, arguments);
    if (S && !S.shards && /背包裡的碎片從剛才就一直在發燙/.test(r))
      r = "你身上還沒有碎片，可越往" + R.name + "深處走，掌心那枚記號越燙，像在回應深處的什麼。你順著它走，路越來越窄，兩旁的岔路一條一條消失。";
    return r;
  };
})();

/* 上一幕的後果：照實際的去留寫（誰跑了、誰被晾在身後、手記在哪） */
(function(){
  var rs = rememberScene;
  rememberScene = function(cfg, outcome){
    rs.apply(this, arguments);
    try {
      var ok = outcome === "success" || outcome === "crit";
      var eff = ok ? cfg.sEff : cfg.fEff;
      S._lastScene.route = cfg.verdictRoute || (cfg.verdict && cfg.verdict.route) || null;
      S._lastScene.intent = cfg.intent || null;
      S._lastScene.option = cfg.verdict ? cfg.verdict.option : null;
      S._lastScene.fled = /(趁亂跑|嚇跑|跑了|溜了|逃走了|一溜煙)/.test(String((eff && eff.text) || ""));
    } catch (err){}
  };
  var pc = prevConsequence;
  prevConsequence = function(prev, nextNpcId, R){
    try {
      if (prev && !(prev.npcId && nextNpcId && prev.npcId === nextNpcId)){
        var away = /^disengage|cold-farewell/.test(prev.route || "");
        if (prev.npcId === "rim" && prev.skelId !== "merchant"){
          var settled = prev.skelId === "chain_liar3" && (prev.outcome === "success" || prev.outcome === "crit");
          if (prev.fled) return "莉姆早就跑得不見人影，霧裡只剩你一個人的腳步聲。";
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
    return pc.apply(this, arguments);
  };
})();

/* 連鎖：下一次見面時對方記得的是你實際做的事 */
(function(){
  if (typeof CHAIN_NEXT !== "object") return;
  CHAIN_NEXT.liar = function(ok, idx, e){
    queueChain("chain_liar2", Facts.liarFoe(ok, idx, e), "liar", 3, e.npcId);
  };
  CHAIN_NEXT.echo = function(ok, idx, e){
    var r = (e && e.verdict && e.verdict.route) || "";
    var foe = /^disengage|cold-farewell/.test(r) ? "上次被你丟在身後的" : (ok ? "上次聽你說完話的" : "上次沒能把話說完的");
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
                  "對方沒再多說什麼。你走開時回頭看了一眼，那人還站在原地，像在想下一步該怎麼辦。",
                  "事情沒有照你想的走。對方別開臉，你也沒再多說。"]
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
  var vr = Verdict.route;
  Verdict.route = function(sk, intentId, text, parse){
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
    return vr.apply(this, arguments);
  };
})();

/* ---------- 成因二：先弄懂這句話在做什麼，再交給判讀 ---------- */
var Understand = (function(){
  var SPEECH = /(回應|回答|問|反問|說|告訴|喊|呼喚|安慰|唱|講|叫)/;
  var TAG_Q = /(吧[？?]|對吧|不是嗎|難道|是不是)/;
  var ATTACK_V = /(拔出|拔劍|抽出|指向|挑戰|砍|劈|刺|攻擊|揮劍|揮刀)/;
  var JOKE = /(開玩笑|說笑|笑話|玩笑|逗(你|他|她|大家|對方))/;
  var PAY = /(照價|不講價|原價|不殺價|不還價|不討價|不議價)/;
  var TRUST = /(信你|相信你|跟你走|走你說的|照你說的走|聽你的)/;
  var VERB_CLASS = [
    [/(挑戰|決鬥|交手|動手|出手|拔出|拔刀|揮劍|揮刀|砍|劈|刺向|撲向|衝向)/, "attack"],
    [/(讀到|看出|看穿|識破|發現|想通|明白了|意識到|推斷|證明|證據|原來|不是.{1,8}而是|不是.{1,8}，?是)/, "think"],
    [/(回應|回答|反問|告訴|呼喚|安慰|唱|講|喊|問|說)/, "talk"],
    [/(翻|找|查看|檢查|搜|觀察|端詳|打量|摸索)/, "search"],
    [/(扶|包紮|攙|拉一把)/, "help"]
  ];
  function routeHit(sk, t){
    var routes = (sk && TEXT_ROUTES[sk.id]) || [];
    for (var i = 0; i < routes.length; i++){
      var re = new RegExp(routes[i][0].source, "g"), m;
      while ((m = re.exec(t)) !== null){
        if (!IntentParser._negated(t, m.index)) return routes[i][1];
        if (m.index === re.lastIndex) re.lastIndex++;
      }
    }
    return null;
  }
  function setIntent(parse, id, why){
    /* 被換掉的主要意圖是讀錯的，不留成「順手想做」的事 */
    var wrong = parse.intent && parse.intent !== id ? parse.intent : null;
    parse.intent = id;
    parse.intents = [{ id:id }].concat((parse.intents || []).filter(function(x){ return x && x.id !== id && x.id !== wrong; }));
    (parse._understood = parse._understood || []).push(why);
  }
  function prepare(text, parse){
    if (!S || !parse || parse.cheat || parse.modern || S.mode === "tavern" && false) return parse;
    var t = String(text || ""), sk = S.current && S.current.skel ? S.current.skel : null;
    try {
      var inScene = S.phase === "event" && sk, atGate = S.phase === "guardian";
      /* 0. 關鍵字表沒有收錄的動詞，不等於看不懂：按動詞的種類補上最接近的做法 */
      if (!parse.intent && (inScene || atGate) && !parse.question){
        for (var vc = 0; vc < VERB_CLASS.length; vc++){
          var mm = t.search(VERB_CLASS[vc][0]);
          if (mm >= 0 && !IntentParser._negated(t, mm)){ setIntent(parse, VERB_CLASS[vc][1], "verb-class"); parse.unknown = false; break; }
        }
      }
      /* 1. 推理優先：說出了破綻或證據，就是在推理，不是在發問 */
      if (inScene || atGate){
        var lj = LogicJudge.judge(t, atGate ? "guardian" : sk.id, regionNow().id);
        if (lj.pass){
          if (parse.question){ parse.question = false; parse.askedAlso = false; }
          if (!parse.intent) setIntent(parse, "think", "reasoning");
          parse.rest = false;
        }
      }
      /* 2. 反問句（「……是假的吧？」）帶著明確的做法時，是行動不是提問 */
      if (inScene && parse.question && TAG_Q.test(t) && routeHit(sk, t) != null){
        parse.question = false; if (!parse.intent) setIntent(parse, "talk", "tag-question");
      }
      /* 3. 沒有人可以回答時，對著樹洞、殘影、霧說話是「說話」這個行動 */
      if (inScene && parse.question && !(S.current.npcId) && (SPEECH.test(t) || (typeof Teller === "object" && Teller.on))){
        parse.question = false; setIntent(parse, "talk", "speak-to-scene");
      }
      /* 4. 句子裡提到手上的裝備，不等於要裝備它：拔劍指向、拿劍劈，是動作 */
      if (parse.item && ITEMS[parse.item] && !ITEMS[parse.item].use && !(typeof EQUIP_VERB_RE !== "undefined" && EQUIP_VERB_RE.test(t))){
        delete parse.item;
        if (ATTACK_V.test(t) && !IntentParser._negated(t, t.search(ATTACK_V))) setIntent(parse, "attack", "weapon-in-action");
      }
      /* 5. 玩笑話不是休息，也不是治療 */
      if (JOKE.test(t) && !IntentParser._negated(t, t.search(JOKE)) && parse.intent !== "attack"){
        parse.rest = false; setIntent(parse, "talk", "joke");
      }
      /* 6. 照價買：商人那一幕的付錢，不是殺價 */
      if (inScene && sk.id === "merchant" && (PAY.test(t) || (/買/.test(t) && /金幣/.test(t) && !BARGAIN_RE.test(t)))){
        parse.question = false; setIntent(parse, "trade", "pay");
      }
      /* 7. 說謊的旅人：相信對方、跟著走，也是一種做法 */
      if (inScene && sk.id === "liar" && TRUST.test(t) && !parse.intent){ parse.question = false; setIntent(parse, "talk", "trust"); }
      /* 8. 主線第一幕：毀掉手記 */
      if (inScene && sk.id === "act1" && Facts.destroyed(t) && !parse.intent){ parse.question = false; setIntent(parse, "attack", "destroy"); }
      /* 9. 句子的主要動作是說話（回應、問、告訴……），姿勢動詞（蹲、走到）只是陪襯 */
      if ((inScene || atGate) && !parse._understood && SPEECH.test(t) && !ATTACK_V.test(t) && !JOKE.test(t) &&
          (!parse.intent || parse.intent === "move" || parse.intent === "sneak") && !IntentParser._negated(t, t.search(SPEECH))){
        parse.question = inScene && S.current.npcId ? parse.question : false;
        setIntent(parse, "talk", "speech-main");
        parse.intents = parse.intents.filter(function(x){ return x.id !== "move" && x.id !== "sneak"; });
      }
      if (parse._understood && S.log) S.log.push({ turn:S.turnsUsed + 1, type:"understand", input:t, how:parse._understood.slice() });
    } catch (err){ if (window.console) console.error(err); }
    return parse;
  }
  return { prepare:prepare };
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
  var lj = LogicJudge.judge;
  LogicJudge.judge = function(text, skelId, regionId){
    var r = lj.apply(this, arguments);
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
  var nl = npcLineFor;
  npcLineFor = function(id){
    var r = roleOf(id);
    if (!r) return nl.apply(this, arguments);
    var arr = r.lines[attTier(S.attitudes[id])] || r.lines.mid;
    var n = (S._npcLineCount && S._npcLineCount[id]) || 0;
    return arr[n % arr.length];
  };
  if (typeof Teller === "object" && Teller.persona){
    var pe = Teller.persona;
    Teller.persona = function(npcId){
      var out = pe.apply(this, arguments), r = roleOf(npcId);
      if (r && out){ out.title = r.title; out.samples = r.lines.mid.slice(0, 3); }
      return out;
    };
  }
  var na = npcAnswer;
  npcAnswer = function(text, npcId){
    var a = na.apply(this, arguments), r = roleOf(npcId);
    try {
      if (r && r.off.test(a)){
        S._roleAnsN = (S._roleAnsN || 0) + 1;
        a = r.answers[S._roleAnsN % r.answers.length];
      }
    } catch (err){}
    return a;
  };
  /* 所有寫進故事的 NPC 台詞都經過 pushStory：在這裡統一換掉不屬於這個角色的稱號與台詞 */
  var ps = pushStory;
  pushStory = function(k, t, opts){
    try {
      if (S && S.current && S.current.npcId && opts && opts.who){
        var id = S.current.npcId, r = roleOf(id), n = NPCS[id];
        if (r && n && opts.who.indexOf(n.name + " · ") === 0){
          opts = Object.assign({}, opts, { who:n.name + " · " + r.title });
          if (k === "npc" && r.off.test(String(t))){ S._roleAnsN = (S._roleAnsN || 0) + 1; t = r.answers[S._roleAnsN % r.answers.length]; }
        }
      }
    } catch (err){}
    return ps.call(this, k, t, opts);
  };
  return { roleOf:roleOf };
})();

/* 對不在身邊的同伴做事（「盛一碗遞給洛恩」）：先說清楚人不在 */
(function(){
  var h = CompanionTalk.handle;
  var DIRECT = /(給|跟|和|與|陪|對|幫|替|向|叫|喊|找|讓|請|遞|交給|帶)\s*$/;
  CompanionTalk.handle = function(text, parse){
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
    return h.apply(this, arguments);
  };
})();

/* ---------- 成因三：說明與規則用同一份計算 ---------- */
function skillFits(sk, attr){
  if (!sk) return false;
  if (sk.attrs && sk.attrs.length) return sk.attrs.indexOf(attr) >= 0;
  return sk.attr === "all" || sk.attr === attr;
}
function skillAttrName(sk){
  if (sk && sk.attrs && sk.attrs.length) return sk.attrs.map(function(a){ return ATTR_NAME[a]; }).join("或");
  return sk && sk.attr === "all" ? "任意" : ATTR_NAME[sk.attr];
}
/* 自創權柄：寫了幾點、哪個屬性、付出什麼代價，就照寫的算（仍受等級上限） */
(function(){
  var ev = SkillEvaluator.evaluate;
  var WORDS = [["力",/力量/],["敏",/敏捷/],["智",/智力|智慧/],["魅",/魅力/],["感",/感知/]];
  SkillEvaluator.evaluate = function(name, desc, level){
    var v = ev.apply(this, arguments);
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
})();
/* 裁定報告：條目不編號，標題加粗 */
function authRow(r){
  var s = String(r).replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/, ""), i = s.indexOf("：");
  if (i > 0 && i <= 10) return "<b>" + esc(s.slice(0, i)) + "</b>：" + esc(s.slice(i + 1));
  return esc(s);
}
/* 回大廳：大廳裡有「接著走這一趟路」，試煉之門會先提醒正在進行的一趟 */
(function(){
  function hasSave(){ try { return !!localStorage.getItem(SAVE_KEY); } catch (e){ return false; } }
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
  var sh = showHallHome;
  showHallHome = function(){
    var r = sh.apply(this, arguments);
    try {
      var b = resumeBtn(), on = hasSave();
      if (b){
        b.hidden = !on;
        if (on){
          var info = "";
          try { var sv = JSON.parse(localStorage.getItem(SAVE_KEY)); if (sv && sv.charName) info = sv.charName + " · 第 " + ((sv.turnsUsed || 0) + 1) + " 幕"; } catch (e){}
          b.querySelector(".hr-sub").textContent = info;
        }
      }
      var g = $("btn-trial-gate");
      if (g){ g.removeAttribute("data-confirm"); var p = g.querySelector(".tg-plain"); if (p) p.textContent = on ? "重新開始一趟" : "開始冒險"; }
    } catch (err){}
    return r;
  };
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
    if (isCard || /^(用|以|把|將|先|再|跟|和|向|對|替|幫|往|朝)/.test(raw) && !/[你妳您？?]/.test(raw)) return narrate(raw) + end;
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
  var ar = afterResolution;
  afterResolution = function(special, outcome){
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
    return ar.apply(this, arguments);
  };
})();

/* ---------- 不屬於共同成因：抽屜、狀態列、版面 ---------- */
(function(){
  try {
    var d = $("drawer"), b = $("drawer-backdrop");
    if (b && b.parentNode !== document.body) document.body.appendChild(b);
    if (d && d.parentNode !== document.body) document.body.appendChild(d);
  } catch (err){}
  var css = document.createElement("style");
  css.id = "style-42";
  css.textContent = [
    "#drawer{ width:min(430px,100vw); max-width:100vw; box-sizing:border-box; }",
    "#drawer .drawer-head, #drawer .head-acts{ flex-wrap:wrap; gap:6px; }",
    "#drawer *{ max-width:100%; box-sizing:border-box; }",
    ".hpwrap .hpk{ font-size:.72rem; letter-spacing:.08em; margin-right:4px; opacity:.8; }",
    ".suptag b{ margin-left:3px; }",
    /* 去 AI 感：敘事用書頁的襯線字、行距放寬；少一點金框與光暈 */
    "#story .res, #story .n, #story p, .dlg-text{ font-family:'Noto Serif TC','Source Han Serif TC','Songti TC',serif; line-height:1.85; }",
    ".choice-btn, .card, .vc-row{ box-shadow:none !important; }",
    ".choice-btn{ border-color:rgba(60,45,30,.45); }",
    ".item-name, .cc-item, .start-item{ white-space:nowrap; }",
    ".choices-grid.four, #choices .grid4{ display:grid; grid-template-columns:1fr 1fr; gap:8px; }",
    ".hall-resume{ display:flex; flex-direction:column; align-items:center; gap:2px; margin:0 auto 12px; padding:10px 22px; border:1px solid currentColor; background:transparent; color:inherit; font:inherit; cursor:pointer; letter-spacing:.12em; }",
    ".hall-resume[hidden]{ display:none; }",
    ".hall-resume .hr-sub{ font-size:.78rem; opacity:.75; letter-spacing:0; }",
    ".vc-row b{ font-weight:700; }"
  ].join("\n");
  document.head.appendChild(css);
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
