/* 介面：舞台背景、立繪、名牌與氣泡。只讀狀態渲染。 */


/* ---------------- 舞台組裝 ---------------- */


/* 公開管線（唯一定義）：actorForStateCore → hook stage
 * （stage/core/bridge/artExtra 立繪對照，依順序鍵）→
 * SettlementStages 立繪缺漏 fallback（原最外層 post）。 */
function actorForState(){
  var a = HookPipeline.around("actorForState", actorForStateCore, this, arguments);
  if (typeof SettlementStages !== "undefined" && SettlementStages)
    a = SettlementStages.actorForStatePost(a);
  return a;
}
function actorForStateCore(){
  var R = regionNow();
  if (S._stageMode === "campfire")
    return { html:propArt("campfire", R.id), label:"避風歇腳處", cls:"foe", kind:"campfire", key:"rest-campfire" };
  if (S.phase === "gate") return { html:propArt("door", R.id), label:"霧的盡頭", cls:"foe big", kind:"door", key:"gate" };
  if (S.phase === "guardian") return { html:guardianArt(R.id), label:R.guardian + " · 地區之魘", cls:"foe big", kind:"guardian", key:"guardian-" + R.id };
  if (S.phase === "event" && S.current){
    var sk = S.current.skel;
    var kind = EVENT_ACTOR[sk.id] || "monster";
    if (sk.quest){
      if (kind === "monster")
        return { html:monsterArt(R.id), label:sk.actorLabel || sk.name, cls:"foe", kind:"monster", hostile:true, key:"quest-monster-" + sk.id + "-" + S.turnsUsed };
      return { html:propArt(kind, R.id), label:sk.actorLabel || sk.name, cls:"foe", kind:kind, key:"quest-prop-" + sk.id + "-" + S.turnsUsed };
    }
    if (S.current.npcId && (kind === "npc" || sk.id === "merchant" || sk.id === "faction" || sk.id === "ferry")){
      var n = NPCS[S.current.npcId];
      if (n) return { html:npcArt(S.current.npcId), label:n.name + " · " + n.title, cls:"foe talking", kind:"npc",
               key:"npc-" + S.current.npcId + "-" + sk.id, npcId:S.current.npcId };
    }
    if (kind === "monster"){
      if (R.id === "ruins") return { html:propArt("trap", R.id), label:R.creature, cls:"foe", kind:"monster", hostile:true, key:"monster-" + R.id + "-" + S.turnsUsed };
      return { html:monsterArt(R.id), label:R.creature, cls:"foe", kind:"monster", hostile:true, key:"monster-" + R.id + "-" + S.turnsUsed };
    }
    var labels = { trap:"異常路障", stall:"林姐的舊物攤", traveler:"迷途的旅人", runes:"貼滿紙條的牆", disaster:"記憶坍塌亂流", campfire:"避風歇腳處", rift:"記憶縫隙", altar:"靜謐的角落", crossroad:"鬼打牆岔路", lostpack:"遺失的帆布包" };
    return { html:propArt(kind, R.id), label:sk.actorLabel || labels[kind] || sk.name, cls:"foe", kind:kind, key:"prop-" + kind + "-" + S.turnsUsed + "-" + sk.id };
  }
  return { html:guardianArt(R.id), label:R.guardian + " · 地區之魘", cls:"foe goal", kind:"guardian-goal", key:"goal-" + R.id };
}

var lastStageKey = "";
var lastStageBaseKey = "";

function stageOutcomeClasses(foe, outcome){
  var player = "", foeCls = "";
  if (outcome === "fail" || outcome === "fumble") player = " hurt";
  if (outcome === "crit" || outcome === "success") player = " happy";
  var ok = outcome === "success" || outcome === "crit";
  if (outcome && foe.kind === "guardian") foeCls = ok ? " yielded" : " offended";
  else if (outcome && foe.kind === "npc") foeCls = ok ? " happy" : " offended";
  else if (outcome && foe.hostile) foeCls = ok ? " defeated" : "";
  else if (outcome && (foe.kind === "campfire" || foe.kind === "altar")) foeCls = ok ? " warm" : " passed";
  else if (outcome && foe.kind !== "guardian-goal" && foe.kind !== "door") foeCls = ok ? " passed" : " offended";
  return { player:player, foe:foeCls };
}

function renderStage(force){
  if (!S) return;
  var R = regionNow();
  var foe = actorForState();
  var outcome = S.awaiting ? (S._lastOutcome || "") : (S._stageOutcome || "");
  var bubbleLine = (foe.npcId && !S.awaiting && !S._bubbleSuppress)
    ? (S._bubbleLine || npcLineFor(foe.npcId)) : "";
  var baseKey = [R.id, S.anomaly, S.identity, foe.key, bubbleLine,
    (S.current && S.current.affix) ? S.current.affix.id : "",
    S.hp <= S.maxHp * 0.3 ? "low" : ""].join("|");
  var oc = stageOutcomeClasses(foe, outcome);
  /* 只換結算狀態時原地切 class，不重建圖片，避免角色牌整組淡入洗白。 */
  if (!force && baseKey === lastStageBaseKey && $("actor-player") && $("actor-foe")){
    $("actor-player").className = "actor player" + (S.hp <= S.maxHp * 0.3 ? " lowhp" : "") + oc.player;
    $("actor-foe").className = "actor " + foe.cls + oc.foe;
    if (typeof renderHotspots === "function") renderHotspots();
    if (typeof renderBattleHud === "function") renderBattleHud();
    return;
  }
  lastStageBaseKey = baseKey;
  lastStageKey = baseKey + "|" + outcome;
  var playerCls = "actor player enter" + (S.hp <= S.maxHp * 0.3 ? " lowhp" : "") + oc.player;
  var foeCls = "actor " + foe.cls + " enter" + oc.foe;
  var bubble = "";
  if (bubbleLine && foe.npcId && NPCS[foe.npcId]){
    var npc = NPCS[foe.npcId];
    bubble = '<div class="bubble"><span class="who">' + esc(npc.name) + " · " + esc(npc.title) + "</span>" + esc(bubbleLine) + "</div>";
  }
  var plate = QuestActions.active(S) ? "◆ " + S.current.skel.name + " · " + QuestActions.clock(S.questRun)
    : S.mode === "tavern" ? "◆ " + questById(S.quest).title + " · 第 " + (S.eventInRegion + 1) + " 幕" + (window.matchMedia && matchMedia("(max-width:640px)").matches ? "" : " · " + tavernClock())
    : "◆ 第 " + (S.regionIdx + 1) + " 區 · " + R.name;
  var affix = (S.phase === "event" && S.current && S.current.affix)
    ? '<div class="affix-chip">' + esc(S.current.affix.name) + " · 難度 " + fmtSigned(S.current.affix.dcMod) + "</div>" : "";
  var dim = (S.phase === "guardian" || S.phase === "gate");
  $("stage-scene").innerHTML =
    sceneImg(R.id, dim) + regionParticles(R.id) + anomalyOverlay(S.anomaly) +
    '<div class="stage-plate">' + esc(plate) + "</div>" + affix + bubble +
    '<div class="' + playerCls + '" id="actor-player"><div class="fig">' + playerArt(S.identity) + '</div><div class="nameplate">' + esc(identityObj().name) + "</div></div>" +
    '<div class="' + foeCls + '" id="actor-foe"><div class="fig">' + foe.html + '</div><div class="nameplate">' + esc(foe.label) + "</div></div>";
  if (S._guardianShake){
    S._guardianShake = false;
    var st = $("stage");
    st.classList.remove("shake"); void st.offsetWidth; st.classList.add("shake");
  }
  if (typeof renderHotspots === "function") renderHotspots();
  if (typeof renderBattleHud === "function") renderBattleHud();
}

function spawnFloaters(deltas, outcome){
  var layer = $("fx-layer");
  if (!layer || !deltas) return;
  deltas.slice(0, 6).forEach(function(d, i){
    var el = document.createElement("div");
    el.className = "floater " + (d.t.indexOf("金幣") === 0 ? "gold" : (d.up ? "up" : "down"));
    el.textContent = d.t;
    el.style.left = (i % 2 ? 48 : 7) + "%";
    el.style.top = Math.min(72, 24 + Math.floor(i / 2) * 15) + "%";
    el.style.animationDelay = (i * 0.16) + "s";
    layer.appendChild(el);
    setTimeout(function(){ el.remove(); }, 2100 + i * 160);
  });
  if (outcome === "crit" || outcome === "success"){
    for (var i = 0; i < 8; i++){
      var b = document.createElement("div");
      b.className = "burst";
      b.style.left = "70%"; b.style.top = "42%";
      b.style.setProperty("--bx", (Math.cos(i * 0.785) * 90) + "px");
      b.style.setProperty("--by", (Math.sin(i * 0.785) * 80) + "px");
      layer.appendChild(b);
      (function(el){ setTimeout(function(){ el.remove(); }, 900); })(b);
    }
  }
}

function shardFly(){
  var layer = $("fx-layer");
  if (!layer) return;
  var el = document.createElement("div");
  el.className = "shard-fly";
  el.textContent = "◆";
  layer.appendChild(el);
  setTimeout(function(){ el.remove(); }, 1300);
}


/* ============================================================
   舞台人像：圖依角色本身的身分來挑。
   人像圖（落難旅人、魔物、同伴、NPC）只在身分對得上時才用；
   對不上時改用那個角色自己的人像，沒有就用中性的場景圖（所在區域），不放錯的人。
   身分先查事件表，表裡沒有的（之後新增或由模型寫出的事件）依名牌文字推斷，推不出來一律當作場景。
   ============================================================ */
var ActorArt = (function(){
  var COMP_ART = { bard:"bard", hunter:"hunter", thief:"rogue", mason:"smith" };
  /* 事件 → 身分。lone＝路邊落單的旅人（旅人圖畫的就是這種人）；person＝其他單一人物；group＝一群人；
     beast＝四足的野獸；animal＝不具敵意的小動物；comp:X＝同伴；npc:X＝固定登場人物；thing＝東西、異物 */
  var ID = {
    traveler:"lone", courier:"lone", qherb5:"lone", chain_grateful:"lone", chain_amends:"lone",
    ferry:"npc:xiaoman", qslime1:"person", qletter1:"person", qletter3:"person", qletter6:"person", qcat6:"person",
    chain_faction3:"person", smith:"person", hermit:"person",
    merchant:"npc:lin", dicestall:"vendor", qherb1:"vendor", qherb6:"vendor",
    pilgrims:"group", bandits:"group", chain_revenge:"group", chain_gang:"group", chain_faction2:"group", chain_liar3:"group",
    comp_bard:"comp:bard", comp_hunter:"comp:hunter", comp_thief:"comp:thief", comp_mason:"comp:mason",
    echo:"lone", chain_echo2:"lone", chain_liar2:"npc:current", liar:"npc:current",
    wolves:"beast", qcat5:"animal",
    qcat3:"animal", qcat4:"animal", eyrie:"animal", qherb4:"animal",
    qslime3:"thing", qslime4:"thing", qslime6:"thing", revenant:"thing"
  };
  /* 每張人像圖畫的是哪一種身分；場景圖（陷阱、祭壇、岔路、貨攤、區域風景……）對任何身分都不算放錯 */
  var DEPICTS = { "ev.traveler":"lone", "ev.monster":"beast", "ev.stall":"vendor" };
  function nameIdentity(label){
    var t = String(label || "");
    var found = null;
    Object.keys(COMPANIONS).forEach(function(k){ if (!found && t.indexOf(COMPANIONS[k].name) >= 0) found = "comp:" + k; });
    if (found) return found;
    if (typeof NPCS !== "undefined") Object.keys(NPCS).forEach(function(k){ if (!found && NPCS[k].name && t.indexOf(NPCS[k].name) >= 0) found = "npc:" + k; });
    if (found) return found;
    if (/狼|獸/.test(t)) return "beast";
    if (/貓|狗|犬|鷹|鳥|雛|鹿|兔|羊|馬|魚|蛇|鼠|蜂|蟲|煤球/.test(t)) return "animal";
    if (/們|群|隊|一排|兩邊|幫|眾/.test(t)) return "group";
    if (/落難|旅人|旅者/.test(t)) return "lone";
    if (/人|者|婆|翁|師|夫|匠|差|兵|商|販|客|女|男|孩|騎士|王|使/.test(t)) return "person";
    return "thing";
  }
  function identityOf(id, label){
    if (id === "ambush"){ var R = regionNow(); return nameIdentity(R.creature); }
    return ID[id] || nameIdentity(label);
  }
  var REV = null;
  function artKey(html){
    if (!REV){
      REV = {};
      ["ev", "npc", "char"].forEach(function(g){ Object.keys(ART[g] || {}).forEach(function(k){ REV[ART[g][k]] = g + "." + k; }); });
    }
    var m = /src="([^"]+)"/.exec(html || "");
    return m ? (REV[m[1]] || "scene") : "scene";
  }
  function isFigure(key){ return !!DEPICTS[key] || /^(char|npc)\./.test(key); }
  function neutral(regionId){ return '<span class="fig-none" aria-hidden="true"><svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg"><path d="M50 8c-11 0-19 9-19 21 0 8 4 15 10 18-15 5-27 17-31 34L4 120h92l-6-39c-4-17-16-29-31-34 6-3 10-10 10-18 0-12-8-21-19-21z" fill="#0b130e" stroke="rgba(217,180,92,.35)" stroke-width="1.2"/></svg></span>'; }
  /* 依身分給出應放的圖；回傳 null 表示原本的圖可以留著 */
  function fix(identity, key, regionId, npcId){
    var want = null;
    if (identity.indexOf("comp:") === 0){
      var ck = COMP_ART[identity.slice(5)];
      if (ck && ART.char[ck] && !(S && S.identity === ck)) want = "char." + ck;
      else want = "neutral";
    } else if (identity.indexOf("npc:") === 0){
      var nk = identity.slice(4);
      if (nk === "current") nk = npcId || "";
      want = (nk && ART.npc[nk]) ? "npc." + nk : (isFigure(key) && key.indexOf("npc.") === 0 ? null : "neutral");
      if (want === null) return null;
    } else if (isFigure(key)){
      if (DEPICTS[key] === identity) return null;
      want = (identity === "beast") ? "beast" : "neutral";
    } else return null; /* 場景圖：不會放錯人 */
    if (want === key) return null;
    if (want === "beast") return monsterArt(regionId);
    if (want === "neutral") return neutral(regionId);
    var g = want.split(".");
    return artImg(ART[g[0]][g[1]]);
  }
  return { identityOf:identityOf, nameIdentity:nameIdentity, artKey:artKey, fix:fix, neutral:neutral };
})();

(function(){
  
  registerHookStage("actorForState", "ui/stage:actorForState#1", 20.000, function(next){
    return function(){
    var a = next.apply(this, arguments);
    try {
      if (!(S && S.phase === "event" && S.current && S.current.skel)) return a;
      var sk = S.current.skel, R = regionNow();
      /* 霧狼群、披甲的殘兵這類有自己名字的對手，名牌用自己的名字，不用區域魔物名 */
      if (a.kind === "monster" && sk.id !== "ambush" && sk.actorLabel && !sk.quest) a.label = sk.actorLabel;
      /* 已經放上固定登場人物的人像（例如莉姆的貨攤）時，身分就是那個人 */
      var identity = a.npcId ? "npc:" + a.npcId : ActorArt.identityOf(sk.id, a.label);
      var html = ActorArt.fix(identity, ActorArt.artKey(a.html), R.id, S.current.npcId);
      /* 遺跡區的魔物原本一律換成機關圖；只有遺跡自己的機關傀儡該用它，霧狼、殘兵這類照身分挑 */
      if (!html && a.kind === "monster" && sk.id !== "ambush" && ActorArt.artKey(a.html) === "ev.trap")
        html = identity === "beast" ? monsterArt(R.id) : ActorArt.neutral(R.id);
      if (html){ a.html = html; a.key = (a.key || "") + "-id"; }
      a.identity = identity;
    } catch (e){}
    return a;
  };
  });
  /* 圖鑑同一套規則 */
  try {
    codexFoeList = function(){
      return REGIONS.map(function(r){
        var idt = ActorArt.nameIdentity(r.creature);
        return { id:"cr_" + r.id, name:r.creature, desc:r.name + "的魘",
          art:r.id === "ruins" ? propArt("trap", r.id) : (idt === "beast" ? monsterArt(r.id) : ActorArt.neutral(r.id)) };
      }).concat(CODEX_FOE_SKELS.filter(function(id){ return skelById(id); }).map(function(id){
        var base = propArt(EVENT_ACTOR[id] || "scene"), fixed = ActorArt.fix(ActorArt.identityOf(id, CODEX_FOE_NAME[id]), ActorArt.artKey(base), skelById(id).region, null);
        return { id:id, name:CODEX_FOE_NAME[id] || skelById(id).name, desc:skelById(id).name, art:fixed || base };
      }));
    };
    
    registerHookStage("codexSideList", "ui/stage:codexSideList#2", 20.001, function(next){
      return function(){
      return next.apply(this, arguments).map(function(it){
        var sk = skelById(it.id); if (!sk) return it;
        var fixed = ActorArt.fix(ActorArt.identityOf(it.id, sk.actorLabel || sk.name), ActorArt.artKey(it.art), sk.region, null);
        if (fixed) it.art = fixed;
        return it;
      });
    };
    });
  } catch (e){}
})();


/* 「走過一半」指的是這一區的路，不是整趟旅程；第 4 幕就說「路程過半」會讓人以為快結束了，把區域名字說出來 */
(function(){
  
  registerHookStage("depthLine", "ui/stage:depthLine#3", 20.002, function(next){
    return function(R, pos){
    var line = next.apply(this, arguments);
    try {
      var nm = (R && R.name) || "這一帶";
      line = line.replace(/^走過一半，/, nm + "已經走過一半，").replace(/^路程過半，/, nm + "的路走了一半，");
    } catch (e){}
    return line;
  };
  });
})();


/* ---------- 成因己：霧中之敵的身分 ---------- */
var Creature = (function(){
  var KIND = { "溺亡騎士":"human", "機關傀儡":"machine", "落石魔像":"stone" };
  var SWAP = {
    human:[["一頭", "一名"], ["的利爪", "的鏽劍"], ["利爪", "鏽劍"], ["一爪", "一劍柄"], ["巢穴", "藏身處"], ["夾著尾巴", "拖著鐵甲"],
           ["哀鳴著", "悶哼著"], ["哀鳴", "悶哼"], ["撲擊", "突刺"], ["撲了上來", "衝了上來"], ["低吼著", "喘著粗氣"], ["低吼", "粗重的喘息"], ["爪子刮過地面", "鐵靴刮過地面"],
           ["叼走乾糧", "收下乾糧"], ["嗅了嗅", "端詳了一陣"], ["打了個噴嚏", "皺起了眉"], ["竄到", "衝到"], ["竄了過去", "追了過去"], ["牠", "他"]],
    machine:[["一頭", "一具"], ["的利爪", "的鐵臂"], ["利爪", "鐵臂"], ["一爪", "一臂"], ["巢穴", "底座"], ["夾著尾巴", "搖搖晃晃地"],
           ["哀鳴著", "嘎吱作響地"], ["哀鳴", "嘎吱作響"], ["撲了上來", "衝了上來"], ["低吼著", "齒輪嘎吱作響"], ["低吼", "齒輪的嘎吱聲"], ["爪子刮過地面", "鐵足刮過地面"],
           ["叼走乾糧", "捲走乾糧"], ["嗅了嗅", "停頓了一下"], ["打了個噴嚏", "卡頓了一下"], ["竄到", "衝到"], ["竄了過去", "追了過去"], ["牠", "它"]],
    stone:[["一頭", "一具"], ["的利爪", "的石拳"], ["利爪", "石拳"], ["一爪", "一拳"], ["巢穴", "石堆"], ["夾著尾巴", "轟隆隆地"],
           ["哀鳴著", "崩落著碎石"], ["哀鳴", "碎石崩落"], ["撲了上來", "壓了上來"], ["低吼著", "石塊摩擦作響"], ["低吼", "石塊摩擦的悶響"], ["爪子刮過地面", "石足刮過地面"],
           ["叼走乾糧", "壓碎乾糧"], ["嗅了嗅", "停頓了一下"], ["打了個噴嚏", "震落一片碎石"], ["竄到", "滾到"], ["竄了過去", "滾了過去"], ["牠", "它"]]
  };
  function fix(out, tpl, ev){
    var R = (ev && ev.region) || (S && S.current && S.current.region);
    if (!R || !KIND[R.creature]) return out;
    var about = /\{creature\}/.test(String(tpl || "")) ||
      (S && S.current && S.current.skel && /\{creature\}/.test(S.current.skel.desc || "") && String(out).indexOf(R.creature) >= 0) ||
      (S && S.current && S.current.skel && S.current.skel.id === "ambush");
    if (!about) return out;
    var s = String(out);
    SWAP[KIND[R.creature]].forEach(function(p){ s = s.split(p[0]).join(p[1]); });
    return s;
  }
  return { fix:fix };
})();


/* 這一幕的對象是哪一類：人、野獸、機關石像、地方或東西 */
function sceneTargetKind(cfg){
  try {
    if (cfg && cfg.special === "guardian") return "guardian";
    if (!S || !S.current || !S.current.skel) return "place";
    var sk = S.current.skel, a = EVENT_ACTOR[sk.id] || "monster";
    if (S.current.npcId || a === "npc" || a === "stall" || a === "traveler" || (typeof HUMAN_FOE !== "undefined" && HUMAN_FOE[sk.id])) return "person";
    if (a === "monster"){
      var id = typeof ActorArt === "object" ? ActorArt.identityOf(sk.id, sk.actorLabel || "") : "beast";
      var R = regionNow();
      if (/^(person|lone|group|vendor|npc:|comp:)/.test(id)) return "person";
      if (sk.id === "ambush" && /傀儡|魔像|機關|石像/.test(R.creature || "")) return "machine";
      return "beast";
    }
    if (a === "trap" || a === "runes" || a === "altar") return "machine";
    return "place";
  } catch (e){ return "place"; }
}
