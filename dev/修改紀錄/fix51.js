/* ============================================================
   擴充（五十一）：小修包——修五個出戲點的成因，不補單一情境
   一、承接句公式化：五十的承接是「後果池 3 句＋目標／關係句」
       以回合數取模輪替，第三幕就摸清。改為狀態驅動的句式庫：
       後果／物件錨點／人物關係／感官／未清帳／沉默六類句式，
       依上一幕結果、傷勢、碎片、未回收伏筆、人物態度挑選，
       本輪用過的句式不再用，目標句只偶爾出現，有時不承接。
   二、結局要念的名字沒給真名：手記作者從頭到尾只有稱號，
       兌現是空的。真名由命運刻印＋路線決定（同輪恆定、舊
       存檔可重建），在手記封底簽名、界碑刮痕、最後一頁署名
       三處埋點，門前念出、結局寫下，前後同一個名字。
   三、善意失敗沒後果：替莉姆作證失敗、她跑掉之後無人記得。
       改為「人情帳」：善意出手卻沒幫成時登記，之後在營火／
       貨攤／藥婆／最後一頁必回收，門前與結局兜底，不懸空。
   四、守護者引用池太淺：五十永遠引用最後一句回響，兩位守護
       者會念同一句。改為只引用本輪還沒被念過的回響，念完就
       不再逐字引用，改說留給門那邊聽；引用句式也輪替不重複。
   五、同一動作寫兩次（如無冕之王站起身）：兩層文案各寫一次
       同一動作。加語意去重：同一段裡同一人物同一動作只留
       第一次，第二次只保留台詞與後續。
   存檔相容：只新增 S._story51 欄位（句式／引用／人情帳紀錄），
   真名不存檔、由刻印重建；舊存檔由紀錄重建人情帳與引用史。
   防注入、規則退路、BYOK 路徑不動。
   ============================================================ */

var Story51 = (function(){
  /* ---------- 狀態 ---------- */
  function st(){
    if (!S) return null;
    if (!S._story51) S._story51 = { bridgeUsed:[], quoteUsed:[], frameUsed:[],
                                    kindness:{}, namePlants:{} };
    var s = S._story51;
    if (!s.bridgeUsed) s.bridgeUsed = [];
    if (!s.quoteUsed) s.quoteUsed = [];
    if (!s.frameUsed) s.frameUsed = [];
    if (!s.kindness) s.kindness = {};
    if (!s.namePlants) s.namePlants = {};
    return s;
  }
  function hash(str){
    var h = 2166136261 >>> 0;
    str = String(str || "");
    for (var i = 0; i < str.length; i++){
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function log51(type, extra){
    try {
      var e = { turn:S.turnsUsed, type:type };
      if (extra) for (var k in extra) e[k] = extra[k];
      S.log.push(e);
    } catch (err){}
  }

  /* ---------- 二、真名：刻印＋路線決定，同輪恆定 ---------- */
  var TRUE_NAMES = ["顧臨淵", "沈聽霧", "陸歸舟", "蘇晚燈",
                    "程守夜", "林渡川", "沈既白", "顧南燭"];
  function trueName(){
    if (!S) return TRUE_NAMES[0];
    /* 只用刻印＋路線：排程會被連鎖事件改動，拿來算名字會中途換名 */
    var key = String(S.seed || "") + "|" + (S.regions || []).join(",");
    return TRUE_NAMES[hash(key) % TRUE_NAMES.length];
  }
  function namePlant(point, entry, text){
    var s = st(); if (!s || !entry) return;
    if (entry.t.indexOf(text.slice(0, 14)) >= 0) return;
    entry.t += text;
    if (!s.namePlants[point]){
      s.namePlants[point] = S.turnsUsed + 1;
      log51("story51-name-plant", { point:point, name:trueName() });
    }
  }

  /* ---------- 一、承接句引擎 ---------- */
  function lastCheck(){
    var L = (S && S.log) || [];
    for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check") return L[i];
    return null;
  }
  /* 句式庫：每條有 id（本輪不重用）與 when（狀態條件）。
     寫法刻意混雜：短句、物件、人物先行、感官、問句、目標偶現。 */
  var BRIDGES = [
    { id:"cons-ok-1", when:"ok", t:function(c){ return "「" + c.ev + "」那一步走穩了，霧在你身後合攏，像什麼都沒發生過。"; } },
    { id:"cons-ok-2", when:"ok", t:function(c){ return "你把剛才那口氣慢慢吐出來。路還在，腳步先穩了。"; } },
    { id:"cons-ok-3", when:"ok", t:function(c){ return "身後安靜下來。安靜得有點假——這地方的安靜，從來不是免費的。"; } },
    { id:"cons-ok-4", when:"ok", t:function(c){ return "剛才那一幕收尾時，你下意識摸了摸懷裡的東西。都還在。"; } },
    { id:"cons-bad-1", when:"bad", t:function(c){ return "「" + c.ev + "」留下的疼還在，一走動就提醒你。"; } },
    { id:"cons-bad-2", when:"bad", t:function(c){ return "你沒回頭。回頭也看不到什麼能改的——那一步，已經算進帳裡了。"; } },
    { id:"cons-bad-3", when:"bad", t:function(c){ return "霧把剛才的聲音吞乾淨了，只剩你自己的呼吸，一下一下數著。"; } },
    { id:"cons-bad-4", when:"bad", t:function(c){ return "走出好一段，你才發現拳頭一直攥著。鬆開時，掌心的印記還在發燙。"; } },
    { id:"obj-journal", when:"any", t:function(c){ return "手記貼著胸口，封底那道刮痕隔著衣料，像一個沒說出口的提醒。"; } },
    { id:"obj-shard", when:"shard", t:function(c){ return "懷裡的碎片輕輕碰了一下，聲音小得只有你聽見。"; } },
    { id:"obj-shard2", when:"shard2", t:function(c){ return "兩枚碎片在懷裡彼此應著，光從衣縫裡漏出一線，又被你按住了。"; } },
    { id:"obj-purse", when:"poor", t:function(c){ return "錢袋輕得讓人不安。你掂了掂，決定先不去想它。"; } },
    { id:"obj-hurt", when:"hurt", t:function(c){ return "傷口隨著步子一跳一跳地疼。你把步子放慢，霧也跟著慢下來。"; } },
    { id:"rel-warm", when:"warm", t:function(c){ return c.who + "剛才看你的那一眼，和初見時不一樣了。你假裝沒注意到。"; } },
    { id:"rel-cold", when:"cold", t:function(c){ return c.who + "那邊的帳還沒算完。你知道，對方也知道。"; } },
    { id:"rel-open", when:"open", t:function(c){ return c.who + "的事懸在半空，沒有落點。霧裡懸著的東西，遲早會掉下來。"; } },
    { id:"rel-rim-debt", when:"rimdebt", t:function(c){ return "莉姆跑掉的方向，霧還沒散乾淨。你替她站出來的那一步，她看見了。"; } },
    { id:"sense-1", when:"any", t:function(c){ return "霧的味道變了，帶一點鐵鏽和潮氣。換地方了，身體比眼睛先知道。"; } },
    { id:"sense-2", when:"any", t:function(c){ return "腳下的路換了質地。你低頭看了一眼，又抬起來——霧裡低頭太久，不是好事。"; } },
    { id:"sense-3", when:"any", t:function(c){ return "遠處有什麼響了一聲，又停了。你站著聽完，才繼續走。"; } },
    { id:"ledger-1", when:"unpaid", t:function(c){ return "還沒了結的事在心裡排著隊。你數了數，決定先走眼前這一步。"; } },
    { id:"ledger-2", when:"unpaid", t:function(c){ return "有些話說了一半，有些帳算了一半。這一路上，好像什麼都只完成一半。"; } },
    { id:"ask-1", when:"any", t:function(c){ return "走到這裡，你忽然想：門那邊的人，還認得你的聲音嗎？"; } },
    { id:"ask-2", when:"bad", t:function(c){ return "如果剛才換一種說法呢？你把這個念頭按下去，路還長。"; } },
    { id:"goal-debt", when:"goal", t:function(c){ return "碎片是抵押，名字才是要還的東西——這句話你已經在心裡念過很多次了。"; } },
    { id:"goal-stay", when:"goal", t:function(c){ return "這裡的人和事，已經不只是路過。你開始分不清自己在往哪邊走。"; } },
    { id:"goal-lost", when:"goal", t:function(c){ return "霧記得你說過的每一句。你忽然不太想知道，它記得有多清楚。"; } },
    { id:"party-1", when:"party", t:function(c){ return c.party + "的腳步聲在身邊，一步不落。霧裡有同行的人，路就短了一截。"; } },
    { id:"late-1", when:"late", t:function(c){ return "路走了一大半，霧反而更安靜了。像有什麼在前面等著，先把聲音收了起來。"; } },
    { id:"late-2", when:"late", t:function(c){ return "你回頭看了一眼來路。來路已經不在了，只有你走過的痕跡還在霧裡發亮。"; } }
  ];
  function bridge(ev){
    if (!S || S.mode === "tavern" || !ev || !ev.skel) return "";
    if (ev.skel.id === "act1") return "";
    var prev = lastCheck();
    if (!prev) return "";
    var s = st(); if (!s) return "";
    var ok = prev.outcome === "success" || prev.outcome === "crit";
    var who = prev.npcId && typeof NPCS === "object" && NPCS[prev.npcId] ? NPCS[prev.npcId].name : null;
    var att = (prev.npcId && S.attitudes && typeof S.attitudes[prev.npcId] === "number")
      ? S.attitudes[prev.npcId] : null;
    var unpaid = 0;
    try { unpaid = (typeof Story50 === "object") ? Story50.unpaid().length : 0; } catch (e){}
    var ctx = {
      ev: prev.event || "路上", who: who,
      party: (S.party && S.party.length && typeof COMPANIONS === "object")
        ? S.party.map(function(p){ return COMPANIONS[p.id] ? COMPANIONS[p.id].name : ""; })
            .filter(Boolean).join("和") : ""
    };
    var tags = { any:true };
    tags[ok ? "ok" : "bad"] = true;
    if ((S.shards || 0) >= 2) tags.shard2 = true;
    else if ((S.shards || 0) >= 1) tags.shard = true;
    if (S.hp != null && S.maxHp && S.hp <= S.maxHp * 0.45) tags.hurt = true;
    if ((S.gold || 0) <= 8) tags.poor = true;
    if (who && att != null) tags[att >= 2 ? "warm" : att <= -2 ? "cold" : "open"] = true;
    if (s.kindness.rim && !s.kindness.rim.paid) tags.rimdebt = true;
    if (unpaid >= 2) tags.unpaid = true;
    if (ctx.party) tags.party = true;
    if ((S.regionIdx || 0) >= 2) tags.late = true;
    /* 目標句只偶爾出現：約每四幕一次，且不在同一幕疊其他句 */
    var goalTurn = (hash(String(S.seed || "") + ":" + S.turnsUsed) % 4 === 0);
    if (goalTurn){
      var rt = "debt";
      try { rt = Story50.route(); } catch (e){}
      tags = { goal:true };
      var goalId = "goal-" + rt;
      var goal = BRIDGES.filter(function(b){ return b.id === goalId; })[0];
      if (goal && s.bridgeUsed.indexOf(goal.id) < 0){
        s.bridgeUsed.push(goal.id);
        log51("story51-bridge", { tpl:goal.id, text:goal.t(ctx) });
        return goal.t(ctx);
      }
      tags = { any:true }; tags[ok ? "ok" : "bad"] = true;
    }
    /* 沉默也是承接：順利且無牽掛時，約五分之一不加承接句 */
    if (ok && !tags.rimdebt && !tags.hurt &&
        hash("silence:" + String(S.seed || "") + ":" + S.turnsUsed + ":" + ctx.ev) % 5 === 0){
      log51("story51-bridge", { tpl:"(silence)", text:"" });
      return "";
    }
    var pool = BRIDGES.filter(function(b){
      return tags[b.when] && s.bridgeUsed.indexOf(b.id) < 0;
    });
    if (!pool.length){
      /* 句式用完才重置，但避開最近用過的五條 */
      var recent = s.bridgeUsed.slice(-5);
      s.bridgeUsed = recent.slice();
      pool = BRIDGES.filter(function(b){
        return tags[b.when] && recent.indexOf(b.id) < 0;
      });
    }
    if (!pool.length) return "";
    var pick = pool[hash(String(S.seed || "") + ":" + S.turnsUsed + ":" + ctx.ev + ":" + ev.skel.id) % pool.length];
    s.bridgeUsed.push(pick.id);
    var text = pick.t(ctx);
    log51("story51-bridge", { tpl:pick.id, text:text });
    return text;
  }

  /* ---------- 五、同一動作去重 ---------- */
  var ACTORS = ["無冕之王", "古樹之靈", "石像衛兵", "黑市掮客", "湖中倒影",
                "風暴巨鷹", "莉姆", "凱恩", "諾瓦", "洛恩", "薩爾"];
  var VERBS = ["站起身", "站起來", "起身", "重新坐下", "坐下", "單膝跪下", "跪下",
               "伸出手", "抬起頭", "垂下銀鈴", "垂下", "收起翅膀", "展開翅膀",
               "轉過身", "退開", "讓開道路", "側身讓路", "打開"];
  function dedupeActions(text){
    if (!text) return text;
    var parts = String(text).match(/[^。！？]*[。！？][」』）)]*/g);
    if (!parts) return text;
    var rest0 = String(text).slice(parts.join("").length);
    var seen = {}, out = [];
    parts.forEach(function(sent){
      var dup = null;
      for (var i = 0; i < ACTORS.length && !dup; i++)
        for (var j = 0; j < VERBS.length; j++){
          var key = ACTORS[i] + "|" + VERBS[j];
          if (sent.indexOf(ACTORS[i]) >= 0 && sent.indexOf(VERBS[j]) >= 0){
            if (seen[key]) dup = { actor:ACTORS[i], verb:VERBS[j] };
            else seen[key] = 1;
          }
        }
      if (!dup){ out.push(sent); return; }
      /* 第二次寫同一動作：刪掉含該動作的子句，保留台詞與後續 */
      var clauses = sent.split("，").map(function(cl){
        if (cl.indexOf(dup.verb) < 0) return cl;
        if (cl.indexOf("「") < 0) return null;
        /* 動作子句後面接台詞：只留台詞 */
        var colon = cl.indexOf("：");
        return colon >= 0 ? cl.slice(colon + 1) : cl;
      }).filter(function(cl){ return cl; });
      var rest = clauses.join("，").replace(/^[，、\s]+/, "");
      if (rest && !/[。！？][」』）)]*$/.test(rest)) rest += "。";
      if (rest.replace(/[。！？\s]/g, "").length >= 4) out.push(rest);
    });
    return out.join("") + rest0;
  }

  /* ---------- 三、人情帳：善意失敗必回收 ---------- */
  function kindnessPlant(npcId, how){
    var s = st(); if (!s || !npcId) return;
    if (s.kindness[npcId] && !s.kindness[npcId].paid) return;
    s.kindness[npcId] = { planted:S.turnsUsed, paid:0, how:how || "" };
    log51("story51-kindness-plant", { npc:npcId, how:how || "" });
  }
  function kindnessPay(npcId, where){
    var s = st(); if (!s || !s.kindness[npcId] || s.kindness[npcId].paid) return false;
    s.kindness[npcId].paid = S.turnsUsed;
    s.kindness[npcId].where = where;
    log51("story51-kindness-pay", { npc:npcId, where:where });
    return true;
  }
  function rimUnpaid(){
    var s = st();
    return !!(s && s.kindness.rim && !s.kindness.rim.paid);
  }
  var RIM_PAY = {
    campfire:"火邊的石頭上壓著一個小布包，布包下是一張紙條，字跡潦草：「作證那次，算我欠你的。這六枚先還，剩下的，霧裡見。」布包裡是六枚金幣，還帶著一點體溫。",
    merchant:"莉姆看見你，手上的天平停了一停。她把一小袋金幣推過來，眼睛看著別處：「作證那次……我跑得快，帳記得也快。六枚，先還這些。別說謝，謝不值錢。」",
    hermit:"藥婆從袖子裡摸出一個小布包：「那個賣貨的丫頭託我給你的。她說，作證那次她跑了，這六枚是她還的。還說，下次她不跑了。」",
    act3:"石縫裡除了那一頁，還塞著一個小布包和一張紙條：「你替我站出來的那次，我記著。六枚金幣，先還。——莉姆」",
    traveler:"路邊的石頭上壓著一張紙條，底下是六枚金幣：「作證那次算我欠你的。先還這些。——莉姆」紙條被霧打濕了，字還看得清。",
    gate:"霧邊忽然有人影晃了一下。是莉姆。她站在門光照不到的地方，把一個小布包丟進你懷裡：「作證那次，我跑了。這六枚還你——剩下的，算我欠到門那邊去。」說完她轉身就走，這次走得不快。",
    ending:"後來你才想起，莉姆那筆人情還沒還完。她跑掉的那次，你替她站出來過——霧記得，她也記得。有些帳，不在這一趟結清。"
  };
  function rimPayText(where, entry){
    if (!rimUnpaid() || !entry) return false;
    var t = RIM_PAY[where] || RIM_PAY.traveler;
    if (entry.t.indexOf(t.slice(0, 14)) >= 0) return false;
    entry.t += t;
    if (where !== "ending"){
      S.gold = (S.gold || 0) + 6;
      if (S.attitudes && typeof S.attitudes.rim === "number") S.attitudes.rim += 1;
    }
    return kindnessPay("rim", where);
  }

  /* ---------- 四、守護者引用：只念沒念過的 ---------- */
  var QUOTE_FRAMES = [
    function(g, q){ return g + "忽然說：「你說過的話，我都聽見了——『" + q + "』這句，我替你記著。利息，結清一筆。」"; },
    function(g, q){ return g + "把碎片放進你掌心，低聲念出你說過的一句：「『" + q + "』——霧把這句話送到我這裡來了。」"; },
    function(g, q){ return "「『" + q + "』」" + g + "念完，停了一停，「說這句話的人，和站在我面前的人，是同一個嗎？」"; },
    function(g, q){ return g + "側耳聽了聽霧，說：「它剛才學你說話。『" + q + "』——學得不像，你本人說得好些。」"; },
    function(g, q){ return "「『" + q + "』」這句話從霧裡回來，落在你和" + g + "之間。誰都沒有去碰它。"; },
    function(g, q){ return g + "說：「帳本上有你的一句話：『" + q + "』。這一筆，今天結清。」"; }
  ];
  var QUOTE_SILENT = [
    function(g){ return g + "看了你一會兒，什麼也沒念。「你說過的話，霧都收著，」它說，「這一次留給門那邊的人聽。」"; },
    function(g){ return g + "把碎片交給你，沒有再提你說過的話。有些句子，念一次就夠了。"; },
    function(g){ return "霧在" + g + "身後動了一下，像想學你說話，又忍住了。"; }
  ];
  function guardianQuote(guardianName){
    var s = st(); if (!s) return "";
    var echoes = (S.echoes || []).filter(function(x){ return x.text && x.text.length >= 4; });
    var fresh = echoes.filter(function(x){
      return s.quoteUsed.indexOf(String(x.text).slice(0, 40)) < 0;
    });
    if (!fresh.length){
      var idx = Math.min(s.frameUsed.filter(function(f){ return f.indexOf("silent") === 0; }).length,
                         QUOTE_SILENT.length - 1);
      s.frameUsed.push("silent" + idx);
      log51("story51-guardian-quote", { quoted:"", silent:true });
      return QUOTE_SILENT[idx](guardianName);
    }
    /* 挑最舊的未念回響，讓引用跨越整趟路，而不是永遠最後一句 */
    var pick = fresh[0];
    var q = String(pick.text).slice(0, 40);
    s.quoteUsed.push(q);
    var frames = QUOTE_FRAMES.map(function(f, i){ return i; })
      .filter(function(i){ return s.frameUsed.indexOf("f" + i) < 0; });
    if (!frames.length) frames = QUOTE_FRAMES.map(function(f, i){ return i; });
    var fi = frames[hash(String(S.seed || "") + ":quote:" + s.quoteUsed.length) % frames.length];
    s.frameUsed.push("f" + fi);
    log51("story51-guardian-quote", { quoted:q, frame:fi });
    return QUOTE_FRAMES[fi](guardianName, q);
  }

  /* ---------- 舊存檔重建 ---------- */
  function rebuild(){
    var s = st(); if (!s || s._rebuilt) return;
    s._rebuilt = true;
    try {
      (S.log || []).forEach(function(e){
        if (e.type === "story51-kindness-plant" && e.npc)
          s.kindness[e.npc] = { planted:e.turn, paid:0, how:e.how || "" };
        if (e.type === "story51-kindness-pay" && e.npc && s.kindness[e.npc])
          s.kindness[e.npc].paid = e.turn;
        if (e.type === "story51-guardian-quote" && e.quoted &&
            s.quoteUsed.indexOf(e.quoted) < 0) s.quoteUsed.push(e.quoted);
        if (e.type === "story51-bridge" && e.tpl && e.tpl !== "(silence)" &&
            s.bridgeUsed.indexOf(e.tpl) < 0) s.bridgeUsed.push(e.tpl);
        if (e.type === "story51-name-plant" && e.point) s.namePlants[e.point] = e.turn;
        /* 五十一之前玩的舊存檔：作證失敗由紀錄補登記 */
        if (e.type === "check" && e.skel === "chain_liar3" &&
            e.outcome !== "success" && e.outcome !== "crit" &&
            /作證|擔保/.test(String(e.action || "") + String(e.input || "")) &&
            !s.kindness.rim)
          s.kindness.rim = { planted:e.turn, paid:0, how:"rebuild" };
      });
      /* 已念過的回響也從故事文字掃一遍，避免舊存檔重念 */
      (S.story || []).forEach(function(en){
        var m = String(en.t || "").match(/『([^』]{4,40})』/g) || [];
        m.forEach(function(x){
          var q = x.slice(1, -1);
          if ((S.echoes || []).some(function(e){ return String(e.text).slice(0, 40) === q; }) &&
              s.quoteUsed.indexOf(q) < 0) s.quoteUsed.push(q);
        });
      });
    } catch (e){}
  }

  return { st:st, trueName:trueName, namePlant:namePlant, bridge:bridge,
           dedupeActions:dedupeActions, kindnessPlant:kindnessPlant,
           rimUnpaid:rimUnpaid, rimPayText:rimPayText,
           guardianQuote:guardianQuote, rebuild:rebuild, log51:log51 };
})();

/* ---------- 一、承接句換引擎（五十的開場包裝會呼叫 Story50.bridge） ---------- */
(function(){
  if (typeof Story50 === "object") Story50.bridge = Story51.bridge;
})();

/* ---------- 開局／舊存檔 ---------- */
(function(){
  if (typeof newRun === "function"){
    var nr = newRun;
    newRun = function(){
      var r = nr.apply(this, arguments);
      try {
        if (S && S.mode !== "tavern"){
          S._story51 = { bridgeUsed:[], quoteUsed:[], frameUsed:[],
                         kindness:{}, namePlants:{}, _rebuilt:true };
          Story51.log51("story51", { name:Story51.trueName() });
          saveGame();
        }
      } catch (e){}
      return r;
    };
  }
  if (typeof loadGame === "function"){
    var lg = loadGame;
    loadGame = function(){
      var r = lg.apply(this, arguments);
      try { if (S && S.mode !== "tavern") Story51.rebuild(); } catch (e){}
      return r;
    };
  }
})();

/* ---------- 工具：找最近的敘事／結果段 ---------- */
function story51LastEntry(kind){
  if (!S || !S.story) return null;
  for (var i = S.story.length - 1; i >= 0; i--){
    if (S.story[i].k === "h" && kind !== "h") break;
    if (S.story[i].k === kind) return S.story[i];
  }
  return null;
}

/* ---------- 二＋三＋五、開場：名字埋點、人情回收、動作去重 ---------- */
(function(){
  if (typeof presentEvent !== "function") return;
  var pe = presentEvent;
  presentEvent = function(){
    var r = pe.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern" || !S.current) return r;
      Story51.rebuild();
      var id = S.current.skel.id;
      var n = story51LastEntry("n");
      if (!n) return r;
      var name = Story51.trueName();
      if (id === "act1")
        Story51.namePlant("act1", n,
          "封底有一道刮痕，刮痕底下壓著一個簽名，墨色比正文淡：「" + name +
          "」。像寫的人先寫了名字，又後悔，想把它刮掉，卻沒刮乾淨。");
      if (id === "act2")
        Story51.namePlant("act2", n,
          "名單邊上有一行被刮掉的名字，刮痕和手記封底一模一樣——「" + name +
          "」。刮得掉墨，刮不掉筆順。");
      if (id === "act3")
        Story51.namePlant("act3", n,
          "那一頁的末尾，簽名沒有再刮：「" + name +
          "」。這一次，寫的人把名字留給了讀到這裡的人。");
      /* 人情回收：營火／貨攤／藥婆／最後一頁／旅人，先到先還 */
      if (["campfire", "merchant", "hermit", "act3", "traveler"].indexOf(id) >= 0)
        Story51.rimPayText(id, n);
      n.t = Story51.dedupeActions(n.t);
      renderAll(); saveGame();
    } catch (e){}
    return r;
  };
})();

/* ---------- 結算後：作證失敗登記、守護者引用換池、名字確認、去重 ---------- */
(function(){
  if (typeof afterResolution !== "function") return;
  var ar = afterResolution;
  afterResolution = function(special, outcome){
    var r = ar.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      Story51.rebuild();
      var e = null, L = S.log || [];
      for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check"){ e = L[i]; break; }
      var res = story51LastEntry("res");
      if (!res) return r;
      var ok = outcome === "success" || outcome === "crit";
      var name = Story51.trueName();
      /* 三、替莉姆作證卻沒幫成：她跑了，人情帳登記，之後必回收 */
      if (e && e.skel === "chain_liar3" && !ok &&
          /作證|擔保/.test(String(e.action || "") + String(e.input || ""))){
        Story51.kindnessPlant("rim", "witness-fail");
        var line = "她跑得快，話卻留下了——你替她站出來的那一步，討債的人看見了，霧也看見了。這筆人情，她遲早要還，或者遲早要躲。";
        if (res.t.indexOf(line.slice(0, 14)) < 0) res.t += line;
      }
      /* 二、最後一頁的選擇與名字對上 */
      if (e && e.skel === "act3" && S.acts && S.acts[3]){
        var idx = S.acts[3].idx;
        var t = idx === 0 ? "你把「" + name + "」三個字在心裡念了一遍，念得很慢，怕霧先聽見。"
              : idx === 1 ? "拼出的名字和封底的簽名對上了：「" + name + "」。站在門前的，就是寫手記的人。"
              : "紙灰裡，簽名的最後一筆還亮了一下：「" + name + "」。你把眼睛移開了。";
        Story51.namePlant("act3-result", res, t);
      }
      /* 四、守護者引用：換掉五十那句（永遠念最後一句回響） */
      if (special === "guardian" && ok){
        var gName = (typeof regionNow === "function") ? regionNow().guardian : "守護者";
        var re = /守護者把碎片放進你掌心，忽然說：「你說過的話，我都聽見了——『[^』]*』這句話，我替你記著。利息，結清一筆。」/;
        var quote = Story51.guardianQuote(gName);
        if (re.test(res.t)) res.t = res.t.replace(re, quote);
        else if (quote && res.t.indexOf(quote.slice(0, 14)) < 0) res.t += quote;
      }
      /* 五、同一動作只寫一次 */
      res.t = Story51.dedupeActions(res.t);
      renderAll(); saveGame();
    } catch (err){}
    return r;
  };
})();

/* ---------- 歸還之門：念出真名、人情兜底 ---------- */
(function(){
  if (typeof presentGate !== "function") return;
  var pg = presentGate;
  presentGate = function(){
    var r = pg.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      Story51.rebuild();
      var n = story51LastEntry("n");
      if (!n) return r;
      var name = Story51.trueName();
      var idx = (S.acts && S.acts[3]) ? S.acts[3].idx : null;
      /* 五十寫「你把名字念出聲」——換成真名，兌現才有內容 */
      n.t = n.t.replace("你把名字念出聲", "你把「" + name + "」念出聲");
      if (n.t.indexOf(name) < 0){
        var t = idx === 1 ? "門檻上，你把讀出的名字念出聲：「" + name + "」。霧裡有人影站直了，像等這句話等了很久。"
              : idx === 2 ? "你沒有念那個名字。「" + name + "」留在你心裡，和燒掉的那一頁一起。門那邊的人影，輕輕點了一下頭。"
              : "你想起封底刮痕底下的簽名，把它念出聲：「" + name + "」。霧裡有人影站直了，像聽見了自己的名字。";
        Story51.namePlant("gate", n, t);
      } else {
        Story51.log51("story51-name-pay", { point:"gate", name:name });
      }
      Story51.rimPayText("gate", n);
      n.t = Story51.dedupeActions(n.t);
      renderAll(); saveGame();
    } catch (e){}
    return r;
  };
})();

/* ---------- 結局：寫下真名、人情最後兜底 ---------- */
(function(){
  if (typeof endRun !== "function") return;
  var er = endRun;
  endRun = function(type){
    var r = er.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      Story51.rebuild();
      var stEl = $("end-story");
      if (!stEl) return r;
      var name = Story51.trueName();
      var txt = stEl.textContent;
      txt = txt.replace("你把那個名字寫在故事的第一頁",
                        "你把「" + name + "」寫在故事的第一頁");
      txt = txt.replace("是寫手記的那個人的名字", "是「" + name + "」");
      txt = txt.replace("是寫那一頁的人的名字", "是「" + name + "」");
      txt = txt.replace("你回家後一直想著那個名字",
                        "你回家後一直想著「" + name + "」");
      txt = txt.replace("那個名字你只拼出了一半",
                        "「" + name + "」你只拼出了一半");
      var promised = S.acts && S.acts[3] && S.acts[3].idx === 0;
      if (type.indexOf("return") === 0 && promised && txt.indexOf(name) < 0)
        txt += "\n你把「" + name + "」寫在故事的第一頁。寫完抬頭，霧裡站直的人影，已經不在了——債，清了。";
      if (type === "stay" && txt.indexOf(name) < 0)
        txt += "\n刻完自己的名字，你在旁邊把「" + name + "」也刻了上去，刻在空一格的邊上。這一次，兩個名字都留下了。";
      if (type.indexOf("lost") === 0 && promised && txt.indexOf(name) < 0)
        txt += "\n「" + name + "」那三個字，你終究沒能帶出去。霧會替你記著，像記著其他所有沒還完的帳。";
      stEl.textContent = txt;
      if (txt.indexOf(name) >= 0)
        Story51.log51("story51-name-pay", { point:"ending", name:name, ending:type });
      /* 人情帳最後兜底：結局明說沒還完，不假裝沒發生 */
      if (Story51.rimUnpaid()){
        var fake = { t:"" };
        if (Story51.rimPayText("ending", fake)) stEl.textContent += "\n" + fake.t;
      }
      Story51.log51("story51-ending", {
        ending:type, name:name,
        bridges:Story51.st().bridgeUsed.length,
        quoted:Story51.st().quoteUsed.slice(),
        kindness:JSON.parse(JSON.stringify(Story51.st().kindness))
      });
    } catch (e){}
    return r;
  };
})();
