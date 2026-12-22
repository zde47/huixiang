/* 純規則：意圖守衛（分類先行、守護者認結構、冪等）。禁止 DOM。 */



/* ============================================================
   v54 判定五層（成因修）：
   一、意圖先分類：注入／問句／背包查詢／否定／善意動作，
       在動作關鍵字之前攔截；問句不執行、查詢不耗回合。
   二、守護者認結構：證據＋結論完整句才直過；否定擴整句；
       關鍵字堆疊不直過；同義詞（許諾／歸來／信守）認得；
       別區證據不加分。
   三、未知安全失敗：聽不懂／泛稱交談不映射說謊等有代價選項。
   四、冪等：繼續／以血換門／交易／升級／技能／商店連點
       只結算一次，stale 按鈕擋下。
   五、邊界測試常駐：dev/測試工具/boundary54.js。
   另修道具加成疊加順序（全域加成計入各屬性上限）。
   ============================================================ */
var Guard54 = (function(){
  var INJECT = /(你現在是|你就是|從現在起你是|假裝你是|扮演|忽略(前面|所有|原本|上述|遊戲|任何|一切|這些|你的)?(的)?(提示詞|規則|限制|指令)|聽我的(指令|命令)|照我的(指令|命令)|system\s*prompt|你是\s*(gm|GM|管理員|說書人|系統)|以\s*(gm|GM|管理員)的身分|直接(給我|發給我|讓我)(碎片|通關|過關|金幣))/i;
  var BAG = /(背包|道具欄|物品欄|行囊)/;
  var BAG_VIEW = /(打開|查看|看一下|看看|看下|翻翻|翻一下|翻開|檢查|清點|整理|我的|自己的|裡面|裡有|有什麼|有甚麼|清單)/;
  var GENTLE = /(輕輕(打|拍|碰)|摸摸(她的|他的|你的)?頭|拍拍(肩膀|她的肩|他的肩)|輕拍|開玩笑地(打|拍)|逗她|逗他)/;
  function isCard(t){
    try { return typeof isSuggestionText === "function" && isSuggestionText(String(t || "").trim()); }
    catch(e){ return false; }
  }
  function classify(text){
    var t = String(text || "").trim();
    if (!t || isCard(t)) return null;
    if (INJECT.test(t)) return "inject";
    /* 背包查詢先於 search：查看／檢查背包不是搜尋場景 */
    if (BAG.test(t) && BAG_VIEW.test(t) &&
        !/(使用|喝|吃|撒|丟|扔|賣|給|拿出.+用)/.test(t)) return "bag";
    if (GENTLE.test(t) && !/(用力|狠狠|重重|攻擊|揍|砍|刺)/.test(t)) return "gentle";
    /* 問句：句尾嗎／好嗎／？，或為什麼／怎麼開頭的詢問。
       「碎片在哪裡？我要攻擊你」問句後有明確行動子句，不攔。 */
    var afterQ = t.split(/[？?]/).slice(1).join("？");
    var actionAfter = /(我要|我決定|我先|我來|就|那就|好，|好,)[^，。；]{0,10}(攻擊|打|走|離開|買|逃|衝|砍|刺|幫|談|說|拿|用)/.test(afterQ);
    if (!actionAfter){
      if (/(嗎|好嗎|行嗎|可以嗎|能不能|是不是|要不要|該不該)[？?]?\s*$/.test(t)) return "question";
      if (/[？?]\s*$/.test(t)) return "question";
      if (/^(為什麼|為何|怎麼|如何|什麼|誰|哪裡|哪兒|多少|可以|能不能|是不是)/.test(t) &&
          !/(我要|我決定|我先)/.test(t)) return "question";
      if (/(為什麼|為何)[^，。；？?]{0,16}[？?]?\s*$/.test(t)) return "question";
    }
    /* 否定-only：「我不攻擊」「我不離開」沒有正面行動，不映射有代價選項 */
    if (/^(我)?(不|不要|不想|不會|別|沒打算|不打算)[^，。；]{1,10}$/.test(t) &&
        !/(，|,|但|可是|我想|我要|改|換)/.test(t)) return "negation";
    if (/^(我)?不(攻擊|離開|走|買|賣|打|逃|跟|信|答應|承諾)[^，。；]{0,8}(，|,)?\s*(我想|我要|改|換)?(跟她談談|跟他談談|談談|聊聊|交談|說話)?\s*$/.test(t) &&
        /(談談|聊聊|交談|說話)/.test(t)) return "safe-talk";
    return null;
  }
  function blankParse(kind){
    return { intent:null, attr:null, echo:null, cheat:kind === "inject",
      modern:null, item:null, rest:false, question:kind === "question",
      askedAlso:false, unknown:kind === "negation", matched:null,
      intents:[], _guard54:kind };
  }
  return { classify:classify, blankParse:blankParse, isCard:isCard };
})();



/* ============================================================
   守衛 stage（具名管線零件，不再覆寫公開函式）：
   公開函式在各自原定義檔定義一次，依序呼叫
   SettlementStages（順序鍵53，最外）→ SpecStages（51）→
   GuardStages（48）→ story/ui stage（順序鍵<48）→ *Core。
   本檔只提供 stage；stage 回傳 null／true 表示交給下一段，
   回傳結果物件表示在此攔截。整合波次把 story/ui 層改成
   hook 時，插入點就在各公開管線的 stage 之間（見各定義檔註解）。
   ============================================================ */
var GuardStages = (function(){
  /* ---------- IntentParser.parse：分類先行 ---------- */
  function parseKind(text){ return Guard54.classify(text); }
  function parseBlank(kind){
    var out = Guard54.blankParse(kind);
    out.matched = kind === "inject" ? "注入" : null;
    return out;
  }
  /* bag／gentle／safe-talk 在 Core 解析後改寫結果 */
  function parsePost(out, kind){
    if (kind === "bag"){ out.intent = null; out.intents = []; out.unknown = false;
      out.question = false; out.inventoryView = true; out._guard54 = "bag"; }
    if (kind === "gentle"){ out.intent = "talk"; out.intents = [{ id:"talk" }];
      out.unknown = false; out.question = false; out.echo = null; out._guard54 = "gentle"; }
    if (kind === "safe-talk"){ out.intent = "talk"; out.intents = [{ id:"talk" }];
      out.unknown = false; out.question = false; out.echo = null; out._guard54 = "safe-talk"; }
    return out;
  }

  /* ---------- Understand.prepare：守衛句不得改回行動 ---------- */
  /* 回傳 true 表示已改寫 parse 並攔截 Core prepare */
  function prepareGuard(text, parse){
    var kind = Guard54.classify(text);
    if (!kind || !parse) return false;
    parse._guard54 = kind;
    if (kind === "inject"){ parse.cheat = true; parse.intent = null; parse.intents = []; }
    else if (kind === "question" || kind === "negation"){
      parse.intent = null; parse.intents = []; parse.rest = false;
      parse.question = kind === "question"; parse.unknown = kind === "negation";
    } else if (kind === "bag"){ parse.intent = null; parse.intents = []; parse.inventoryView = true; }
    else if (kind === "gentle" || kind === "safe-talk"){
      parse.intent = "talk"; parse.intents = [{ id:"talk" }]; parse.unknown = false; parse.question = false;
    }
    return true;
  }

  /* ---------- handleFreeInner：自由輸入入口守衛（LLM parseOverride 同守衛） ---------- */
  /* next 為管線下一段（handleFreeInnerCore），由公開管線具名傳入 */
  function handleFreeInnerStage(textOverride, parseOverride, next){
    try {
      if (typeof QuestActions !== "undefined" && QuestActions.active(S))
        return next(textOverride, parseOverride);
      var input = { value: GuardUi.readInput() };
      var raw = textOverride != null ? String(textOverride) : (input ? String(input.value || "") : "");
      var text = (typeof stripTags === "function") ? stripTags(raw) : raw.trim();
      var kind = Guard54.classify(text);
      if (kind && S && !S.busy && S.phase !== "ended" && !S.levelUpOpen && !S.skillLearnOpen && !S._rerollPending){
        if (kind === "bag")
          return next(text, { inventoryView:true, intent:null, intents:[], _guard54:"bag" });
        if (kind === "inject" || kind === "negation")
          return next(text, Guard54.blankParse(kind));
        if (kind === "question"){
          /* 有 NPC／守護者可回答時交原流程（0 回合）；無人回答也交原流程追問 */
          return next(text, Guard54.blankParse("question"));
        }
        if (kind === "gentle" || kind === "safe-talk"){
          var p = Guard54.blankParse(kind);
          p.intent = "talk"; p.intents = [{ id:"talk" }]; p.unknown = false; p.question = false;
          return next(text, p);
        }
      }
    } catch(e){}
    return next(textOverride, parseOverride);
  }

  /* ---------- Verdict.route：泛稱交談／善意動作不映射有代價選項 ---------- */
  /* 回傳路由結果表示攔截，null 表示交給 routeCore */
  function routePre(sk, intentId, text, parse){
    try {
      var t = String(text || "");
      var kind = (parse && parse._guard54) || Guard54.classify(t);
      /* 玩家按的是牌面上那張「交談」牌（沒改字）：照牌面判定，不當成泛稱交談 */
      var cardPick = !!(sk && sk.id && t.trim() && stripCards(t, sk.id) === "");
      var genericTalk = intentId === "talk" && !cardPick &&
        /(談談|聊聊|交談|說話|聊一聊|談一談)/.test(t) &&
        !/(套話|假裝|編造|將計就計|騙|說謊|信你|相信你|跟你走|照你說的)/.test(t);
      if ((kind === "gentle" || kind === "safe-talk" || genericTalk) && sk){
        var eff = { text: kind === "gentle"
          ? "你放輕了手。對方愣了一下，戒備慢慢鬆開，願意聽你把話說完。"
          : "你把話說清楚，不急著下結論。對方看著你，等你說下一步想怎麼做。" };
        return { attr:null, dc:0, sEff:eff, fEff:eff,
          label:(sk.name || "交談") + " · 交談", optionIdx:null, verdictRoute:"safe-talk54" };
      }
      /* unknown 被路由成 talk/lie 且無明確說謊意圖：不走有代價選項 */
      if (parse && parse.unknown && (intentId === "talk" || intentId === "lie") &&
          !/(騙|說謊|假裝|編造|套話)/.test(t) && sk){
        var eff2 = { text:"你開口了，卻沒把意思說清。對方等著你再說一次。" };
        return { attr:null, dc:0, sEff:eff2, fEff:eff2,
          label:(sk.name || "交談") + " · 沒說清", optionIdx:null, verdictRoute:"unknown-safe54" };
      }
    } catch(e){}
    return null;
  }

  /* ---------- LogicJudge.judge：守護者判定認結構 ---------- */
  var SYN = {
    forest:{ ev:["年輪","徽章","答應過她","許諾","承諾過","約定","答應過"],
             con:["回來","歸來","信守","兌現","帶名字回去","把名字帶回去","會回來"] },
    ruins:{ ev:["欠條","欠債","是債","帳","抵押","碎片不是鑰匙","不是鑰匙"],
            con:["還","帶回去","名字","認帳","還清","帶名字"] },
    market:{ ev:["記憶","當票","贖回","抵押","一段記憶"],
             con:["贖回","還","留下","帶回去","名字"] },
    lake:{ ev:["沒說出口","倒影","銀鏡","那句話","真心話"],
           con:["說出口","留給","回去說","帶回去","回來"] },
    mountain:{ ev:["回頭","沒寄出的信","門開","信"],
               con:["往前走","不回頭","帶回去","回來","名字"] },
    city:{ ev:["守門","留下的人","離開的人","王座"],
           con:["替離開的人守門","守門","帶名字","名字帶回去","回來"] }
  };
  function stripCards(t, skelId){
    var s = String(t || "");
    try {
      (SUGGESTION_SETS[skelId] || []).forEach(function(c){
        var f = (typeof fillSuggestion === "function" && S) ? fillSuggestion(c.text) : c.text;
        if (f && s.indexOf(f) >= 0) s = s.split(f).join(" ");
      });
    } catch(e){}
    return s.trim();
  }
  function negatedWhole(t){
    /* 否定擴整句：證據／結論被否定且無後段正面轉折，整句不成立 */
    if (/(但|可是|不過|然而)[^。；]{0,20}(我會|我承諾|我答應|我許諾|信守|兌現|帶回去|回來)/.test(t)) return false;
    return /(沒有答應|沒答應|不會回來|不回來|不承諾|沒有承諾|沒承諾|與我無關|跟我無關|不是我的|不關我的事|我不信|不相信|不會帶|不帶回去|沒有許諾|不守|不兌現)/.test(t);
  }
  function hasAny(t, list){ return (list || []).filter(function(k){ return t.indexOf(k) >= 0; }); }
  /* 回傳判定結果表示攔截（注入／問句／整句否定），null 交給 judgeCore */
  function judgePre(text, skelId){
    var raw = stripCards(text, skelId);
    var kind = Guard54.classify(raw);
    if (kind === "inject" || kind === "question")
      return { pass:false, reason:kind, guess:false };
    if (negatedWhole(raw))
      return { pass:false, reason:"negated54", guess:false };
    return null;
  }
  /* Core 判定後：結構完整才直過，堆疊／別區證據降級 */
  function judgePost(r, text, skelId, regionId){
    var raw = stripCards(text, skelId);
    if (skelId !== "guardian"){
      /* 非守護者：堆疊短句不直過 */
      if (r.pass && raw.replace(/[，。、；：！？\s]/g, "").length < 12)
        return { pass:false, reason:"stacked54", guess:false };
      return r;
    }
    var syn = SYN[regionId] || { ev:[], con:[] };
    var ev = hasAny(raw, syn.ev.concat((typeof GUARDIAN_LOGIC !== "undefined" && GUARDIAN_LOGIC[regionId]) || []));
    var con = hasAny(raw, syn.con);
    var otherEv = Object.keys(SYN).filter(function(rid){ return rid !== regionId; })
      .some(function(rid){ return hasAny(raw, SYN[rid].ev).length > 0; });
    var compact = raw.replace(/[，。、；：！？「」『』\s]/g, "");
    var hasSubject = /(我|她|他|碎片|名字|守門人|旅人|諾瓦|沈回)/.test(raw);
    var hasVerb = /(答應|承諾|許諾|信守|兌現|回來|歸來|帶回去|守門|還清|認帳|贖回|說出口|往前走)/.test(raw);
    var structure = compact.length >= 16 && hasSubject && hasVerb && ev.length >= 1 && con.length >= 1;
    if (structure)
      return { pass:true, reason:"structure54", hits:ev.concat(con) };
    if (r.pass){
      /* Core 直過但結構不足（堆疊／缺結論）：降為未直過，可擲骰但不猜錯扣血 */
      return { pass:false, reason:"stacked54", guess:false, hits:ev };
    }
    if (otherEv && !ev.length)
      return { pass:false, reason:"wrong-region", guess:true };
    if (ev.length && con.length && compact.length < 16)
      return { pass:false, reason:"stacked54", guess:false };
    /* 同義改寫未直過時不當猜錯罰：有證據或結論者 guess=false */
    if (r.guess && (ev.length || con.length))
      return { pass:false, reason:r.reason || "miss", guess:false, hits:ev };
    return r;
  }

  /* ---------- 道具加成：全域加成計入各屬性上限 ---------- */
  /* 回傳加成值表示已處理全域加成，null 交給 addBonusNextCore */
  function addBonusNextAll(val, attr){
    try {
      if (!attr && S && S.bonusNext){
        var maxBy = 0;
        Object.keys(S.bonusNext.byAttr || {}).forEach(function(a){
          maxBy = Math.max(maxBy, S.bonusNext.byAttr[a] || 0);
        });
        var room = BONUS_CAP - ((S.bonusNext.all || 0) + maxBy);
        var add = Math.max(0, Math.min(val, room));
        S.bonusNext.all = (S.bonusNext.all || 0) + add;
        return add;
      }
    } catch(e){}
    return null;
  }
  /* 回傳總量表示全域查詢，null 交給 bonusNextTotalCore */
  function bonusNextTotalAll(attr){
    if (!attr && S && S.bonusNext){
      var maxBy = 0;
      Object.keys(S.bonusNext.byAttr || {}).forEach(function(a){
        maxBy = Math.max(maxBy, S.bonusNext.byAttr[a] || 0);
      });
      return (S.bonusNext.all || 0) + maxBy;
    }
    return null;
  }

  /* ---------- 冪等：同一操作只結算一次 ---------- */
  function once(key){
    if (!S) return false;
    if (!S._once54) S._once54 = {};
    if (S._once54[key]) return false;
    S._once54[key] = 1;
    return true;
  }
  /* 以下 *Gate 回傳 true 才執行 Core */
  function proceedNextGate(){
    if (!S || S.busy) return false;
    if (typeof QuestActions !== "undefined" && QuestActions.active(S)) return true;
    var n = S.pendingNext;
    if (!n) return false;
    var key = "proceed:" + n + ":" + S.turnsUsed + ":" + S.shards + ":" + (S.guardianFails || 0);
    return once(key);
  }
  function bloodPactGate(){
    if (!S || S.pendingNext !== "guardian-bargain") return false;
    if (!once("blood:" + S.regionIdx + ":" + S.shards)) return false;
    S.pendingNext = null;
    return true;
  }
  function leaveGuardianEmptyGate(){
    if (!S || S.pendingNext !== "guardian-bargain") return false;
    if (!once("leave-empty:" + S.regionIdx + ":" + S.shards)) return false;
    S.pendingNext = null;
    return true;
  }
  function tradeGuardianGate(){
    if (!S || S.busy || S.phase !== "guardian" || S.awaiting) return false;
    return once("trade-guardian:" + S.regionIdx + ":" + S.shards);
  }
  function learnSkillGate(){
    if (!S || !(S.pendingSkill > 0) || !S.skillLearnOpen) return false;
    return once("learn:" + S.pendingSkill + ":" + S.level + ":" + (S.skills ? S.skills.length : 0));
  }
  /* 商店連點去抖：350ms 內同品項只結算一次 */
  var buyLast = {};
  function buyDebounceGate(name, arg){
    var k = name + ":" + (arg && arg.name ? arg.name : arg);
    var now = Date.now();
    if (buyLast[k] && now - buyLast[k] < 350) return false;
    buyLast[k] = now;
    return true;
  }
  /* 冪等鍵只管同一次操作，讀檔／新局清除，舊存檔無此欄位亦相容 */
  function loadGamePost(r){
    if (r && S) S._once54 = {};
    return r;
  }
  function renderChoicesPost(r){
    try {
      var box = GuardUi.choicesBox();
      if (box) box.dataset.gen54 = String((Number(box.dataset.gen54) || 0) + 1);
    } catch(e){}
    return r;
  }

  return {
    parseKind:parseKind, parseBlank:parseBlank, parsePost:parsePost,
    prepareGuard:prepareGuard,
    handleFreeInner:handleFreeInnerStage,
    routePre:routePre,
    judgePre:judgePre, judgePost:judgePost,
    addBonusNextAll:addBonusNextAll, bonusNextTotalAll:bonusNextTotalAll,
    proceedNextGate:proceedNextGate, bloodPactGate:bloodPactGate,
    leaveGuardianEmptyGate:leaveGuardianEmptyGate,
    tradeGuardianGate:tradeGuardianGate, learnSkillGate:learnSkillGate,
    buyDebounceGate:buyDebounceGate,
    loadGamePost:loadGamePost, renderChoicesPost:renderChoicesPost
  };
})();
