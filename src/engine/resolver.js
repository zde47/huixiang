/* 純規則：單一回合結算管線與路線裁定。禁止 DOM。 */

/* ---------- 判定加值明細（擲前判定卡與擲後明細共用同一份計算） ---------- */
/* 公開管線（唯一定義）：bonusBreakdownCore → SettlementStages
 * 後處理（技能次數/同伴專長/同伴封頂+3/總封頂+9）。story 同行
 * +2 與線索加成 hook 整合時插入 Core 與 SettlementStages 之間，
 * 封頂才涵蓋全部加成。 */
function bonusBreakdown(attr, guardian, ctx){
  var r = HookPipeline.around("bonusBreakdown", bonusBreakdownCore, this, arguments);
  if (typeof SettlementStages !== "undefined" && SettlementStages)
    r = SettlementStages.bonusBreakdownPost(r, attr, guardian, ctx);
  return r;
}
function bonusBreakdownCore(attr, guardian, ctx){
  var parts = [], total = 0;
  var mod = attrMod(S.stats[attr]);
  parts.push([ATTR_NAME[attr] + "屬性（" + S.stats[attr] + "）", mod]); total += mod;
  var trb = traitBonus(attr, ctx);
  if (trb){
    var names = S.traits.filter(function(x){ return x.attr === attr && traitRelevant(x, ctx); })
      .map(function(x){ return x.name; }).join("、");
    parts.push(["特質〈" + names + "〉", trb]); total += trb;
  }
  var wp = weaknessPenalty(attr, ctx);
  if (wp){ parts.push(["弱點〈" + S.weakness.name + "〉", wp]); total += wp; }
  if (ctx && (ctx.bg === "help" || ctx.bg === "hinder") && S.charBg){
    var bgv = ctx.bg === "help" ? 1 : -1, bgName = bgShort(S.charBg);
    parts.push(["身分〈" + bgName + "〉", bgv]); total += bgv;
  }
  /* 新世界觀：七種現代旅人身分技能 + 七張回響卡能力 + 引用記憶細節 */
  if (S.mode !== "tavern"){
    var skId = ctx && ctx.skelId;
    var intId = ctx && ctx.intent;
    var tx = (ctx && ctx.text) || "";
    if (S.identity === "student" && S.lastFailAttr && S.lastFailAttr === attr){
      parts.push(["學得快（上次同類失敗）", 2]); total += 2;
    } else if (S.identity === "office" && (attr === "魅" || attr === "感") &&
               (["talk","search","trade","lie"].indexOf(intId) >= 0 || ["liar","merchant","faction","ferry","traveler","chain_liar2","chain_liar3","chain_faction2","chain_faction3"].indexOf(skId) >= 0)){
      parts.push(["察言觀色（上班族）", 2]); total += 2;
    } else if (S.identity === "courier" && (intId === "flee" || intId === "move" || ["crossroad","bridge","lostpack","pilgrims"].indexOf(skId) >= 0)){
      parts.push(["認路（外送員）", 2]); total += 2;
    } else if (S.identity === "engineer" && (["trap","armory","bridge","runes"].indexOf(skId) >= 0 || /拆|解|鎖|機關|修|鋼板|支點/.test(tx))){
      parts.push(["拆解（工程師）", 2]); total += 2;
    } else if (S.identity === "teacher" && ["talk","promise","help"].indexOf(intId) >= 0){
      parts.push(["說話有分量（老師）", 2]); total += 2;
    }
    if (S.echoCard === "missed_call" && attr === "感"){
      parts.push(["回響卡〈未接來電〉", 2]); total += 2;
    } else if (S.echoCard === "unfinished_words" && (intId === "talk" || intId === "promise" || /說|開口|回答/.test(tx))){
      parts.push(["回響卡〈沒說完的話〉", 2]); total += 2;
    } else if (S.echoCard === "empty_seat" && (["crossroad","lostpack","pilgrims","bridge"].indexOf(skId) >= 0 || /找路|認路|方向/.test(tx))){
      parts.push(["回響卡〈空的座位〉", 2]); total += 2;
    } else if (S.echoCard === "late_arrival" && (intId === "flee" || intId === "sneak")){
      parts.push(["回響卡〈遲到的人〉", 2]); total += 2;
    } else if (S.echoCard === "look_back" && S.party && S.party.length > 0){
      parts.push(["回響卡〈回頭的人〉", 2]); total += 2;
    } else if (S.echoCard === "left_first" && (intId === "search" || intId === "think" || /看穿|線索|遺憾|破綻/.test(tx))){
      parts.push(["回響卡〈先走的人〉", 2]); total += 2;
    }
    if (S.useMemoryAdvantage){
      parts.push(["引用記憶細節" + (S.identity === "painter" ? "（描摹免耗心神）" : ""), 3]); total += 3;
    }
  }
  var tb = talentBonus(attr);
  if (tb){ parts.push(["特質加護〈" + talentObj().name + "〉", tb]); total += tb; }
  var ab = anomalyBonus(attr);
  if (ab){ parts.push(["霧象〈" + anomalyObj().name + "〉", ab]); total += ab; }
  var pb = passiveBonus(attr);
  if (pb){
    var items = equipNamesFor(attr).join("、");
    parts.push(["裝備〈" + items + "〉", pb]); total += pb;
  }
  var nbRaw = (S.bonusNext.all || 0) + (S.bonusNext.byAttr[attr] || 0);
  var nb = nbRaw > 0 ? Math.min(BONUS_CAP, nbRaw) : nbRaw;
  if (nb){ parts.push(["道具/線索加成" + (nbRaw > BONUS_CAP ? "（上限 +" + BONUS_CAP + "）" : ""), nb]); total += nb; }
  if (S.armedSkill != null && S.skills && S.skills[S.armedSkill]){
    var ask = S.skills[S.armedSkill];
    if (skillFits(ask, attr)){
      parts.push(["記憶烙印〈" + ask.name + "〉", ask.bonus]); total += ask.bonus;
    }
  }
  if (guardian){
    var ib = insightBonus();
    if (ib){ parts.push(["看穿累積（重試）", ib]); total += ib; }
    var gp = guardianPressure();
    if (gp){ parts.push(["地區之魘執念（重試）", -gp]); total -= gp; }
  }
  return { parts:parts, total:total, appliedTrait:trb > 0, appliedWeak:wp < 0 };
}


function freeActionDc(intent, text){
  if (S.phase === "guardian") return guardianOutcome(intent.id, regionNow()).dc;
  if (S.current && S.current.skel && S.current.skel.options)
    return outcomeForIntent(S.current.skel, intent.id, text || "").dc;
  return 12;
}



/* ---------- 建立一輪 ---------- */

function buildSchedule(rng){
  /* （舊版排程，已由後面的版本取代；現行為 16 個耗時事件：6／5／5。）14 種骨架全出場，
     再補 4 種可重複的日常事件（襲擊/營火/商人/旅人）湊滿 18。 */
  var base = SKELETONS.map(function(sk){ return sk.id; });
  var pool = base.concat(["ambush","merchant"]);
  var order = null;
  for (var attempt = 0; attempt < 300 && !order; attempt++){
    var cand = rng.shuffle(pool);
    var ok = true;
    for (var i = 1; i < cand.length; i++) if (cand[i] === cand[i-1]) ok = false;
    /* 殘影事件放在前兩區，線索才有第二次取得的機會 */
    if (cand.indexOf("echo") > 10) ok = false;
    /* 每區至少一個補給出口（營火或商人），避免長途無補給（6/5/5） */
    var bounds = [[0,6],[6,11],[11,16]];
    for (var r = 0; r < 3; r++){
      var slice = cand.slice(bounds[r][0], bounds[r][1]);
      if (slice.indexOf("campfire") < 0 && slice.indexOf("merchant") < 0) ok = false;
    }
    if (ok) order = cand;
  }
  if (!order) order = pool;
  var liarNpc = rng.pick(["xiaoman","lin"]);
  return order.map(function(id){
    var sk = skelById(id);
    var affix = null;
    var affixPool = AFFIX_POOLS[id];
    if (affixPool && rng.next() < 0.6) affix = rng.pick(affixPool);
    var npc = null;
    if (sk.npc === "any") npc = liarNpc;
    else if (sk.npc) npc = sk.npc;
    return { skel:id, affix:affix, npc:npc };
  });
}


function turnCap(){
  if (S && S.mode === "tavern") return 6;
  var counts = (S && S.regionCounts) || [5,5,6];
  return counts.reduce(function(a, n){ return a + (n || 0); }, 0) || 16;
}

function regionEventCount(){
  var counts = (S && S.regionCounts) || [5,5,6];
  return counts[S.regionIdx] || 5;
}

function maybeSwapSupply(){
  if (S.hp > S.maxHp * 0.4) return;
  var counts = (S && S.regionCounts) || [5,5,6];
  var end = 0;
  for (var ci = 0; ci <= S.regionIdx; ci++) end += counts[ci] || 5;
  end = Math.min(end, S.schedule.length);
  var next = S.schedule[S.schedIdx];
  if (next && skelById(next.skel).supply) return;
  for (var i = S.schedIdx + 1; i < end; i++){
    if (skelById(S.schedule[i].skel).supply){
      var tmp = S.schedule[S.schedIdx]; S.schedule[S.schedIdx] = S.schedule[i]; S.schedule[i] = tmp;
      return;
    }
  }
}

function eventDc(opt){
  var dc = opt.dc > 0 ? opt.dc + 1 + (S.current.affix ? S.current.affix.dcMod : 0) : opt.dc;
  if (opt.fogDc && S.anomaly === "fog") dc += opt.fogDc;
  /* 第三階段夢魘：整趟旅程累積最多的反應最容易，其他較難 */
  if (S && S.mode !== "tavern" && S.current && S.current.skel && S.current.skel.id === "act3" && opt.reaction && dc > 0 && typeof dominantReaction === "function"){
    var dom = dominantReaction();
    if (dom){
      dc = (opt.reaction === dom) ? Math.max(8, dc - 2) : (dc + 2);
    }
  }
  return dc;
}

function dcLabel(dc){ return dc <= 0 ? "無需判定" : (dc <= 11 ? "簡單" : (dc <= 13 ? "普通" : "困難")); }


/* ---------- 裁定 ---------- */

/* 公開管線（唯一定義）：rollCheckCore（內部經 bonusBreakdown
 * 公開管線取加值）→ SettlementStages 總加成封頂 +9 後處理。 */
function rollCheck(attr, dc, opts){
  var r = rollCheckCore(attr, dc, opts);
  if (typeof SettlementStages !== "undefined" && SettlementStages)
    r = SettlementStages.rollCheckPost(r, dc);
  return r;
}
function rollCheckCore(attr, dc, opts){
  var d20 = RNG.range(1, 20);
  if (typeof S !== "undefined" && S && S._devForceD20){
    d20 = Math.max(1, Math.min(20, S._devForceD20));
    S._devForceD20 = null; /* 開發者模式強制下一次 d20，只用一次 */
  }
  var ctx = (opts && opts.cfg)
    ? { intent:opts.cfg.intent, skelId:opts.cfg.skelId, text:opts.cfg.input || opts.cfg.label,
        bg:opts.cfg.parse && opts.cfg.parse.bg || null }
    : (opts && opts.ctx) || null;
  var bd = bonusBreakdown(attr, !!(opts && opts.guardian), ctx);
  var parts = [["d20", d20]].concat(bd.parts);
  var total = d20 + bd.total;
  if (opts && opts.cfg && opts.cfg.logicBonus){ parts.push(["推理接近", opts.cfg.logicBonus]); total += opts.cfg.logicBonus; }
  var outcome = d20 === 20 ? "crit" : (d20 === 1 ? "fumble" : (total >= dc ? "success" : "fail"));
  return { d20:d20, parts:parts, total:total, dc:dc, outcome:outcome,
           appliedTrait:bd.appliedTrait, appliedWeak:bd.appliedWeak };
}

/* 擲前判定卡：先亮出屬性、DC 與每一項加值來源，再擲骰。 */






function outcomeText(o){ return { crit:"大成功", success:"成功", fail:"失敗", fumble:"大失敗" }[o] || o; }

function applyEffects(effIn, outcome, cfg){
  var parts = [];
  var eff = Object.assign({}, effIn || {});
  Verdict.gate(eff, cfg); /* 一致性檢查：態度冷淡、嘲諷、敵意時，不套用拉近關係的效果 */
  var isFail = outcome === "fail" || outcome === "fumble";
  /* 沒錢/補給不足不能全額成交：實付多少、效果就縮水多少，並寫明實付 */
  var costGold = Math.max(0, -(eff.gold || 0)), costSup = Math.max(0, -(eff.sup || 0));
  var paidGold = Math.min(S.gold, costGold), paidSup = Math.min(S.sup, costSup);
  var ratio = 1;
  if (costGold > 0) ratio = Math.min(ratio, paidGold / costGold);
  if (costSup > 0) ratio = Math.min(ratio, paidSup / costSup);
  cfg._paid = { gold:paidGold, sup:paidSup, costGold:costGold, costSup:costSup };
  if (ratio < 1){
    if ((eff.sup || 0) > 0) eff.sup = Math.floor(eff.sup * ratio);
    if ((eff.gold || 0) > 0) eff.gold = Math.floor(eff.gold * ratio);
    if ((eff.hp || 0) > 0) eff.hp = Math.floor(eff.hp * ratio);
    if (eff.item) delete eff.item;
    if ((eff.bond || 0) > 0 && ratio < 0.5) eff.bond = 0;
    if ((eff.att || 0) > 0 && ratio < 0.5) eff.att = 0;
    eff.gold = -paidGold;
    if (costSup > 0) eff.sup = (eff.sup > 0 ? eff.sup : 0) - paidSup;
    cfg._payNote = (paidGold <= 0 && paidSup <= 0)
      ? "你摸遍口袋，什麼也拿不出來。對方把貨收了回去，這筆交易只剩一句客套話。"
      : "你摸遍口袋，只湊得出" + (paidGold > 0 ? " " + paidGold + " 枚金幣" : "") +
        (costSup > 0 && paidSup > 0 ? (paidGold > 0 ? "和" : "") + " " + paidSup + " 份補給" : "") +
        "——不夠的部分，對方把貨收回去了，成交的份量也跟著縮水。";
  }
  var hp = eff.hp || 0;
  var hpNotes = [];
  /* 失敗不白走：這一幕本身沒有任何損失時，折損 1 份補給（沒有補給就扣 HP） */
  if (isFail && cfg.special !== "guardian" && !cfg.noCheck && !cfg.autoCheckKind &&
      hp >= 0 && (eff.gold || 0) >= 0 && (eff.sup || 0) >= 0){
    if (S.sup > 0){ eff.sup = (eff.sup || 0) - 1; cfg._wearNote = "空手而回，折損 1 份補給"; }
    else { hp = hp - 4; hpNotes.push("空手而回 -4"); }
  }
  if (hp < 0) hpNotes.push("本幕傷害 " + hp);
  if (hp < 0 && isFail){
    hp -= 3; hpNotes.push("失敗代價 -3");
    var red = failReduction();
    if (red){ var beforeRed = hp; hp = -Math.max(1, -hp - red); hpNotes.push("減傷 +" + (hp - beforeRed)); }
    if (cfg.affix && cfg.affix.failHp){ hp += cfg.affix.failHp; hpNotes.push("詞綴〈" + cfg.affix.name + "〉" + cfg.affix.failHp); }
  }
  /* 地區之魘重試有代價：看穿累積的同時，執念壓迫逐次遞增 */
  if (cfg.special === "guardian" && isFail && (S.guardianFails || 0) >= 1){
    var gExtra = Math.min(8, 2 + S.guardianFails * 2);
    hp -= gExtra; hpNotes.push("地區之魘壓迫遞增 -" + gExtra);
  }
  if (outcome === "fumble"){ hp -= 5; hpNotes.push("大失敗 -5"); }
  /* 回頭的人回響卡：每趟一次替同伴擋下傷害 */
  if (hp < 0 && S.mode !== "tavern" && S.echoCard === "look_back" && S.party && S.party.length > 0 && S.echoCardUsed && !S.echoCardUsed.shieldUsed){
    S.echoCardUsed.shieldUsed = true;
    hp = 0;
    hpNotes.push("回頭的人擋傷");
    parts.push({ t:"回響卡〈回頭的人〉替你擋下這次傷害", up:true });
  }
  if (hpNotes.length) cfg._hpNotes = hpNotes;
  var goldEff = eff.gold || 0;
  var curLabel = S.mode === "tavern" ? "金幣" : "零錢";
  if (outcome === "crit"){
    if (goldEff > 0){ goldEff += 5; cfg._critNote = "大成功：" + curLabel + "收穫 +5"; }
    else if (goldEff < 0){ var disc = Math.min(5, -goldEff); goldEff += disc; cfg._critNote = "大成功：少付 " + disc + " " + curLabel; }
    if (hp > 0){ hp += 4; cfg._critNote = (cfg._critNote ? cfg._critNote + " · " : "大成功：") + "回復 +4"; }
  }
  if (hp){ var before = S.hp; S.hp = clamp(S.hp + hp, 0, S.maxHp); var d = S.hp - before; if (d) parts.push({ t:(S.mode === "tavern" ? "HP " : "體力 ") + fmtSigned(d), up:d > 0 }); }
  /* 心神雙條結算（主線模式） */
  if (S.mode !== "tavern" && S.mind != null){
    var mindEff = eff.mind || 0;
    if (outcome === "fumble") mindEff -= 4;
    if (cfg._usedMemoryAdv){
      if (S.identity === "painter") parts.push({ t:"描摹 · 引用記憶免耗心神", up:true });
      else mindEff -= 10;
    }
    if (mindEff){
      var mb0 = S.mind;
      if (typeof adjustMind === "function") adjustMind(mindEff);
      else S.mind = clamp(S.mind + mindEff, 0, S.maxMind || 100);
      var dm = S.mind - mb0;
      if (dm) parts.push({ t:"心神 " + fmtSigned(dm), up:dm > 0 });
    }
  }
  if (goldEff){ var b2 = S.gold; S.gold = Math.max(0, S.gold + goldEff); var d2 = S.gold - b2; if (d2) parts.push({ t:curLabel + " " + fmtSigned(d2), up:d2 > 0 }); }
  if (eff.sup){ var add = eff.sup; if (add > 0 && S.anomaly === "harvest"){ add += 1; cfg._harvestExtra = 1; } var b3 = S.sup; S.sup = Math.max(0, S.sup + add); var d3 = S.sup - b3; if (d3) parts.push({ t:"補給 " + fmtSigned(d3), up:d3 > 0 }); }
  if (eff.bond){ S.bond = clamp(S.bond + eff.bond, 0, 10); }
  if (eff.reaction && S.mode !== "tavern" && typeof addReaction === "function"){
    var rAmt = (outcome === "success" || outcome === "crit") ? 2 : 1;
    addReaction(eff.reaction, rAmt);
    var rName = (typeof REACTIONS !== "undefined" && REACTIONS[eff.reaction]) ? REACTIONS[eff.reaction].name : eff.reaction;
    parts.push({ t:"反應〈" + rName + "〉+" + rAmt, up:eff.reaction !== "evade" });
  } else if (cfg.intent === "flee" && S.mode !== "tavern" && typeof addReaction === "function" && cfg.skelId && (kindOf(cfg.skelId) === "fight" || cfg.skelId === "ambush" || cfg.skelId === "echo")){
    addReaction("evade", 1);
    parts.push({ t:"反應〈逃避〉+1", up:false });
  }
  if (eff.item){ S.inventory.push(eff.item); parts.push({ t:"獲得道具「" + eff.item + "」", up:true }); }
  if (eff.att && cfg.npcId){ S.attitudes[cfg.npcId] = clamp((S.attitudes[cfg.npcId] || 0) + eff.att, -5, 5); }
  if (eff.clue && !S.clues[eff.clue]){
    S.clues[eff.clue] = true;
    var cLabel = eff.clue === "ledger" ? "取得灰色舊帳本線索" : (eff.clue === "echo" ? "取得夢魘線索" : (eff.clue === "rift" ? "取得現實縫隙線索" : "取得線索"));
    parts.push({ t:cLabel, up:true });
  }
  if (eff.flag === "insight"){
    var added = addBonusNext(2, null);
    parts.push({ t: added > 0 ? "下一次判定 +" + added : "線索加成已達上限 +" + BONUS_CAP, up:added > 0 });
  }
  return parts;
}


var INTENT_LABEL = { promise:"承諾", lie:"說謊", threaten:"威脅", help:"幫助", heal:"急救",
  defend:"防守", attack:"攻擊", sneak:"潛行", flee:"脫身", trade:"交易", pray:"祈禱", talk:"交談",
  search:"觀察", think:"思考", move:"移動", advance:"前進", rest:"休息", yield:"順從" };

function serializeCfg(cfg, roll){
  var out = {};
  ["attr","dc","label","input","parse","intent","evName","npcId","affix","skelId","special",
   "sEff","fEff","noTurn","noCheck","logicSkip","logicHits","logicBonus","extraIntents","autoCheckKind",
   "guessWrong","_guessWrongRegion","_rerolled","_rerollPromptShown",
   "optionIdx","stance","stanceCues","stanceSrc","verdictRoute","verdict"].forEach(function(k){ if (cfg[k] !== undefined) out[k] = cfg[k]; });
  out.roll = roll;
  return out;
}

function applyCheckLoot(cfg, roll, ok, deltas){
  var outcome = roll.outcome;
  /* 稀有獎勵：判定成功小機率 */
  if (ok && roll.d20 && RNG.next() < (outcome === "crit" ? 0.16 : 0.08)){
    var rareKind = RNG.pick(S.shards > 0 ? ["item","dialogue","resonance"] : ["item","dialogue"]);
    if (rareKind === "dialogue" && Verdict.cold(cfg)) rareKind = "item";
    cfg._rareKind = rareKind;
    if (rareKind === "item"){
      var rareItem = S.mode === "tavern"
        ? RNG.pick(["星核","月光藥劑","命運骰子","回響鈴"])
        : RNG.pick(["老式底片相機","薄荷糖罐","幸運硬幣","錄音筆"]);
      cfg._rareItem = rareItem;
      S.inventory.push(rareItem);
      cfg.rare = "★ 稀有道具〈" + rareItem + "〉";
      deltas.push({ t:"★ 稀有道具「" + rareItem + "」", up:true });
    } else if (rareKind === "dialogue"){
      S.bond = clamp(S.bond + 1, 0, 10);
      cfg.rare = "★ 霧裡的真話（有人輕聲吐露了心事）";
      deltas.push({ t:"★ 霧裡的真話", up:true });
    } else {
      var resAdd = addBonusNext(3, null);
      var hpBeforeRes = S.hp;
      S.hp = clamp(S.hp + 10, 0, S.maxHp);
      if (S.mode !== "tavern" && S.mind != null) adjustMind(10);
      cfg.rare = "★ 記憶清醒（體力 +" + (S.hp - hpBeforeRes) + " · 下一次判定 +" + resAdd + "）";
      deltas.push({ t:"★ " + cfg.rare.slice(2), up:true });
    }
  }
  if (ok && !cfg.noCheck && cfg.attr && cfg.dc > 0 && cfg.special !== "guardian" && (outcome === "crit" || RNG.next() < 0.25)){
    var pool = S.mode === "tavern" ? ["藥水","治療繃帶","星塵粉","筆記本"] : DROP_POOL;
    var drop = RNG.pick(pool);
    S.inventory.push(drop);
    deltas.push({ t:"獲得道具「" + drop + "」", up:true });
  }
}


/* 公開管線（唯一定義）：SettlementStages 結算前守衛（守護者
 * 合法性/後果 cfg/出價/複製/入隊前置）→ SpecStages（守護者
 * 明確答題不擲骰、unknown 澄清攔截）→ resolveActionCore。
 * story 守護者路徑 hook 整合時插入 SpecStages 與 Core 之間。 */
function resolveAction(cfg){
  if (typeof SettlementStages !== "undefined" && SettlementStages)
    cfg = SettlementStages.resolvePre(cfg);
  if (typeof SpecStages !== "undefined" && SpecStages){
    var p = SpecStages.resolvePre(cfg);
    if (p.handled) return;
    cfg = p.cfg;
  }
  if (ResolvePipeline.resolveUnderstandGuardian)
    cfg = ResolvePipeline.resolveUnderstandGuardian(cfg);
  return resolveActionCore(cfg);
}
function resolveActionCore(cfg){
  if (S.busy) return;
  S.busy = true;
  if (!cfg.verdict) cfg.verdict = Verdict.build(cfg); /* 這次行動唯一的判定結果，後面所有效果都照它 */
  cfg._before = snapshotState();
  cfg._invBefore = S.inventory.slice();
  cfg._echoesAdded = (S._pendingEchoes || []).slice();
  S._pendingEchoes = [];
  if (!cfg.noTurn && !cfg._alreadyCountedTurn) S.turnsUsed++;
  renderAll(); /* 立刻顯示玩家剛說的話與擲骰狀態，不要等動畫結束才有反應 */
  var applyFinish = function(roll){
    S._pendingResolution = null;
    cfg._traitApplied = !!roll.appliedTrait;
    cfg._weakApplied = !!roll.appliedWeak;
    var outcome = roll.outcome;
    var ok = outcome === "success" || outcome === "crit";
    var eff = ok ? cfg.sEff : cfg.fEff;
    /* 日常免判定：收穫打折（營火付補給的休息不打折），不保證全額領獎 */
    if (cfg.noCheck && ok && eff){
      var de = Object.assign({}, eff), changed = false;
      if ((de.hp || 0) > 0 && !(cfg.skelId === "campfire" && (de.sup || 0) < 0)){
        var nh = Math.max(4, Math.round(de.hp * 0.65));
        if (nh !== de.hp){ de.hp = nh; changed = true; }
      }
      if ((de.gold || 0) > 0){ de.gold = Math.floor(de.gold / 2); changed = true; }
      if ((de.sup || 0) > 1){ de.sup = 1; changed = true; }
      if ((de.bond || 0) > 1){ de.bond = 1; changed = true; }
      if (changed){ eff = de; cfg._dailyDiscounted = true; }
    }
    /* 近失效應：差 1–2 點失敗 */
    cfg.nearMiss = !!(roll.d20 && outcome === "fail" && roll.dc - roll.total >= 1 && roll.dc - roll.total <= 2);
    /* 權柄技能：只有真的擲骰且屬性符合才消耗；
       屬性不符不靜默解除——保留啟用並提示；免判定不消耗技能與道具加成。 */
    cfg._bonusKept = !roll.d20 && bonusNextTotal(null) > 0;
    if (S.armedSkill != null && S.skills && S.skills[S.armedSkill]){
      var ask2 = S.skills[S.armedSkill];
      if (roll.d20 && skillFits(ask2, cfg.attr)){
        ask2.uses = Math.max(0, ask2.uses - 1);
        ask2.cdUntil = S.turnsUsed + ask2.cooldown;
        cfg.skillUsed = ask2.name;
        cfg._skillEffect = ask2.effect || null;
        var hp42 = ask2.debuff && /HP -(\d+)/.exec(ask2.debuff); if (hp42) cfg._skillDebuffHp = +hp42[1];
        else if (ask2.debuff) S._skillDebuff = true;
        S.armedSkill = null;
      } else {
        cfg.skillKept = ask2.name;
        if (roll.d20) setTimeout(function(){
          toast("權柄〈" + ask2.name + "〉與本次" + ATTR_NAME[cfg.attr] + "判定不符，未消耗，仍保持啟用。");
        }, 60);
      }
    }
    if (roll.d20){
      S.bonusNext = { all:0, byAttr:{} };
      if (S._skillDebuff){ S.bonusNext.all -= 1; S._skillDebuff = false; }
      S.lastFailAttr = (!ok) ? cfg.attr : null; /* 學生〈學得快〉 */
    }
    cfg._usedMemoryAdv = !!(S.useMemoryAdvantage && S.mode !== "tavern" && roll.d20);
    S.useMemoryAdvantage = false;
    if (roll.d20) pushStory("roll", "", roll);
    var deltas = applyEffects(eff, outcome, cfg);
    /* 護理師〈急救〉：戰鬥勝利後自動回復體力 */
    if (ok && S.mode !== "tavern" && S.identity === "nurse" &&
        (cfg.special === "guardian" || (cfg.skelId && (kindOf(cfg.skelId) === "fight" || cfg.skelId === "ambush")))){
      var nh0 = S.hp; S.hp = clamp(S.hp + 10, 0, S.maxHp);
      if (S.hp > nh0) deltas.push({ t:"急救（護理師）體力 +" + (S.hp - nh0), up:true });
    }
    /* 空的座位：探索失敗不會多花一幕 */
    if (!ok && !cfg.noTurn && S.mode !== "tavern" && S.echoCard === "empty_seat" &&
        cfg.skelId && kindOf(cfg.skelId) === "explore" && S.turnsUsed > 0){
      S.turnsUsed = Math.max(0, S.turnsUsed - 1);
      deltas.push({ t:"回響卡〈空的座位〉探索失敗不耗幕", up:true });
    }
    /* 畫家〈描摹〉：在事件裡看穿或觀察成功時自動描下本區線索 */
    if (ok && S.mode !== "tavern" && S.identity === "painter" &&
        (cfg.intent === "search" || cfg.intent === "think") && S.paintedClues){
      var crid = regionNow().id;
      if (S.paintedClues.indexOf(crid) < 0){
        S.paintedClues.push(crid);
        deltas.push({ t:"描摹 · 畫下本區線索", up:true });
      }
    }
    if (cfg._skillDebuffHp){
      var hb0 = S.hp; S.hp = clamp(S.hp - cfg._skillDebuffHp, 0, S.maxHp);
      if (S.hp !== hb0) deltas.push({ t:"HP " + (S.hp - hb0) + "（權柄反噬）", up:false });
      cfg._hpNotes = (cfg._hpNotes || []).concat(["權柄反噬 -" + cfg._skillDebuffHp]);
    }
    if (cfg._skillEffect && ok){
      var se = cfg._skillEffect;
      if (se.kind === "heal" && S.hp < S.maxHp){
        var hb1 = S.hp; S.hp = clamp(S.hp + se.val, 0, S.maxHp);
        deltas.push({ t:"HP +" + (S.hp - hb1) + "（" + se.label + "）", up:true });
      } else if (se.kind === "bond" && !Verdict.cold(cfg)){
        S.bond = clamp(S.bond + 1, 0, 10);
        deltas.push({ t:"羈絆 +1（" + se.label + "）", up:true });
      } else if (se.kind === "insight"){
        var seAdd = addBonusNext(1, null);
        if (seAdd > 0) deltas.push({ t:"下一次判定 +" + seAdd + "（" + se.label + "）", up:true });
      }
    }
    if (cfg.guessWrong && !ok){
      S.guessWrongTotal = (S.guessWrongTotal || 0) + 1;
      var gb0 = S.hp; S.hp = clamp(S.hp - 4, 0, S.maxHp);
      deltas.push({ t:"HP " + (S.hp - gb0) + "（推理猜錯）", up:false });
      cfg._hpNotes = (cfg._hpNotes || []).concat(["推理猜錯 -4"]);
    }
    /* 經驗與掉落 */
    var xpGain = cfg.logicSkip ? 12 : (cfg.noCheck ? 6 :
      (cfg.special === "guardian" ? (ok ? 15 : 5) : (outcome === "crit" ? 15 : (ok ? 10 : 4))));
    gainXp(xpGain, deltas);
    if (cfg.nearMiss){
      var nmAdd = addBonusNext(2, null);
      deltas.push({ t: nmAdd > 0 ? "就差一點 · 洞察 +" + nmAdd + "（下一次判定）" : "就差一點 · 加成已達上限 +" + BONUS_CAP, up:nmAdd > 0 });
    }
    applyCheckLoot(cfg, roll, ok, deltas);
    var resText = fillText(eff.text || "", S.current || { region:regionNow(), affix:cfg.affix, npcId:cfg.npcId });
    var tellCore = resText;
    if (cfg.logicSkip)
      resText = "話一出口，你就知道說中了關鍵。" + resText;
    if (cfg.nearMiss){
      var nmMap = {
        attack:"就差一點。你的攻擊擦過要害，霧在最後一刻偏了方向——但它偏的方向，你看懂了。",
        search:"就差一點。關鍵的細節在指尖前滑走，你卻看清了它藏身的方向。",
        talk:"就差一點。話到嘴邊，對方的眼神鬆動了一瞬——下一句，你知道該怎麼說了。",
        move:"就差一點。指尖擦過落點，身體卻記住了那個距離。",
        think:"就差一點。答案的輪廓浮出來了，只差最後一塊拼圖。",
        flee:"就差一點。出口就在眼前，霧卻先一步合攏——你記住了它合攏的節奏。"
      };
      resText = (typeof nearMissLine === "function" ? nearMissLine(cfg) : (nmMap[cfg.intent] || nmMap.think)) + resText;
    }
    if (cfg._payNote) resText += cfg._payNote;
    if (cfg.extraIntents && cfg.extraIntents.length)
      resText += extraIntentLine(cfg.extraIntents);
    if (cfg._harvestExtra) resText += "豐饒季的土地額外多給了 1 份補給，背包沉了一點。";
    if (cfg.guessWrong && !ok)
      resText += guessWrongLine(cfg, resText);
    else if (cfg.special === "guardian")
      resText += ok ? (GUARDIAN_PASS_LINE[regionNow().id] || "") : guardianFailText();
    var twTail = traitWeaknessTail(cfg, outcome);
    if (twTail) resText += twTail;
    if (cfg.rare) resText += rareNarrative(cfg);
    resText += aftermathOnce(resText, consequenceTail(cfg, outcome));
    rememberScene(cfg, outcome);
    if (typeof Narration === "object") resText = Narration.ensure(resText, cfg, outcome);
    var resEntry = pushStory("res", resText, { deltas:deltas });
    var actWords = cfg.input ? "「" + clipWords(cfg.input, 40) + "」" : String(cfg.label || "").replace(/^自由行動：/, "");
    S.keyChoices.push(cfg.evName + "：" + actWords + "（" + outcomeText(outcome) + "）");
    S.lastAct = { ev:cfg.evName, words:actWords, ok:ok, free:!!cfg.input };
    if (cfg.npcId) npcRemember(cfg.npcId, "在" + cfg.evName + "，旅人" + (cfg.input ? "說要" + actWords : "選擇" + actWords) + "，" + (ok ? "成了" : "沒成"), S.turnsUsed);
    else if (tavernSpeaker()) npcRemember("client", "旅人" + (cfg.input ? "說要" + actWords : "選擇" + actWords) + "，" + (ok ? "成了" : "沒成"), S.turnsUsed);
    Teller.narrate(resEntry, (resText.indexOf(tellCore) >= 0 ? resText.slice(resText.indexOf(tellCore)) : tellCore), resText.indexOf(tellCore), cfg, outcome, deltas, cfg._invBefore || []);
    if (cfg.skelId === "echo" && !S.clues.echo) S.echoFailed = true; /* 逃離/攻擊成功也沒拿到線索，一樣可補救 */
    if (S.clues.echo) S.echoFailed = false;
    S.log.push({ turn:S.turnsUsed, type:"check", event:cfg.evName, skel:cfg.skelId || null, verdict:cfg.verdict || null,
      special:cfg.special || null, action:cfg.label, input:cfg.input || null, intent:cfg.intent || null,
      region:regionNow().id, regionName:regionNow().name, npcId:cfg.npcId || null,
      outcome:outcome, resultText:resText,
      echoesAdded:(cfg._echoesAdded || []).map(function(e){ return { type:e.type, text:e.text }; }),
      pipeline:{ input:cfg.input || null, parsed:cfg.parse || null, adjudication:{ attr:cfg.attr, dc:cfg.dc, no_turn:!!cfg.noTurn, no_check:!!cfg.noCheck, logic_skip:!!cfg.logicSkip, near_miss:!!cfg.nearMiss, rare:cfg.rare || null, skill_used:cfg.skillUsed || null } },
      roll: roll.d20 ? { d20:roll.d20, parts:roll.parts, total:roll.total, dc:roll.dc, outcome:roll.outcome } : null,
      deltas:deltas.map(function(x){ return x.t; }),
      state:{ hp:S.hp, gold:S.gold, sup:S.sup, shards:S.shards, bond:S.bond, level:S.level, xp:S.xp, echoes:S.echoes.length } });
    S.busy = false;
    S._lastOutcome = outcome;
    S._stageOutcome = null;
    S.awaiting = true;
    if (S.mode === "tavern" && S.phase === "event" && cfg.special !== "guardian" && cfg.special !== "risky") tavernTimeStep(ok, deltas);
    afterResolution(cfg.special, outcome); /* 先定下一步，副標才不會寫錯狀態 */
    resEntry.changeLog = buildChangeLog(cfg, roll, deltas, cfg._before, cfg._echoesAdded);
    if (S.phase === "ended"){
      GuardUi.appendEndSummary(changeLogHtml(resEntry.changeLog));
    }
    if (S.phase !== "ended"){
      renderAll();
      if (typeof playBattleFx === "function") playBattleFx(cfg, outcome);
      spawnFloaters(deltas, outcome);
      if (cfg.special === "guardian" && ok) shardFly();
      renderStatus();
    }
    saveGame();
    scrollDialogue();
  };
  var finish = function(roll){
    var ok = roll.outcome === "success" || roll.outcome === "crit";
    var curSk = S.current && S.current.skel;
    var isFatal = !!(S.mode !== "tavern" && curSk && curSk.fatal && !curSk.act && roll.d20 === 1);
    var rerollItem = S.inventory.indexOf("幸運硬幣") >= 0 ? "幸運硬幣" : (S.inventory.indexOf("命運骰子") >= 0 ? "命運骰子" : null);
    /* 回響卡〈沒說完的話〉：每場戰鬥可免費重擲一次「說」 */
    var freeTalkReroll = !ok && roll.d20 && !cfg._rerolled && !cfg._talkRerollUsed &&
      S.mode !== "tavern" && S.echoCard === "unfinished_words" &&
      (cfg.intent === "talk" || cfg.intent === "promise") &&
      (cfg.special === "guardian" || (curSk && (kindOf(curSk.id) === "fight" || curSk.id === "ambush")));
    if (freeTalkReroll){
      cfg._talkRerollUsed = true;
      cfg._rerolled = true;
      pushStory("sys", "回響卡〈沒說完的話〉輕輕發燙——剛才卡在喉嚨的那句，你還能再說一次！");
      renderAll();
      var rollT = rollCheck(cfg.attr, cfg.dc, { guardian: cfg.special === "guardian", cfg:cfg });
      animateCheck(cfg, rollT, function(){ try { applyFinish(rollT); } catch (err){ recoverFromError(err); } });
      return;
    }
    /* 保命重擲（幸運硬幣／命運骰子）：失敗或致命自然 1 時詢問重擲 */
    if (!ok && roll.d20 && !cfg._rerolled && (S.rerollArmed || rerollItem)){
      if (S.rerollArmed){
        S.rerollArmed = false;
        cfg._rerolled = true;
        pushStory("sys", (S.mode === "tavern" ? "命運骰子" : "幸運硬幣") + "在口袋裡微微發燙，替你拉回剛才那一秒。");
        renderAll();
        var roll2 = rollCheck(cfg.attr, cfg.dc, { guardian: cfg.special === "guardian", cfg:cfg });
        animateCheck(cfg, roll2, function(){ try { finish(roll2); } catch (err){ recoverFromError(err); } });
        return;
      }
      S._rerollPending = true;
      S.busy = false;
      var rerollShown = !!cfg._rerollPromptShown;
      cfg._rerollPromptShown = true;
      S._pendingResolution = serializeCfg(cfg, roll);
      var rrKey = S.phase + ":" + S.turnsUsed + ":" + (curSk ? curSk.id : "");
      if (!rerollShown && S._rerollAskKey !== rrKey){
        S._rerollAskKey = rrKey;
        pushStory("sys", isFatal
          ? "【致命判定 · 自然 1】眼看就要出致命意外！口袋裡的「" + rerollItem + "」正在發燙——要用它保命重擲一次嗎？"
          : "結果不如人意。口袋裡的「" + rerollItem + "」微微發熱——要用它重來一次嗎？");
      }
      saveGame();
      renderAll();
      renderChoices([
        { label:"使用" + rerollItem + "，重擲一次（剛才擲出 " + roll.d20 + "，總計 " + roll.total + "，難度 " + roll.dc + "）", primary:true, fn:function(){
            var i = S.inventory.indexOf(rerollItem);
            if (i >= 0) S.inventory.splice(i, 1);
            S._rerollPending = false; S.busy = true; cfg._rerolled = true;
            pushStory("sys", "你緊攥住「" + rerollItem + "」，強迫自己搶回那半秒的先機。");
            renderAll();
            var roll3 = rollCheck(cfg.attr, cfg.dc, { guardian: cfg.special === "guardian", cfg:cfg });
            animateCheck(cfg, roll3, function(){ try { finish(roll3); } catch (err){ recoverFromError(err); } });
          } },
        { label:isFatal ? "接受這個結果（觸發意外早退結局）" : "接受這個結果（擲出 " + roll.d20 + "，" + outcomeText(roll.outcome) + "）", fn:function(){
            S._rerollPending = false; S.busy = true;
            if (isFatal) S._fatalTriggered = true;
            applyFinish(roll);
          } }
      ]);
      return;
    }
    if (isFatal) S._fatalTriggered = true;
    applyFinish(roll);
  };
  if (cfg.noCheck || cfg.logicSkip || !cfg.attr || cfg.dc <= 0){
    var autoOk = cfg.autoCheck ? cfg.autoCheck() : true;
    finish({ outcome: autoOk ? "success" : "fail", daily:!!cfg.noCheck, logic:!!cfg.logicSkip });
    return;
  }
  var roll = cfg._presetRoll || rollCheck(cfg.attr, cfg.dc, { guardian: cfg.special === "guardian", cfg:cfg });
  /* 擲骰即鎖定存檔：動畫中重整也只能接受同一顆骰子，不能看骰重打 */
  S._pendingResolution = serializeCfg(cfg, roll);
  saveGame();
  animateCheck(cfg, roll, function(){ try { finish(roll); } catch (err){ recoverFromError(err); } });
}

function chooseOption(idx){
  var ev = S.current, sk = ev.skel, opt = sk.options[idx];
  var dc = eventDc(opt);
  var cfg = { attr:opt.attr, dc:dc, label:opt.t, sEff:opt.s, fEff:opt.f, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id, optionIdx:idx, stance:"choice" };
  if (!opt.attr || dc <= 0){
    cfg.autoCheckKind = "sup";
    cfg.autoCheck = function(){ return !(opt.s && opt.s.sup < 0 && S.sup <= 0); };
  }
  resolveAction(cfg);
}



function guardianFree(intent, text, parse){
  var R = regionNow();
  var oc = guardianTrialOutcome(text, R) || guardianOutcome(intent.id, R);
  var logic = LogicJudge.judge(text, "guardian", R.id);
  var extraG = ((parse && parse.intents) || []).filter(function(x){
    return x.id !== intent.id && x.id !== "advance" &&
      !(intent.id === "promise" && x.id === "talk");
  }).slice(0, 2).map(function(x){ return INTENT_LABEL[x.id] || x.id; });
  resolveAction({
    attr:oc.attr, dc:oc.dc, noTurn:true, extraIntents:(isSuggestionText(text) ? [] : extraG),
    logicSkip:logic.pass, logicHits:logic.hits || [],
    guessWrong:!!logic.guess && !logic.pass,
    _guessWrongRegion:logic.reason === "wrong-region",
    label:"自由行動：" + text, input:text, parse:parse, intent:intent.id,
    evName:"守護者試煉·" + R.guardian, npcId:null, affix:null, special:"guardian",
    skelId:"guardian", sEff:oc.sEff, fEff:oc.fEff
  });
}


function afterResolution(special, outcome){
  if (S._fatalTriggered){ S._fatalTriggered = false; return endRun("early-accident"); }
  if (S.hp <= 0) return S.mode === "tavern" ? endTavern(false) : endRun("lost-hp");
  if (S.mode !== "tavern" && S.mind != null && S.mind <= 0) return endRun("lost-mind");
  if (special === "risky" || special === "defend"){ S.pendingNext = "guardian"; return showContinue(); }
  var ok = outcome === "success" || outcome === "crit";
  if (special === "guardian" && ok){
    codexUnlock("guardians", regionNow().id);
    S.shards = Math.min(3, (S.shards || 0) + 1);
    S.guardianFails = 0; S._guardDefendCount = 0;
    var last = S.log[S.log.length - 1];
    if (last && last.type === "check"){ last.shardGained = true; last.state.shards = S.shards; }
    S._travelFrom = { regionId:regionNow().id, guardian:regionNow().guardian, kind:"shard" };
    if (S.regionIdx >= 2) S.pendingNext = "gate";
    else S.pendingNext = "interlude";
    return showContinue();
  }
  if (special === "guardian"){
    S.guardianFails++;
    S.guardianRetryTotal = (S.guardianRetryTotal || 0) + 1;
    if (S.guardianFails >= GUARDIAN_TRIES) return guardianTurnsAway();
    S.pendingNext = "guardian";
    return showContinue();
  }
  if (S.phase === "event"){
    S.eventInRegion++;
    if (S.mode === "tavern"){
      if (ok) S.questWins = (S.questWins || 0) + 1;
      S.pendingNext = S._questLate ? "tavern-late" : (S.eventInRegion >= 6 ? "tavern-end" : "event");
      return showContinue();
    }
    /* 若第三區剛做完 act3（夢魘第三階段），接著進最後的選擇／霧的邊緣結算或本區地區之魘 */
    S.pendingNext = S.eventInRegion >= regionEventCount() ? "guardian" : "event";
    return showContinue();
  }
  showContinue();
}


/* 公開管線（唯一定義）：GuardStages 冪等閘 → proceedNextCore。
 * story 自動前進停用 hook 整合時插入閘與 Core 之間。 */
function proceedNext(){
  if (typeof GuardStages !== "undefined" && GuardStages && !GuardStages.proceedNextGate()) return;
  return HookPipeline.around("proceedNext", proceedNextCore, this, arguments);
}
function proceedNextCore(){
  if (QuestActions.active(S)) return QuestActions.renderActions();
  var n = S.pendingNext;
  S.awaiting = false;
  if (n === "event") presentEvent();
  else if (n === "guardian") presentGuardian();
  else if (n === "interlude"){ S.regionIdx++; S.eventInRegion = 0; presentInterlude(false); }
  else if (n === "gate") presentGate();
  else if (n === "time-end") endRun("lost-time");
  else if (n === "tavern-end") endTavern(true);
  else if (n === "tavern-late") endTavern(false, "late");
}

function regionExclusive(rng, regionId){
  var ids = SKELETONS.filter(function(sk){ return sk.region === regionId; }).map(function(sk){ return sk.id; });
  return ids.length ? rng.pick(ids) : null;
}

function pickKind(rng){
  var tot = 0; STORY_KINDS.forEach(function(k){ tot += KIND_WEIGHT[k]; });
  var x = rng.next() * tot;
  for (var i = 0; i < STORY_KINDS.length; i++){ x -= KIND_WEIGHT[STORY_KINDS[i]]; if (x < 0) return STORY_KINDS[i]; }
  return STORY_KINDS[STORY_KINDS.length - 1];
}

function kindOf(id){ return EVENT_KIND[id] || null; }


function storyState(){
  if (!S) return;
  if (!S.party) S.party = [];
  if (!S.partyLeft) S.partyLeft = [];
  if (!S.chains) S.chains = [];
  if (!S.feats) S.feats = {};
  ["force","plunder","spare","trades","joined","tribute","gang","evade"].forEach(function(k){ S.feats[k] = S.feats[k] || 0; });
  S.notoriety = S.notoriety || 0;
  if (!S.acts) S.acts = {};
}

function regionGuardianAt(i){
  var id = S && S.regions ? S.regions[i] : null, g = "守門人";
  REGIONS.forEach(function(r){ if (r.id === id) g = r.guardian; });
  return g;
}

function storyFill(t){
  t = String(t == null ? "" : t);
  if (t.indexOf("{") < 0 || !S) return t;
  return t.replace(/\{g1\}/g, regionGuardianAt(0)).replace(/\{g2\}/g, regionGuardianAt(1)).replace(/\{g3\}/g, regionGuardianAt(2))
          .replace(/\{foe\}/g, S._chainFoe || "那個人");
}


/* ============================================================
   擴充（三十八）：同一個判定結果決定所有效果。
   先判定「意圖＋態度」，再決定這一幕走哪個結果；同行、入夥、手記抉擇、
   羈絆與好感都只從這個判定結果推出來，不再事後用關鍵字或事件的預設選項另外觸發。
   最後一道一致性檢查：態度是不理、嘲諷或敵意時，拉近關係的效果（羈絆、好感、回禮）不套用，
   並記在紀錄裡；拒絕或冷淡時不會成立任何同行、入夥。
   ============================================================ */
var Stance = (function(){
  var SEV = { accept:0, neutral:0, choice:0, decline:1, dismiss:2, mock:3, hostile:4 };
  var S2T = { "无":"無","别":"別","滚":"滾","谢":"謝","兴":"興","关":"關","烦":"煩","闪":"閃","开":"開","应":"應","绝":"絕",
    "说":"說","么":"麼","这":"這","们":"們","会":"會","帮":"幫","带":"帶","买":"買","听":"聽","让":"讓","鸟":"鳥","懒":"懶",
    "闲":"閒","没":"沒","骗":"騙","废":"廢","来":"來","愿":"願","离":"離","远":"遠","点":"點","边":"邊","见":"見","过":"過",
    "还":"還","对":"對","厉":"厲","乐":"樂","题":"題","欢":"歡","当":"當","决":"決","确":"確","晓":"曉","个":"個","吗":"嗎",
    "话":"話","结":"結","处":"處","干":"干","滚":"滾","识":"識","认":"認","吧":"吧","赶":"趕","陪":"陪","跟":"跟","随":"隨","视":"視","讨":"討","厌":"厭","罢":"罷","闭":"閉","杀":"殺","给":"給","啰":"囉","赶":"趕","边":"邊" };
  function norm(t){
    t = String(t || "").toLowerCase();
    var out = "";
    for (var i = 0; i < t.length; i++){ var c = t.charAt(i); out += S2T[c] || c; }
    /* 雙重否定先化成肯定：「不得不帶上他」「不是不想跟你走」 */
    out = out.replace(/ㄌ|惹(?=[\s!！。.~～]*$)|了啦/g, "了").replace(/ㄅ/g, "不").replace(/齁|捏|欸(?=[\s!！。.~～]*$)/g, "");
    /* 常見的同音錯字（只拿來判態度，不改玩家看到的字）：布要→不要、根你→跟你、無事他→無視他、不里→不理 */
    out = out.replace(/[布部步佈](?=要|想|用|必|需要)/g, "不").replace(/根(?=你|他|她|我|著|上|來)/g, "跟")
             .replace(/無事(?=他|她|你|牠|對方)/g, "無視").replace(/不[里裡李哩](?=他|她|你|牠|會|睬)/g, "不理")
             .replace(/(^|[^0-9])88(?![0-9])/g, "$1掰掰");
    return out.replace(/不得不|不能不|不可不|不會不|怎麼可能不|哪能不|何嘗不|不是不|並非不|沒有不/g, "必")
              .replace(/\s+/g, " ");
  }
  var HOSTILE = /滾(?=開|蛋|遠|一邊|出去|吧|啦|喔|哦|[!！。，,]|$)|去死|找死|閉嘴|廢物|白痴|白癡|智障|蠢貨|你算老幾|干你屁事|幹你屁事|揍死你|宰了你|殺了你|砍死你|fuck|shut up|piss off|go to hell|screw you/g;
  var MOCK = /呵呵|笑死|最好是|好棒棒|棒棒噠|才怪|騙誰|鬼才信|信你才怪|你行你上|你行你來|好啦好啦|對對對|你說的都對|你最厲害|你好厲害喔|你很會.{0,4}(?:喔|耶|欸|哦)|\blol\b|\blmao\b|yeah right|sure buddy|whatever you say/g;
  var DISMISS = /受夠了|煩死了|好煩|很煩|(?:別|不要)再?(?:來)?(?:找|煩|跟|纏)(?:著)?我|無視|不理(?!解|想|性|由|論|智)|沒(?:有)?(?:理|搭理|理會|回應|回答|接話)(?!解|由|想|性)|別理|懶得(?:跟|和|同)?(?:你|他|她)?(?:理|管|鳥|聽|回|搭|廢話|囉嗦|多說)?|不甩|不鳥|不想理|視而不見|置之不理|不搭理|不回應|不回答|不接話|裝(?:作|做)?沒(?:聽|看)(?:到|見)|當作沒(?:聽|看)(?:到|見)|假裝沒(?:看|聽)(?:到|見)|關我屁事|關我什麼事|不關我的事|干我屁事|少管閒事|少來|走開|閃開|閃一邊|別煩|別吵|別跟著我|離我遠(?:一)?點|請你離開|你(?:可以)?走吧|當(?:作|做)?.{0,3}不存在|(?:不|沒)(?:看|瞧)(?:都不看|他|她|你|.{0,3}一眼)|沒空(?:理|管|陪|聽)?|ignore|go away|leave me alone|not my problem|get lost|whatever/g;
  var DECLINE = /另請高明|(?:你|您)(?:還是|就|先)?(?:留在|待在|回)(?:這|原地|那|家)|頭也不回|轉身(?:就)?(?:走|離開)|繞(?:過|開)(?:他|她|牠|你|對方|去)|(?:一個人|自己|獨自)(?:往前|繼續|先)?(?:走|上路|離開|就好|來就好|就行)|不太想|不怎麼想|掰掰|拜拜|再見|\bbye\b|下次再說|婉拒|拒絕|回絕|謝絕|免了|免啦|算了(?![一算])|不用了|不用啦|不用麻煩|不必了|不必麻煩|一個人就好|(?:習慣|寧願|想要?)(?:一個人|自己)(?:走|上路|就好)?|你走你的|還是不要|不要好了|not today|不收(?:留|下)?(?![到穫])|不需要(?!謝|擔心|害怕|怕|緊張|客氣)|再說吧|下次吧|改天吧|沒興趣|不感興趣|謝謝不用|謝了不用|不要了|才不要|不要啦|不要咧|不要喔|不行(?!動)|不可以|恕難從命|各走各|no thanks|no thank you|not interested|i'?ll pass|\bnope\b|\bnah\b|\bno\b(?! problem| worries)|(?:^|[^受忍免大少過得])不了(?!解)/g;
  var ACCEPT = /好啊|好呀|好的|好吧|好哇|當然|沒問題|走吧|一起走|跟我來|跟上來|跟著我|歡迎|成交|同意|答應你|願意|樂意|求之不得|就這麼辦|\byes\b|\bsure\b|\bok(?:ay)?\b|\bdeal\b|let'?s go|come with me|join me|no problem/g;
  var ENGAGE = /跟|同行|一起|加入|入夥|帶|收留|照顧|同伴|夥伴|搭檔|作伴|收下|答應|接受|幫|買|相信|合作|交易|結盟|陪|\bfollow\b|\bjoin\b|\bhelp\b|\bbuy\b|go with|take (?:you|him|her)/g;
  var ENGAGE_SOFT = /理(?:他|她|你|會)|聽(?:你|他|她)的|管(?:他|她|你|任何人|別人|誰)|信(?:你|他|她)/g;   /* 只有被否定時才算數：「不聽他的」是拒絕，「我聽他唱歌」不是答應 */
  var NEG = /不需要|不要|不讓|沒有?要|沒打算|不想要?|不太想|不怎麼想|不願意?|不打算|不肯|不會|不準備|不再|不必|不用|甭|沒打算|才不|絕不|決不|不可能|不能|沒辦法|沒法|無法|誰要|別|don'?t|do not|won'?t|will not|never|not going to/g;
  var BARE_NEG = /不(?=跟|同行|一起|加入|入夥|帶|收|答應|接受|幫|買|相信|信|合作|交易|結盟|陪|理|管|聽|好吧|好啊|歡迎|同意|願)/g;
  var HEDGE = /^(?:知道|確定|曉得|清楚|太確定)/;
  var THIRD = /(?:他|她|牠|它|對方|他們|她們)$/;
  var BOSSY = /(?:讓|叫|請|要)(?:他|她|牠|它|對方|他們|她們)$/;
  function each(re, s, fn){ re.lastIndex = 0; var m; while ((m = re.exec(s)) !== null){ fn(m); if (m[0] === "") re.lastIndex++; } }
  function thirdPerson(s, i){
    if (s.charAt(i) === "別") return false;   /* 「叫他別跟來」：命令對方，算旅人的意思 */ var pre = s.slice(Math.max(0, i - 3), i); return THIRD.test(pre) && !BOSSY.test(s.slice(Math.max(0, i - 4), i)); }
  function clauseSignals(c, isQ, base, sig){
    function add(kind, pos, cue){ sig.push({ kind:kind, pos:base + pos, cue:cue }); }
    each(HOSTILE, c, function(m){ add("hostile", m.index, m[0]); });
    /* 反問式的拒絕：「誰要跟你走？」問號也改變不了意思 */
    /* 用問句邀請：「你要不要跟我走？」「一起走好嗎？」是答應同行的意思 */
    if (isQ) each(/(?:要不要|想不想|願不願意|願意|要|想)(?:跟|和|同)(?:我|我們)(?:走|一起|同行|上路|去)|(?:一起|跟我)(?:走|上路)(?:嗎|好嗎|吧)?$|come with me|join me/g, c, function(m){
      if (!/(?:不|別|才不)$/.test(c.slice(0, m.index))) add("accept", m.index, m[0]);
    });
    var RHET = /誰(?:要|想|會|稀罕|理)|你以為我會|你覺得我會|憑什麼要我|想得美|做夢吧?|想太多/g;
    var rhetAt = -1;
    each(RHET, c, function(m){ if (rhetAt < 0) rhetAt = m.index; add("decline", m.index, m[0]); });
    each(MOCK, c, function(m){ add("mock", m.index, m[0]); });
    if (!isQ){
      each(DISMISS, c, function(m){ if (!thirdPerson(c, m.index)) add("dismiss", m.index, m[0]); });
      each(DECLINE, c, function(m){ if (!thirdPerson(c, m.index)) add("decline", m.index, m[0].replace(/^[^不]*(?=不了)/, "")); });
    }
    var scopes = [];
    if (!isQ){
      each(NEG, c, function(m){
        var i = m.index, after = c.slice(i + m[0].length);
        if (HEDGE.test(after)) return;
        if (i > 0 && c.charAt(i - 1) === m[0].charAt(1) && c.charAt(i - 2) !== "不") return;          /* 要不要、想不想、會不會 */
        if (thirdPerson(c, i)) return;
        var s = i + m[0].length, e = s;
        while (e < c.length && e - s < 6 && c.charAt(e) !== "我") e++;
        scopes.push({ at:i, s:s, e:e, cue:m[0], strong:/不需要|不要|不想|不太想|不怎麼想|不願|不肯|才不|絕不|決不|不可能|不能|沒辦法|沒法|無法|誰要|don|do not|won|will not|never|not going/.test(m[0]) });
      });
      each(BARE_NEG, c, function(m){
        var i = m.index;
        if (i > 0 && c.charAt(i - 1) === c.charAt(i + 1)) return;          /* 跟不跟、買不買 */
        if (thirdPerson(c, i)) return;
        scopes.push({ at:i, s:i + 1, e:Math.min(c.length, i + 4), cue:"不", strong:false });
      });
    }
    function scopeOf(pos){ for (var k = 0; k < scopes.length; k++) if (pos >= scopes[k].s && pos < scopes[k].e) return scopes[k]; return null; }
    /* 拒絕詞本身已經涵蓋的字（「懶得理他」裡的「理他」）不再另算 */
    var taken = sig.filter(function(x){ return x.pos >= base; }).map(function(x){ return [x.pos - base, x.pos - base + x.cue.length]; });
    function inTaken(i){ for (var k = 0; k < taken.length; k++) if (i >= taken[k][0] && i < taken[k][1]) return true; return false; }
    function engage(m){
      if (inTaken(m.index)) return;
      /* 「跟他說抱歉」「跟你道別」的「跟」是「對」的意思，不是同行 */
      if (rhetAt >= 0 && rhetAt < m.index) return;   /* 反問句裡的「跟、帶」不算答應 */
      if (m[0] === "跟" && /^(?:你|他|她|牠|對方|他們|她們|大家)?(?:說|講|道|揮|點|搖|聊|打招呼|解釋|告別|抱歉)/.test(c.slice(m.index + 1))) return;
      var sc = scopeOf(m.index);
      if (sc) add("decline", m.index, sc.cue + m[0]); else if (!isQ) add("accept", m.index, m[0]);
    }
    function soft(m){
      if (inTaken(m.index)) return;
      var sc = scopeOf(m.index);
      if (sc) add("decline", m.index, sc.cue + m[0]);
    }
    each(ACCEPT, c, engage);
    each(ENGAGE, c, engage);
    each(ENGAGE_SOFT, c, soft);
    /* 「我不要」「我才不」這種沒有受詞的強否定，本身就是拒絕 */
    scopes.forEach(function(sc){
      if (!sc.strong) return;
      var rest = c.slice(sc.s).replace(/[啦了喔哦咧耶吧呀啊嘛的\s]/g, "");
      if (!rest) add("decline", sc.at, sc.cue);
    });
  }
  function judgeText(text){
    var t = norm(text), sig = [];
    var re = /[，,。.!！?？;；、\n~～…]|但是|不過|可是|然後|只是|反正/g, last = 0, m;
    function flush(end, term){
      var c = t.slice(last, end);
      /* 「好嗎」「好不好」只是語氣，不是在發問：「leave me alone 好嗎」仍然是要對方走開 */
      var tagQ = /(?:好嗎|好不好|行嗎|行不行|可以嗎|ok\??)\s*$/.test(c.trim()) && c.trim().replace(/(?:好嗎|好不好|行嗎|行不行|可以嗎|ok\??)\s*$/, "").trim().length >= 2;
      if (tagQ) c = c.replace(/(?:好嗎|好不好|行嗎|行不行|可以嗎|ok\??)\s*$/, "");
      var isQ = !tagQ && (/[?？]/.test(term || "") || /(?:嗎|呢|麼)$/.test(c));
      if (/^(?:不|不行|不要|不用|不必|不了|免了|no|nope)$/.test(c.trim())) sig.push({ kind:"decline", pos:last, cue:c.trim() });
      else if (c) clauseSignals(c, isQ, last, sig);
    }
    while ((m = re.exec(t)) !== null){ flush(m.index, m[0]); last = m.index + m[0].length; }
    flush(t.length, "");
    sig.sort(function(a, b){ return a.pos - b.pos; });
    var hostile = sig.filter(function(x){ return x.kind === "hostile"; });
    var mock = sig.filter(function(x){ return x.kind === "mock"; });
    var stance = "neutral", cues = [];
    if (hostile.length){ stance = "hostile"; cues = hostile; }
    else if (mock.length){ stance = "mock"; cues = mock; }
    else {
      var lastAccept = -1;
      sig.forEach(function(x, i){ if (x.kind === "accept") lastAccept = i; });
      var tail = sig.slice(lastAccept + 1).filter(function(x){ return x.kind === "decline" || x.kind === "dismiss"; });
      if (tail.length){
        stance = tail.some(function(x){ return x.kind === "dismiss"; }) ? "dismiss" : "decline";
        cues = tail;
      } else if (lastAccept >= 0){ stance = "accept"; cues = [sig[lastAccept]]; }
    }
    return { stance:stance, cues:cues.map(function(x){ return x.cue; }).slice(0, 4) };
  }
  function judge(text, parse){
    var r = judgeText(text), src = "rule";
    var l = parse && parse.llm && parse.llm.stance;
    if (l && SEV[l] != null && SEV[l] > SEV[r.stance]){ r = { stance:l, cues:r.cues }; src = "teller"; }
    else if (l === "accept" && r.stance === "neutral"){ r = { stance:"accept", cues:r.cues }; src = "teller"; }
    var ids = ((parse && parse.intents) || []).map(function(x){ return x.id; });
    if (parse && parse.intent) ids.push(parse.intent);
    if ((ids.indexOf("attack") >= 0 || ids.indexOf("threaten") >= 0) && SEV[r.stance] < SEV.hostile){
      r = { stance:"hostile", cues:r.cues.concat(["（動手或威脅）"]) }; src = src === "teller" ? "teller" : "rule";
    }
    return { stance:r.stance, cues:r.cues, src:src };
  }
  return {
    SEV:SEV, judge:judge, judgeText:judgeText,
    sev:function(s){ return SEV[s] || 0; },
    cold:function(s){ return (SEV[s] || 0) >= 2; },        /* 不理、嘲諷、敵意 */
    negative:function(s){ return (SEV[s] || 0) >= 1; }     /* 含客氣的拒絕 */
  };
})();


/* 路線/結算管線具名插槽：順序鍵＝MANIFEST 位置，越大越外。
 * settlement=53、spec=51、guard=48 最外；story stage 以較低
 * 順序鍵註冊進同一管線，執行順序與舊鏈一致。 */
var VerdictPipeline = {
  routeBridge:null /* 39 story/bridge：毀手記/說笑/信任路線 (sk,intentId,text,parse)=>結果或 null */
};
var ResolvePipeline = {
  resolveUnderstandGuardian:null /* 40 story/understand：守護者路徑 cfg 改寫 (cfg)=>cfg */
};
var Verdict = (function(){
  /* 這一幕的哪個選項會帶出後續（同行、入夥、上繳），以及它要求的態度：warm＝不能是拒絕或冷淡 */
  var BOUND = { chain_gang:{ 0:[{ fx:"gang", need:"warm" }], 1:[{ fx:"tribute", need:"any" }] } };
  Object.keys(typeof COMP_EVENT !== "undefined" ? COMP_EVENT : {}).forEach(function(id){ BOUND[id] = { 0:[{ fx:"join", need:"warm" }], 1:[{ fx:"join", need:"warm" }] }; });
  var DECLINE_LABEL = /婉拒|拒絕|謝絕|回絕|算了|各走各|趕走|就走|道別|告別|不跟|不用|離開|放手|讓.{0,4}走/;
  var SOFT_LABEL = /請|陪|唱|送|帶|問/;
  function commits(sk, i){
    var o = sk && sk.options && sk.options[i]; if (!o) return false;
    var s = o.s || {};
    return !!((BOUND[sk.id] && BOUND[sk.id][i]) || (s.bond || 0) > 0 || (s.att || 0) > 0 || s.item);
  }
  function declineIndex(sk, stance){
    var opts = (sk && sk.options) || [];
    for (var i = 0; i < opts.length; i++){
      var t = opts[i].t || "";
      if (!DECLINE_LABEL.test(t) || (BOUND[sk.id] && BOUND[sk.id][i])) continue;
      if (SOFT_LABEL.test(t)) continue;   /* 只說了拒絕，不會變成「請對方唱一段」；要那個選項得自己說出來 */
      return i;
    }
    return null;
  }
  function explicitRoute(sk, text){
    var routes = TEXT_ROUTES[sk.id] || [];
    for (var i = 0; i < routes.length; i++){
      var re = new RegExp(routes[i][0].source, "g"), m;
      while ((m = re.exec(text || "")) !== null){
        if (!IntentParser._negated(text || "", m.index)) return routes[i][1];
        if (m.index === re.lastIndex) re.lastIndex++;
      }
    }
    return null;
  }
  function offerScene(sk, ev){
    if (!sk || !sk.options) return false;
    var k = kindOf(sk.id);
    if (k === "fight") return false;
    if (k === "ally" || k === "act" || (ev && ev.npcId) || BOUND[sk.id]) return true;
    for (var i = 0; i < sk.options.length; i++) if (commits(sk, i)) return true;
    return false;
  }
  /* 對象是人、成群的人、動物，還是寫著字的東西：決定「沒有接下」時怎麼說（和角色圖用同一套身分） */
  function whoOf(sk, ev){
    if (ev && ev.npcId && NPCS[ev.npcId]) return { name:NPCS[ev.npcId].name, person:true };
    var al = sk.actorLabel || "";
    if (/ · /.test(al)) return { name:al.split(" · ")[0], person:true };
    var n = al || sk.name, idt = "";
    if (kindOf(sk.id) === "act") return { name:n, person:false, written:true };   /* 主線的手記、界碑：是東西，不是人 */
    try { if (typeof ActorArt !== "undefined") idt = ActorArt.identityOf(sk.id, n) || ""; } catch (e){}
    return { name:(/^(lone|person|vendor|group|comp:|npc:)/.test(idt) ? personRef(n) : n), person:/^(lone|person|vendor|group|comp:|npc:)/.test(idt),
             creature:idt === "beast" || idt === "animal",
             written:kindOf(sk.id) === "act" || /手記|信|界碑|紙|書|碑|字|告示|地圖|名單/.test(n) };
  }
  function disengageText(sk, ev, stance){
    var w = whoOf(sk, ev), n = w.name;
    if (w.person) return {
        decline:"你搖搖頭，客氣地回絕了" + n + "。" + n + "沒有勉強，這件事就到這裡。",
        dismiss:"你沒有理會" + n + "，從旁邊走了過去。" + n + "看著你的背影，沒再開口。",
        mock:"你的語氣帶著刺。" + n + "聽出來了，臉色一沉，沒再提剛才的事。",
        hostile:"你的話很衝。" + n + "退了一步，眼神冷下來，沒再提剛才的事。"
      }[stance];
    if (w.written) return {
        decline:"你把" + n + "擱在一旁，沒有照上面說的做。這件事先放著。",
        dismiss:"你沒有多看" + n + "一眼，繼續往前走。",
        mock:"你嗤笑一聲，把" + n + "丟在一邊。",
        hostile:"你把" + n + "丟在一邊，沒有照上面說的做。"
      }[stance];
    if (w.creature) return {
        decline:"你沒有靠近" + n + "，繞開牠繼續往前走。",
        dismiss:"你沒有多看" + n + "一眼，繼續往前走。",
        mock:"你朝" + n + "嗤笑一聲，沒跟牠糾纏。",
        hostile:"你朝" + n + "吼了一聲，退開幾步，沒跟牠糾纏。"
      }[stance];
    return {
        decline:"你看了" + n + "一眼，決定不去管它，繼續往前走。",
        dismiss:"你沒有多看" + n + "一眼，繼續往前走。",
        mock:"你嗤笑一聲，沒有理會" + n + "。",
        hostile:"你沒好氣地撇下" + n + "，掉頭就走。"
      }[stance];
  }
  /* 嘲諷、敵意卻落在「道別」那個選項時：保留這個選項（不入隊、不開支線），但溫和的道別句與好感不成立 */
  function coldFarewell(sk, ev, st, res){
    if (!res || res.optionIdx == null || (st !== "mock" && st !== "hostile")) return res;
    if (!offerScene(sk, ev) || declineIndex(sk, st) !== res.optionIdx) return res;
    var t = disengageText(sk, ev, st), out = {};
    Object.keys(res).forEach(function(k){ out[k] = res[k]; });
    ["sEff","fEff"].forEach(function(k){
      var e = {}; Object.keys(res[k] || {}).forEach(function(x){ e[x] = res[k][x]; });
      delete e.bond; delete e.item; e.text = t; if (ev && ev.npcId) e.att = -1; out[k] = e;
    });
    out.verdictRoute = "cold-farewell-" + st;
    return out;
  }
  function disengage(sk, ev, stance){
    var n = whoOf(sk, ev).name, s = disengageText(sk, ev, stance);
    var eff = { text:s || ("你沒有接下這件事，" + n + "就留在身後。") };
    if ((stance === "mock" || stance === "hostile") && ev && ev.npcId) eff.att = -1;
    return { attr:null, dc:0, sEff:eff, fEff:eff, label:sk.name + " · 沒有接下", optionIdx:null, verdictRoute:"disengage-" + stance };
  }
  function fromOption(sk, i, why){
    var o = sk.options[i];
    return { attr:o.attr, dc:eventDc(o), sEff:o.s, fEff:o.f, label:o.t, optionIdx:i, verdictRoute:why };
  }
  function needsConsent(sk, i){ return !!(BOUND[sk.id] && (BOUND[sk.id][i] || []).some(function(b){ return b.need === "warm"; })); }
  /* 依態度決定這一幕走哪個結果。
     會帶出後續的選項（讓人同行、收人入夥）必須有明確的根據才走：玩家按了那個選項、說出那條路的關鍵字，
     或態度判成「答應」。只是意圖對到（例如「交談」預設對到「聊旅途」）不算，沒聽懂的說法一律不成立同行。 */
  /* 公開管線（唯一定義）：SettlementStages 路由守衛（分類後果）
     → SpecStages 明確拒絕清 unknown → GuardStages 安全交談/
     沒說清 → routeCore。story 毀手記/信任 hook 整合時插入
     GuardStages 與 routeCore 之間。 */
  function route(sk, intentId, text, parse){
    if (typeof SettlementStages !== "undefined" && SettlementStages){
      var s = SettlementStages.routePre(sk, intentId, text);
      if (s) return s;
    }
    if (typeof SpecStages !== "undefined" && SpecStages) parse = SpecStages.routePre(parse);
    if (typeof GuardStages !== "undefined" && GuardStages){
      var g = GuardStages.routePre(sk, intentId, text, parse);
      if (g) return g;
    }
    if (VerdictPipeline.routeBridge){
      var b = VerdictPipeline.routeBridge(sk, intentId, text, parse);
      if (b) return b;
    }
    return routeCore(sk, intentId, text, parse);
  }
  function routeCore(sk, intentId, text, parse){
    var base = intentId ? outcomeForIntent(sk, intentId, text) : null;
    var st = (parse && parse.stance) || "neutral";
    if (!sk || !sk.options) return base;
    if (st === "neutral" && base && base.optionIdx != null && needsConsent(sk, base.optionIdx) && explicitRoute(sk, text) !== base.optionIdx){
      var nc = customOutcome(sk, intentId || "think"); nc.label = sk.name + " · 自由行動"; nc.optionIdx = null; nc.verdictRoute = "no-consent";
      return nc;
    }
    /* 答應同行卻對到「道別」之類的選項時，改走會成立同行的那個選項（挑最不需要擲骰的一個） */
    if (st === "accept" && BOUND[sk.id] && !(base && base.optionIdx != null && needsConsent(sk, base.optionIdx))){
      var er = explicitRoute(sk, text);
      if (er == null || needsConsent(sk, er)){
        var ji = null, jd = 99;
        sk.options.forEach(function(o, i){ if (needsConsent(sk, i)){ var d = o.attr ? eventDc(o) : 0; if (d < jd){ jd = d; ji = i; } } });
        if (ji != null) return fromOption(sk, er != null ? er : ji, "stance-accept-option");
      }
    }
    if (!Stance.negative(st)) return base;
    var ev = S.current;
    if (st === "hostile" && (intentId === "attack" || intentId === "threaten")){
      if (base && base.optionIdx != null && commits(sk, base.optionIdx) && !(BOUND[sk.id] && (BOUND[sk.id][base.optionIdx] || []).some(function(b){ return b.need === "any"; }))){
        var c = customOutcome(sk, intentId); c.label = sk.name + " · 自由行動"; c.verdictRoute = "hostile-no-commit"; return c;
      }
      return coldFarewell(sk, ev, st, base);
    }
    if (!offerScene(sk, ev)) return base;
    var bi = base ? base.optionIdx : null;
    if (bi != null && !commits(sk, bi) && explicitRoute(sk, text) === bi) return base;  /* 「不想同行，但請你唱一段」 */
    var di = declineIndex(sk, st);
    if (di != null) return coldFarewell(sk, ev, st, bi === di ? base : fromOption(sk, di, "stance-decline-option"));
    return disengage(sk, ev, st);
  }
  function labelIndex(sk, label){
    if (!sk || !sk.options) return null;
    for (var i = 0; i < sk.options.length; i++) if (sk.options[i].t === label) return i;
    return null;
  }
  function build(cfg){
    var sk = cfg.skelId ? ((S.current && S.current.skel && S.current.skel.id === cfg.skelId) ? S.current.skel : skelById(cfg.skelId)) : null;
    var opt = cfg.optionIdx != null ? cfg.optionIdx : labelIndex(sk, cfg.label);
    var st = cfg.stance, cues = cfg.stanceCues || [], src = cfg.stanceSrc || "rule";
    if (!st){
      if (cfg.input){ var j = Stance.judge(cfg.input, cfg.parse); st = j.stance; cues = j.cues; src = j.src; }
      else st = "choice";
    }
    if (/^disengage/.test(cfg.verdictRoute || "")) cfg.extraIntents = [];   /* 沒有接下這件事，就不再補「順手想做」的其他動作 */
    return { intent:cfg.intent || null, option:opt == null ? null : opt, stance:st, cues:cues, src:src,
             route:cfg.verdictRoute || null, dropped:[] };
  }
  /* 一致性檢查：冷淡、嘲諷、敵意時，拉近關係的效果不套用 */
  function gate(eff, cfg){
    var v = cfg && cfg.verdict; if (!v || !Stance.cold(v.stance)) return;
    if ((eff.bond || 0) > 0){ v.dropped.push("羈絆 +" + eff.bond); delete eff.bond; }
    if ((eff.att || 0) > 0){ v.dropped.push("好感 +" + eff.att); delete eff.att; }
    if (eff.item){ v.dropped.push("回禮「" + eff.item + "」"); delete eff.item; }
  }
  function cold(cfg){ return !!(cfg && cfg.verdict && Stance.cold(cfg.verdict.stance)); }
  function optionOf(sk, e){
    if (e && e.verdict) return e.verdict.option == null ? null : e.verdict.option;
    var li = optionIndexOf(sk, e); /* 舊存檔的紀錄沒有判定結果，照舊方式找 */
    return li == null ? null : li;
  }
  /* 這次結算帶出的後續，只從判定結果（選項＋態度）推出來 */
  function boundEffects(sk, e){
    if (!sk || !BOUND[sk.id]) return [];
    var i = optionOf(sk, e); if (i == null) return [];
    var st = e && e.verdict ? e.verdict.stance : "choice", out = [];
    (BOUND[sk.id][i] || []).forEach(function(b){
      if (b.need === "warm" && Stance.negative(st)){ if (e.verdict) e.verdict.dropped.push("後續：" + b.fx); return; }
      if (b.need === "any" && (st === "decline" || st === "dismiss")){ if (e.verdict) e.verdict.dropped.push("後續：" + b.fx); return; }
      out.push(b.fx);
    });
    return out;
  }
  function echoBlocked(type, stance){ return Stance.negative(stance) && (type === "promise" || type === "help" || type === "lie"); }
  return { BOUND:BOUND, route:route, routeCore:routeCore, build:build, gate:gate, cold:cold, optionOf:optionOf, boundEffects:boundEffects,
           echoBlocked:echoBlocked, offerScene:offerScene, commits:commits, declineIndex:declineIndex };
})();


/* ---------- 每次結算後：夥伴反應、遭遇戰、連鎖、手記 ---------- */
function optionIndexOf(sk, entry){
  if (!sk || !sk.options) return null;
  for (var i = 0; i < sk.options.length; i++) if (sk.options[i].t === entry.action) return i;
  var text = entry.input || "", routes = TEXT_ROUTES[sk.id] || [];
  for (var k = 0; k < routes.length; k++){
    var m = routes[k][0].exec(text);
    if (m && !IntentParser._negated(text, m.index)) return routes[k][1];
  }
  var map = INTENT_OPTION_MAP[sk.id] || {};
  if (entry.intent && map[entry.intent] != null) return map[entry.intent];
  return null;
}


/* ============================================================
   擴充（二十九）：擲骰只在有風險、結果不確定時。
   自願付出代價（交錢、投降、丟食物、道歉、照對方說的做）直接成立、扣掉代價、不擲骰；
   單純交付、承諾、打聽、道別也不擲骰。錢或補給不夠就直接說明、不花時間。
   ============================================================ */
var YIELD_RE = /(留下|交出|交上|丟下|丟出|丟給|奉上|獻上|付|給|還|賠)[^，。；]{0,6}(錢袋|錢|金幣|財物|買路|船資|食物|乾糧|補給)|投降|認輸|求饒|服軟|認栽|舉手|舉起雙手|放下武器|丟下武器|收起武器|照(他|她|你)們?說的|聽(他|她)們?的|照辦|答應(他的|他們的)?條件|接受條件|道歉|賠罪|賠不是|認錯|破財消災|花錢消災|乖乖交出|交出來|還一部分/;

var YIELD_BLOCK = /(假裝|騙|趁機|趁他|趁她|趁牠|偷襲|交上來|上繳|勒索|要他們|叫他們|逼他|逼她|然後(砍|打|攻擊|刺|偷)|再(砍|打|攻擊|偷))/;

function yieldKind(text, parse){
  text = String(text || "");
  var ids = ((parse && parse.intents) || []).map(function(x){ return x.id; });
  if (parse && parse.intent) ids.push(parse.intent);
  if (ids.indexOf("yield") < 0){
    var m = YIELD_RE.exec(text);
    if (!m || IntentParser._negated(text, m.index)) return null;
  }
  if (YIELD_BLOCK.test(text)) return null;
  if (["attack","threaten","lie","sneak"].some(function(id){ return ids.indexOf(id) >= 0; })) return null;
  if (/(道歉|賠罪|賠不是|認錯)/.test(text) && !/(錢|金幣|賠錢|賠償)/.test(text)) return "apologize";
  if (/(食物|乾糧|補給|肉)/.test(text)) return "food";
  if (/(錢|金幣|財物|買路|船資|銀幣|賠|還)/.test(text)) return "pay";
  return "submit";
}

/* 順從不成立時（例如「假裝交錢、趁機砍他」），改用句子裡的其他做法 */
function yieldFallback(text, parse, forced){
  var ids = ((parse && parse.intents) || []).map(function(x){ return x.id; }).filter(function(id){ return id !== "yield"; });
  var pick = forced || ["attack","threaten","sneak","lie"].filter(function(id){ return ids.indexOf(id) >= 0; })[0] || ids[0] ||
    (/(食物|乾糧|錢|金幣)/.test(text || "") ? "help" : "talk");
  if (parse){ parse.intents = ((parse.intents) || []).filter(function(x){ return x.id !== "yield"; }); parse.intent = pick; }
  return INTENTS.filter(function(x){ return x.id === pick; })[0];
}

var BARGAIN_RE = /(討價|殺價|還價|議價|便宜|折扣|打折|講價)/;

/* 回傳 { s:結果 } 直接成立；{ refuse:台詞 } 做不到、不花時間；{ opt:選項 } 改走該選項；null 照一般流程 */
function yieldOutcome(sk, kind, text){
  var id = sk.id, g = S.gold, p;
  if (id === "bandits"){
    if (kind === "apologize") return null;
    if (g >= 20){ p = Math.max(10, Math.floor(g / 2));
      return { s:{ gold:-p, text:"你把口袋裡的零錢抓出一把遞過去。領頭的清點完塞進外套，朝手下點點頭，三個人讓開了路口。" } }; }
    if (g > 0) return { s:{ gold:-g, text:"你把口袋翻出來，把剩下的零錢全給了他們。領頭的嫌少啐了一口，還是讓開了路。" } };
    if (S.sup > 0) return { s:{ sup:-1, text:"你攤開空口袋給他們看。領頭的皺著眉抽走你一份補給乾糧，揮手讓你過去。" } };
    return { s:{ text:"你攤開空空的雙手。領頭的打量你半天，罵了一聲倒楣，讓出路來。" } };
  }
  if (id === "chain_revenge"){
    if (g > 0){ p = Math.min(10, g);
      return { s:{ gold:-p, bond:1, text:"你把零錢放在路中間退後三步。對方彎腰撿起來數了數，緊繃的臉色這才緩下來：「這次算兩清。」" } }; }
    return { s:{ hp:-5, bond:1, text:"你身上沒錢可還，站著讓對方推了一把。領頭的收回手：「算兩清。」" } };
  }
  if (id === "wolves" || id === "ambush"){
    var foe = id === "wolves" ? "低語魘群" : "{creature}";
    if (kind === "apologize") return null;
    if (kind === "pay") return { refuse:"你把零錢丟出去，" + foe + "根本不理會——它只盯著你的罪惡感。" };
    return null;
  }
  if (id === "revenant"){
    if (kind === "food" || kind === "pay") return { refuse:"那團執念裡只有白霧，不收錢也不收食物。" };
    return { s:{ mind:-5, reaction:"evade", text:"你退後一步繞開它。冰冷的質問聲跟了你半段路才慢慢停下。" } };
  }
  if (id === "chain_faction3")
    return { s:{ text:"你舉起雙手退出亭子。挑撥的人沒敢追出來，兩邊的事就先留在身後。" } };
  if (id === "merchant"){
    if (kind !== "pay" || BARGAIN_RE.test(text || "")) return null;
    if (g < 18) return { refuse:"「不講價是 18 塊，你口袋裡不夠。」林姐把補給收回防水布包，「想便宜點，就跟我好好談談。」", who:"林姐 · 舊物攤攤主" };
    return { s:{ gold:-18, sup:2, text:"你照價付了 18 塊零錢。林姐俐落地收進腰包，把兩份補給推到你面前：「爽快。」" } };
  }
  var OPT = { ferry:0, smith:1, altar:2, hermit:0, comp_thief:2, dicestall:0, qcat6:0, qherb6:0, qletter6:0 };
  var FOOD_OPT = { pilgrims:1, qcat5:2, qherb5:2 };
  if (kind === "food" && FOOD_OPT[id] != null) return { opt:FOOD_OPT[id] };
  if (OPT[id] != null && (kind === "pay" || kind === "submit" || /^q/.test(id))) return { opt:OPT[id] };
  return null;
}

/* 不需要擲骰的選項：交付、承諾、打聽、照價付錢、渡口寫信、夢魘選擇與酒館委託（酒館委託原樣保留） */
var NO_ROLL_OPTS = { ferry:[0], smith:[1], altar:[2], pilgrims:[1], comp_bard:[1,2], comp_hunter:[2], comp_thief:[2],
  chain_grateful:[1,2], chain_gang:[0,2], chain_revenge:[1], courier:[0],
  act1:[0,1,2], act2:[0,2], act3:[1,3],
  qcat1:[0,1], qherb1:[0,1], qslime1:[0,1], qletter1:[0,1], qcat5:[2], qherb5:[2],
  qcat6:[0,2], qherb6:[0,2], qletter5:[0,2], qletter6:[0,1,2] };

/* 「離開」只是離開：不拿獎勵、不擲骰 */
var FLEE_LEAVE = { chain_faction3:1, chain_grateful:1, chain_liar2:1, chain_faction2:1, chain_echo2:1, ferry:1, bridge:1 };

function leaveOutcome(sk){
  var s = sk.id === "bridge"
    ? (S && S.sup > 0 ? { sup:-1, text:"你沒有上斷橋，沿著邊坡找了條遠路，多走了大半段，吃掉一份乾糧。" }
                      : { hp:-5, text:"你沒有上斷橋，沿著邊坡找了條遠路，餓著肚子硬撐完這段路。" })
    : (sk.id === "ferry" ? { text:"你朝江萊和小滿點了點頭，走出雨棚。身後的細雨聲還安靜地響著。" }
                        : { text:"你沒有多停留，轉身走進白霧。這一段路，就讓它留在身後。" });
  return { attr:null, dc:0, sEff:s, fEff:s, label:sk.name + " · 離開" };
}

var SUP_REFUSE = { pilgrims:1, qcat5:1, qherb5:1 };

function cantAfford(sk, opt){
  var s = (opt && opt.s) || {};
  if ((s.gold || 0) < 0 && S.gold < -s.gold)
    return "你摸了摸口袋，還差 " + (-s.gold - S.gold) + (S && S.mode === "tavern" ? " 枚金幣。" : " 塊零錢。") + "先放一放，或換個做法。";
  if ((s.sup || 0) < 0 && S.sup < -s.sup && SUP_REFUSE[sk.id])
    return "你翻遍背包，已經沒有能分出去的補給了。得換個做法。";
  return null;
}

function refuseNoTurn(text, who, input){
  pushStory(who ? "npc" : "n", fillText(text, S.current), who ? { who:who } : undefined);
  S.log.push({ turn:S.turnsUsed, type:"cost-refused", input:input || null, gold:S.gold, sup:S.sup, region:regionNow().id });
  renderAll(); saveGame();
}

/* 事件階段的順從處理；回傳 true 表示已經處理完 */
function handleYield(text, parse){
  var ev = S.current, sk = ev && ev.skel;
  if (!sk || S.phase !== "event") return false;
  var kind = yieldKind(text, parse);
  if (!kind) return false;
  var yo = yieldOutcome(sk, kind, text);
  if (!yo) return false;
  if (yo.refuse){ refuseNoTurn(yo.refuse, yo.who, text); return true; }
  if (yo.opt != null){
    var opt = sk.options[yo.opt]; if (!opt) return false;
    if (opt.attr){ /* 賭局之類本來就看運氣的，照原本判定 */
      return { attr:opt.attr, dc:eventDc(opt), sEff:opt.s, fEff:opt.f, label:opt.t, optionIdx:yo.opt };
    }
    var why = cantAfford(sk, opt);
    if (why){ refuseNoTurn(why, null, text); return true; }
    resolveAction({ attr:null, dc:0, label:opt.t, input:text, parse:parse, intent:"yield", optionIdx:yo.opt,
      sEff:opt.s, fEff:opt.s, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id });
    return true;
  }
  resolveAction({ attr:null, dc:0, label:"自由行動：" + text, input:text, parse:parse, intent:"yield",
    sEff:yo.s, fEff:yo.s, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id });
  return true;
}

/* 卡片與提示：照實標示免判定 */
var YIELD_HINT = {
  bandits:"把部分零錢交出去，可免判定。",
  chain_revenge:"把拿走的零錢還一部分，可免判定。",
  revenant:"退後繞開，可免判定（心神 -5，累積逃避）。",
  merchant:"不講價、照價買（18 塊換 2 份補給）可免判定。",
  ferry:"花三文託小滿寫信可免判定，不會遇見任何魘。"
};
export { rollCheck, Verdict, Stance, buildSchedule };
