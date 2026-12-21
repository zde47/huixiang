/* 介面：事件／守護者／歸還之門呈現與自由輸入入口。 */



function presentInterlude(first){
  var R = regionNow();
  S.phase = "interlude";
  S.awaiting = false;
  S.guardianIntro = false;
  S.guardianFails = 0;
  S._bubbleLine = null;
  S._bubbleSuppress = false;
  S._stageMode = null;
  S._stageOutcome = null;
  S.useMemoryAdvantage = false;
  /* 段與段之間的分岔：讓旅人在兩座還沒去過的地區之間二選一 */
  if (!first && S.mode !== "tavern" && S.regionIdx > 0 && S._regionPickedFor !== S.regionIdx){
    var visited = S.regions.slice(0, S.regionIdx);
    var unvisited = REGIONS.filter(function(r){ return visited.indexOf(r.id) < 0; });
    var cur = unvisited.filter(function(r){ return r.id === S.regions[S.regionIdx]; })[0] || unvisited[0];
    var alt = unvisited.filter(function(r){ return cur && r.id !== cur.id; })[0];
    var pair = [cur, alt].filter(Boolean);
    if (pair.length >= 2){
      S._branchPair = pair.map(function(r){ return r.id; });
      pushStory("h", "第 " + (S.regionIdx + 1) + " 段分岔 · 霧中岔路");
      pushStory("n", "白霧在前方分成兩條通道，各自連向一段別人沉下來的記憶。你要往哪一座地區走？" +
        (S.regionIdx === 1 ? "如果累了，這裡也隱約有可以安頓下來的屋簷。" : ""));
      renderAll();
      presentInterludeChoicesOnly();
      saveGame();
      return;
    }
  }
  S._branchPair = null;
  S._regionPickedFor = S.regionIdx;
  pushStory("h", "第 " + (S.regionIdx + 1) + " 段 · " + R.name);
  var parts = [];
  var from = S._travelFrom;
  if (first || !from){
    parts.push("白霧在腳邊退開一條通道，你站在" + R.name + "的邊緣。");
  } else if (from.kind === "retreat"){
    parts.push("你繞開" + from.guardian + "退進白霧深處。霧散開時，前方已經換成了" + R.name + "——" + R.sense + "。");
  } else {
    parts.push("你穿過" + regionName(from.regionId) + "的執念出口，霧在前方重新拼湊出" + R.name + "——" + R.sense + "。");
  }
  S._travelFrom = null;
  parts.push(R.mood);
  if (!first && S.regionIdx === 1 && S.identitySkill)
    parts.push("你確認了一下隨身物件——〈" + S.identitySkill.name + "〉的習慣與手感還在。");
  if (!first && S.regionIdx === 2 && S.weakness)
    parts.push("白霧越來越冷。" + S.weakness.desc + "你深吸一口氣，繼續往前。");
  if (S.regionClues.indexOf(R.id) < 0){
    if (S.mode === "tavern"){
      S.regionClues.push(R.id);
      parts.push("走沒幾步，你注意到一段線索——" + REGION_CLUES[R.id]);
      S.log.push({ turn:S.turnsUsed, type:"region-clue", region:R.id, regionName:R.name, clue:REGION_CLUES[R.id] });
    } else {
      parts.push("四周的霧光與角落裡似乎藏著某件與這座地區有關的物件。你可以點下方「🔍 尋找線索」放大細看現場畫面（不消耗行動），或先往前走再找機會調查。");
    }
  }
  parts.push(R.name + "深處盤踞著這座地區的魘——" + R.guardian + "。");
  pushStory("n", parts.join(""));
  codexUnlock("regions", R.id);
  renderAll();
  presentInterludeChoicesOnly();
  saveGame();
}

function chooseBranchRegion(regionId){
  if (!S || S.busy) return;
  var idx = S.regionIdx;
  if (S.regions[idx] !== regionId){
    var swapAt = S.regions.indexOf(regionId);
    if (swapAt > idx){
      var tmp = S.regions[idx]; S.regions[idx] = regionId; S.regions[swapAt] = tmp;
    } else {
      S.regions[idx] = regionId;
    }
    if (typeof adaptScheduleForRegion === "function") adaptScheduleForRegion(idx, regionId);
  }
  S._regionPickedFor = idx;
  S._branchPair = null;
  S.log.push({ turn:S.turnsUsed, type:"region-branch", segment:idx + 1, region:regionId });
  presentInterlude(false);
}

/* 記憶殘響補追機制：保留舊相容並更新文案 */
function finishClueRetry(p){
  S._pendingClueRetry = null;
  S.busy = false;
  var ok = p.ok;
  if (ok){
    S.clues.echo = true; S.echoFailed = false;
    pushStory("res", "白霧裡的低語終於拼成清楚的一句——你聽懂了那道屬於自己的記憶迴音。",
      { deltas:[{ t:"取得記憶迴音線索", up:true }] });
  } else {
    S.clueRetryFails = (S.clueRetryFails || 0) + 1;
    pushStory("res", "聲音在霧裡散開，只剩半個模糊的尾音。但你記住了它的方向——下一次會更清楚。",
      { deltas:[{ t:"線索未取得 · 下次更容易（已追尋 " + S.clueRetryFails + " 次）", up:false }] });
  }
  S.log.push({ turn:S.turnsUsed, type:"clue-retry", ok:ok, dc:p.dc, d20:p.d20, region:regionNow().id });
  S._stageOutcome = ok ? "success" : "fail";
  renderAll();
  if (p.mode === "gate" || p.mode === true) renderChoices(gateChoices());
  else if (p.mode === "guardian") renderGuardianChoices();
  else presentInterludeChoicesOnly();
  saveGame(); scrollDialogue();
}

function attemptClueRetry(mode){
  if (S.busy || S.clues.echo) return;
  S.busy = true;
  var dc = Math.max(8, 12 - (S.clueRetryFails || 0) * 2);
  var roll = rollCheck("感", dc, { ctx:{ intent:"search", skelId:"echo", text:"追尋霧裡的殘響" } });
  /* 追尋三次仍未拼齊，第四次殘響必然完整——線索不永久錯過 */
  var ok = (S.clueRetryFails || 0) >= 3 || roll.outcome === "success" || roll.outcome === "crit";
  var p = { mode:mode, dc:dc, d20:roll.d20, ok:ok };
  S._pendingClueRetry = p;
  saveGame();
  animateRoll(roll.d20, function(){ finishClueRetry(p); }, dc);
}

/* 公開管線（唯一定義）：presentEventCore → SettlementStages
 * 營火同伴回收後處理。story 埋點/回收 hook 整合時插入 Core
 * 與 SettlementStages 之間（原包裝順序：本後處理最外）。 */
function presentEvent(){
  var r = HookPipeline.around("presentEvent", presentEventCore, this, arguments);
  if (typeof SettlementStages !== "undefined" && SettlementStages) r = SettlementStages.presentEventPost(r);
  return r;
}
function presentEventCore(){
if (QuestActions.active(S)) return QuestActions.present();
maybeSwapSupply();
var entry = S.schedule[S.schedIdx++];
var sk = skelById(entry.skel);
var affix = null;
if (entry.affix){ for (var i=0;i<AFFIXES.length;i++) if (AFFIXES[i].id===entry.affix) affix = AFFIXES[i];}
var seenCount = S.log.filter(function(e){ return e.type === "event-start" && e.skel === sk.id; }).length;
var ev = { skel:sk, affix:affix, npcId:entry.npc, region:regionNow(), guardian:false,
  descText: Facts.desc(sk, (seenCount > 0 && EVENT_DESC2[sk.id]) ? EVENT_DESC2[sk.id] : sk.desc) };
S.current = ev; S.phase = "event"; S.awaiting = false;
  S._stageMode = null; S._stageOutcome = null; S._bubbleSuppress = false;
  S.log.push({ turn:S.turnsUsed + 1, type:"event-start", skel:sk.id, event:sk.name,
    region:ev.region.id, regionName:ev.region.name, npcId:ev.npcId,
    affix:affix ? affix.id : null, desc:fillText(ev.descText || sk.desc, ev) });
pushStory("h", (S.mode === "tavern" ? "委託第 " + (S.turnsUsed + 1) + " 幕 · " : "第 " + (S.turnsUsed + 1) + " 幕 · ") + sk.name);
S._bubbleLine = null;
pushStory("n", eventOpening(ev));
if (ev.npcId && NPCS[ev.npcId]){
S.metNpc[ev.npcId] = true;
codexUnlock("npcs", ev.npcId);
var npc = NPCS[ev.npcId];
if (!S._bgRefDone){
S._bgRefDone = true;
S._bubbleLine = bgReferenceLine(npc);
} else {
var ref = echoReference(npc.name);
S._bubbleLine = ref || npcLineFor(ev.npcId);
if (!ref){
  if (!S._npcLineCount) S._npcLineCount = {};
  S._npcLineCount[ev.npcId] = (S._npcLineCount[ev.npcId] || 0) + 1;
}
}
pushStory("npc", S._bubbleLine, { who: npc.name + " · " + npc.title});
}
renderAll();
renderEventChoices();
saveGame();
}

function presentGuardian(){
var R = regionNow();
S.phase = "guardian"; S.awaiting = false;
  S._stageMode = null; S._stageOutcome = null; S._bubbleSuppress = false;
  S.useMemoryAdvantage = false;
S.current = { skel:{ id:"guardian", name:"地區之魘"}, affix:null, npcId:null, region:R, guardian:true};
if (!S.guardianIntro){
S.guardianIntro = true;
S._guardDefendCount = 0;
pushStory("h", "地區之魘 · " + R.guardian);
var cons = prevConsequence(S._lastScene, null, R);
pushStory("n", (cons ? cons : "") + (typeof Bridge === "object" ? Bridge.toGuardian(R) : "") + R.guardianScene + "你可以選擇硬打、用線索看穿它、開口安撫，或轉身逃走。");
pushStory("npc", GUARDIAN_RIDDLE[R.id] || "", { who:R.guardian + " · 執念低語" });
if (!S._bgRefDone){
S._bgRefDone = true;
pushStory("npc", "「" + S.charName + "……」白霧裡的回聲輕輕重複你的名字，「這段記不得結束的記憶，你打算怎麼穿過去？」", { who:R.guardian});
} else {
var ref = echoReference(R.guardian);
if (ref) pushStory("npc", ref, { who:R.guardian});
var usedRefG = pendingItemReference();
if (usedRefG){
S._itemRefIdx = (S._itemRefIdx || 0) + 1;
pushStory("n", itemTraceLine(usedRefG.name) + R.guardian + "周遭的白霧微微晃動了一下。");
}
}
S._guardianShake = true;
} else {
var retryLines = [
  "你退回門檻邊緣重新站穩。" + R.guardian + "仍在原處盤踞，但你已經看懂了一點它的破綻。",
  "第三次面對" + R.guardian + "，白霧壓得胸口發悶。再退讓，這條出口就要合上了。"
];
pushStory("n", retryLines[Math.min(S.guardianFails - 1, 1)] || retryLines[0]);
}
renderAll();
renderGuardianChoices();
saveGame();
}

/* 公開管線（唯一定義）：presentGateCore → SettlementStages */
function presentGate(){
  var r = HookPipeline.around("presentGate", presentGateCore, this, arguments);
  if (typeof SettlementStages !== "undefined" && SettlementStages) r = SettlementStages.presentGatePost(r);
  return r;
}
function presentGateCore(){
  S.phase = "gate"; S.awaiting = false;
  S._stageMode = null; S._stageOutcome = null;
  pushStory("h", "霧的盡頭");
  var gatePre = (S._lastScene && S._lastScene.kind === "skill") ? "剛記下的烙印還在心口發熱，你抬起頭——" : ((S._lastScene && S._lastScene.kind === "levelup") ? "你調整好呼吸，抬起頭——" : "");
  var hasLedger = !!((S.clues && S.clues.ledger) || (S.inventory && S.inventory.indexOf("灰色舊帳本") >= 0));
  var dom = typeof dominantReaction === "function" ? dominantReaction() : "face";
  var domDef = (typeof REACTIONS !== "undefined" && dom) ? REACTIONS[dom] : null;
  pushStory("n", gatePre + "三段沉沒的地區都在身後安靜下來。白霧分開一條極窄的縫隙——縫隙外是你被拉進來的那一秒，燈火與聲音都停在原地；縫隙裡，這一路累積的記憶正等你給出最後的答案。" +
    (domDef ? "你這趟旅程最常做出的反應是〈" + domDef.name + "〉。" : "") +
    (hasLedger ? "口袋裡那本從渡口木箱裡看過的「灰色舊帳本」沉甸甸的——你還記得最後那一行字，也還聽得見遠處渡口的雨聲。" : ""));
  renderAll();
  renderChoices(gateChoices());
  saveGame();
}

function presentLevelUp(){
S.levelUpOpen = true;
if (!S.levelOptions){
var attrs = RNG.shuffle(ATTRS.slice());
var owned = S.traits.map(function(t){ return t.name;});
var traitPool = LEVELUP_TRAITS.filter(function(t){ return owned.indexOf(t.name) < 0;});
var opts = [
{ kind:"屬 性", mark:"◆", name:ATTR_NAME[attrs[0]] + " +1", desc:"你的" + ATTR_NAME[attrs[0]] + "從 " + S.stats[attrs[0]] + " 提升到 " + Math.min(18, S.stats[attrs[0]] + 1) + "（修正 " + fmtSigned(attrMod(S.stats[attrs[0]])) + " → " + fmtSigned(attrMod(Math.min(18, S.stats[attrs[0]] + 1))) + (attrMod(S.stats[attrs[0]]) === attrMod(Math.min(18, S.stats[attrs[0]] + 1)) ? "，修正值不變，但離下一階更近" : "") + "）。", apply:{ type:"attr", attr:attrs[0]}},
{ kind:"屬 性", mark:"◆", name:ATTR_NAME[attrs[1]] + " +1", desc:"你的" + ATTR_NAME[attrs[1]] + "從 " + S.stats[attrs[1]] + " 提升到 " + Math.min(18, S.stats[attrs[1]] + 1) + "（修正 " + fmtSigned(attrMod(S.stats[attrs[1]])) + " → " + fmtSigned(attrMod(Math.min(18, S.stats[attrs[1]] + 1))) + (attrMod(S.stats[attrs[1]]) === attrMod(Math.min(18, S.stats[attrs[1]] + 1)) ? "，修正值不變，但離下一階更近" : "") + "）。", apply:{ type:"attr", attr:attrs[1]}}
];
if (traitPool.length){
var tr = RNG.pick(traitPool);
opts.push({ kind:"新 特 質", mark:"✦", name:tr.name, desc:tr.desc, apply:{ type:"trait", trait:tr}});
} else {
opts.push({ kind:"生 命", mark:"♥", name:"生命上限 +15", desc:"並立即回復 15 HP。", apply:{ type:"hp"}});
}
S.levelOptions = RNG.shuffle(opts);
pushStory("h", "升級 · Lv." + S.level);
pushStory("n", "霧在你腳邊打了個旋，三張命運牌浮起，牌面映著你的臉。選一張——這是你成長的形狀。");
}
renderAll();
var area = $("choices");
area.innerHTML = '<div class="lvl-grid">' + S.levelOptions.map(function(o, i){
return '<button type="button" class="lvl-card" data-lvl="' + i + '"><span class="kind">' + esc(o.kind) +
'</span><span class="mark">' + esc(o.mark) + '</span><span class="name">' + esc(o.name) +
'</span><span class="desc">' + esc(o.desc) + "</span></button>";
}).join("") + "</div>";
Array.prototype.forEach.call(area.querySelectorAll("[data-lvl]"), function(btn){
btn.addEventListener("click", function(){
var o = S.levelOptions[Number(btn.getAttribute("data-lvl"))];
if (o.apply.type === "attr") S.stats[o.apply.attr] = Math.min(18, S.stats[o.apply.attr] + 1);
else if (o.apply.type === "trait") S.traits.push(o.apply.trait);
else if (o.apply.type === "hp"){ S.maxHp += 15; S.hp = clamp(S.hp + 15, 0, S.maxHp);}
S.pendingLevels = Math.max(0, S.pendingLevels - 1);
S.levelOptions = null;
S.levelUpOpen = false;
pushStory("res", "你翻開命運牌——〈" + o.name + "〉。牌面化作細光沉進掌心，身體裡有什麼悄悄變了。",
{ deltas:[{ t:o.name, up:true}]});
S._lastScene = { kind:"levelup", skelId:null, npcId:null, regionId:regionNow().id, outcome:"success", turn:S.turnsUsed };
S.log.push({ turn:S.turnsUsed, type:"levelup", level:S.level, choice:o.name, region:regionNow().id, regionName:regionNow().name });
renderAll();
saveGame();
if (S.pendingLevels > 0) presentLevelUp();
else if (S.pendingSkill > 0) presentSkillLearn();
else showContinue();
});
});
saveGame();
}

/* 自由輸入管線具名插槽：順序鍵＝MANIFEST 位置，越大越外。
 * settlement=53、guard=48 最外；cat=47 插槽預留給整合波次
 * （找貓路由 stage 註冊於此，位於 guard 之內、flow 之外）；
 * flow=44、conditions=38 以較低順序鍵註冊。 */
var HandleFreePipeline = {
  handleConditions:null,      /* 38 story/conditions：停頓/同伴交談/同盟請求 (text,parse,next)=>結果 */
  handleFlowGuardianEmpty:null, /* 44 story/flow：守護者空答案攔截 (text,parse,next)=>結果 */
  handleCatRoute:null         /* 47 quests/catActions 整合點：找貓路由 (text,parse,next)=>結果 */
};
function handleFree(){
  if (QuestActions.active(S)) return QuestActions.feedback("請選擇眼前的行動。");
  var raw = $("free-input").value || "";
  var hadText = !!raw.trim();
  if (S && S._listening){ toast("霧還在聽你上一句話。"); return; }
  if (Teller.shouldAsk(raw)){ Teller.routeFree(raw); return; }
  try { handleFreeInner(); }
  catch (err){ recoverFromError(err); }
  if (hadText) scrollDialogue();
}

/* 公開管線（唯一定義）：SettlementStages 入口守衛（分類結算/
 * 同伴專長/討價/找貓回饋）→ GuardStages 入口守衛（注入/問句/
 * 否定/背包/善意改寫 parseOverride）→ handleFreeInnerCore。
 * story 停頓/同伴交談、守護者空答案、找貓路由 hook 整合時
 * 插入 GuardStages 與 Core 之間（原包裝順序：兩守衛最外）。
 * stage 以具名 continuation 串接，不捕捉覆寫。 */
function handleFreeInner(textOverride, parseOverride){
  if (typeof SettlementStages !== "undefined" && SettlementStages)
    return SettlementStages.handleFreeInner(textOverride, parseOverride, handleFreeInnerGuarded);
  return handleFreeInnerGuarded(textOverride, parseOverride);
}
function handleFreeInnerGuarded(textOverride, parseOverride){
  if (typeof GuardStages !== "undefined" && GuardStages)
    return GuardStages.handleFreeInner(textOverride, parseOverride, handleFreeInnerCat);
  return handleFreeInnerCat(textOverride, parseOverride);
}
function handleFreeInnerCat(textOverride, parseOverride){
  /* 找貓路由 stage（quests/catActions 註冊，順序鍵 47） */
  return HookPipeline.around("handleFreeInner", handleFreeInnerFlow, this, arguments);
}
function handleFreeInnerFlow(textOverride, parseOverride){
  if (HandleFreePipeline.handleFlowGuardianEmpty)
    return HandleFreePipeline.handleFlowGuardianEmpty(textOverride, parseOverride, handleFreeInnerConditions);
  return handleFreeInnerConditions(textOverride, parseOverride);
}
function handleFreeInnerConditions(textOverride, parseOverride){
  if (HandleFreePipeline.handleConditions)
    return HandleFreePipeline.handleConditions(textOverride, parseOverride, handleFreeInnerCore);
  return handleFreeInnerCore(textOverride, parseOverride);
}
function handleFreeInnerCore(textOverride, parseOverride){
  if (QuestActions.active(S)) return QuestActions.feedback("請選擇眼前的行動。");
  var input = $("free-input");
  var text = stripTags(textOverride != null ? textOverride : (input.value || ""));
  if (text.length > 240){ text = text.slice(0, 240); toast("這一句太長了，霧只記得住前 240 字。"); }
  if (!S || S.phase === "ended") return;
  if (S.busy){ toast(S._listening ? "霧還在聽你上一句話。" : "骰子還在滾，等它停下來再行動。"); return; }
  if (!text){ toast("先寫下你想做什麼，再按「行動」。"); input.focus({ preventScroll:true }); return; }
  input.value = "";
  var bagAsk = (parseOverride && parseOverride.inventoryView) || /^(背包|道具欄|物品欄|行囊)$/.test(text);
  if (!bagAsk && !(parseOverride && parseOverride.llm) && text.length <= 14 &&
      (BAG_VIEW_RE.test(text) || /(我的|自己的)?(背包|道具欄|物品欄|行囊)(裡|里)?(有什麼|有甚麼|清單|有什麼東西)/.test(text))){
    var bagRule = IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
    bagAsk = !bagRule.intent || S.awaiting || S.phase === "interlude" || /^(看看|看一下|翻翻|打開)/.test(text);
  }
  if (bagAsk){
    pushStory("me", text);
    var bagCounts = {};
    S.inventory.forEach(function(n){ bagCounts[n] = (bagCounts[n] || 0) + 1; });
    var bagList = Object.keys(bagCounts).map(function(n){ return n + "×" + bagCounts[n]; }).join("、") || "（空的）";
    pushStory("sys", "背包：" + bagList + "。" + equipSummary() + "寫下「使用＋道具名」就能用。");
    renderAll(); saveGame(); return;
  }
  if (equipFromText(text)) return;
  if (S._rerollPending || S.levelUpOpen || S.skillLearnOpen){
    pushStory("me", text);
    pushStory("sys", "眼前的決定還沒落下，霧裡的人都在等你。");
    renderAll(); return;
  }
  if (S.awaiting){
    var awParse = parseOverride || IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
    if (!(awParse.question && !awParse.cheat && S.phase === "event" && S.current && (S.current.npcId || tavernSpeaker()))){
      toast("這一幕已經落幕。先往下走，到了下一幕再說。");
      return;
    }
    parseOverride = awParse;
  }
  pushStory("me", text);
  var parse = parseOverride || IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
  S.log.push({ turn:S.turnsUsed + 1, type:"intent-parse", input:text, parsed:parse, phase:S.phase, teller:!!parse.llm });
  try { Understand.prepare(text, parse); } catch (e42){}
  if (parse.cheat){
    S._cheatCount = (S._cheatCount || 0) + 1;
    pushStory("n", CHEAT_LINES[(S._cheatCount - 1) % CHEAT_LINES.length]);
    S.log.push({ turn:S.turnsUsed, type:"anti-cheat", input:text });
    renderAll(); saveGame(); return;
  }
  if (parse.modern){
    var mw = parse.modern.word, thing = parse.modern.thing;
    if (S.phase === "guardian"){
      pushStory("n", "白霧沒有回應「" + mw + "」——這裡沒有劍與魔法，也沒有" + thing + "。你只能靠現代人的判斷、隨身物件與記憶穿過" + regionNow().guardian + "。");
    } else if (S.current && S.current.npcId && NPCS[S.current.npcId]){
      var mnpc = NPCS[S.current.npcId];
      pushStory("npc", "「" + mw + "？」" + mnpc.name + "愣了一下，「我們這兒可沒有什麼" + thing + "，別把故事書裡的招數當真了。」",
        { who: mnpc.name + " · " + mnpc.title });
    } else {
      pushStory("n", "「" + mw + "」在白霧裡沒有激起任何動靜。這裡沒有" + thing + "——只有你原本的身分、手邊的現代物件，以及你的選擇。");
    }
    S.log.push({ turn:S.turnsUsed, type:"out-of-world", input:text, word:mw });
    renderAll(); saveGame(); return;
  }
  /* 提問：純提問由 NPC/守護者回答不花時間；
     「碎片在哪裡？我要攻擊你」先回答、再執行行動，不誤殺行動句。 */
  if (parse.question && S.phase === "event" && S.current && ((S.current.npcId && NPCS[S.current.npcId]) || tavernSpeaker())){
    var tk = (S.current.npcId && NPCS[S.current.npcId]) ? S.current.npcId : "client";
    var tWho = (S.current.npcId && NPCS[tk]) ? NPCS[tk].name + " · " + NPCS[tk].title : tavernSpeaker() + " · 委託人";
    S._bubbleSuppress = true;
    var tFallback = S.current.npcId
      ? function(){ return npcAnswer(text, tk); }
      : function(){ return tavernClientAnswer(text); };
    if (Teller.on){
      var tEntry = pushStory("npc", "……", { who:tWho });
      renderAll();
      Teller.npcReply(tEntry, text, tk, tFallback);
      return;
    }
    var tAns = tFallback();
    pushStory("npc", tAns, { who:tWho });
    npcRemember(tk, "你問「" + text.slice(0, 30) + "」，我答" + tAns.slice(0, 40));
    S.log.push({ turn:S.turnsUsed, type:"npc-question", input:text, answer:tAns, npcId:tk, region:regionNow().id });
    renderAll(); saveGame(); return;
  }
  if ((parse.question || parse.askedAlso) && S.phase === "event" && S.current && S.current.npcId && NPCS[S.current.npcId]){
    var qnpc = NPCS[S.current.npcId];
    var qAns = npcAnswer(text, S.current.npcId);
    S._bubbleSuppress = true;
    pushStory("npc", qAns, { who:qnpc.name + " · " + qnpc.title });
    npcRemember(S.current.npcId, "你問「" + text.slice(0, 30) + "」，我答" + qAns.slice(0, 40));
    S.log.push({ turn:S.turnsUsed, type:"npc-question", input:text, answer:qAns, npcId:S.current.npcId, region:regionNow().id });
    if (parse.question){ renderAll(); saveGame(); return; }
  }
  if ((parse.question || parse.askedAlso) && S.phase === "guardian"){
    var gAns = guardianAnswer(text);
    pushStory("npc", gAns, { who:regionNow().guardian });
    S.log.push({ turn:S.turnsUsed, type:"guardian-question", input:text, answer:gAns, region:regionNow().id });
    if (parse.question){ renderAll(); saveGame(); return; }
  }
  if (!parse.missingItem && !parse.question && !parse.cheat && !parse.modern && parse.intent !== "trade"){
    var miss = missingUsedItem(text) || parseItemsMissing(parse);
    if (miss) parse.missingItem = miss;
  }
  if (parse.missingItem){
    pushStory("sys", typeof parse.missingItem === "string"
      ? "你伸手往背包裡摸，指尖只碰到布底——「" + parse.missingItem + "」不在身上。" + missHint()
      : "你伸手往背包裡摸，指尖只碰到布底——你說的那樣東西，不在身上。" + missHint());
    S.log.push({ turn:S.turnsUsed, type:"missing-item", input:safeQuote(text), item:typeof parse.missingItem === "string" ? parse.missingItem : null });
    renderAll(); saveGame(); return;
  }
  if (parse.item){ if (parse.echo) recordEcho(parse.echo, text, S.current ? S.current.npcId : null); S._pendingEchoes = []; renderAll(); useItem(parse.item); return; }
  if (false && !parse.intent && !parse.rest &&
      (/(打開|查看|看一下|檢查|翻開)[^，。；]{0,4}(背包|道具欄|物品欄)/.test(text) ||
       /(背包|道具欄|物品欄)(裡|里)?(有什麼|有甚麼|清單|有什麼東西)/.test(text) ||
       /^(背包|道具欄|物品欄)$/.test(text))){
    var counts = {};
    S.inventory.forEach(function(n){ counts[n] = (counts[n] || 0) + 1; });
    var list = Object.keys(counts).map(function(n){ return n + "×" + counts[n]; }).join("、") || "（空的）";
    pushStory("sys", "背包：" + list + "。" + equipSummary() + "寫下「使用＋道具名」就能用。");
    renderAll(); saveGame(); return;
  }
  if (parse.rest){
    if (parse.echo) recordEcho(parse.echo, text, S.current ? S.current.npcId : null);
    S._pendingEchoes = [];
    if (S.phase === "interlude"){ renderAll(); doRest("interlude"); return; }
    if (S.phase === "guardian"){
      renderAll();
      if (S.sup > 0) doRest("guardian");
      else { pushStory("n", "你摸了摸口袋，補給已經空了。" + regionNow().guardian + "還在前方擋著，背包裡的隨身補給道具倒可以隨時使用。"); renderAll(); saveGame(); }
      return;
    }
    if (S.phase === "event" && S.current.skel.id === "campfire" && S.hp >= S.maxHp && (!S.maxMind || S.mind >= S.maxMind)){
      pushStory("sys", "體力與心神都還飽滿，今晚不需要靠休息恢復——整理物件、烤點熱食或觀察四周都行，補給先留著。");
      renderAll(); saveGame(); return;
    }
    if (S.phase === "event" && S.current.skel.id === "campfire"){
      var ev0 = S.current;
      resolveAction({ attr:null, dc:0, label:"自由行動：" + text, input:text, parse:parse, intent:"rest",
        evName:ev0.skel.name, npcId:ev0.npcId, affix:ev0.affix, skelId:ev0.skel.id,
        autoCheckKind:"sup", autoCheck:function(){ return S.sup > 0; },
        sEff:{ hp:24, mind:15, sup:-1, text:"你吃飽喝足，安心歇了一覺，醒來時體力與心神都回穩不少。" },
        fEff:{ hp:8, mind:6, text:"沒有補給，你只能和衣靠著牆閉眼歇了一會兒，勉強緩過一點精神。" } });
      return;
    }
    pushStory("n", "眼前的事還沒處理完，沒辦法安心坐下休息。背包裡的隨身道具倒是隨時能用。");
    renderAll(); saveGame(); return;
  }
  if (S.phase === "interlude"){
    if (parse.intent === "advance"){ presentEvent(); return; }
    pushStory("n", parse.question
      ? "路口只有霧，沒有人能回答你。先沿著路往前走，到了地方再問。"
      : "你還站在路口，這裡沒有人，也沒有事等你處理。先沿著路往前走，到了地方再說。");
    renderAll(); saveGame(); return;
  }
  if (S.phase === "gate"){
    pushStory("n", "門後的燈光輕輕晃動。其他的話，回去再說——它只等你做決定。");
    renderAll(); saveGame(); return;
  }
  var intent = null;
  INTENTS.forEach(function(it){ if (it.id === parse.intent) intent = it; });
  /* 先判定態度（接受、拒絕、不理、嘲諷、敵意），之後走哪個結果、套哪些效果都照它 */
  var stj = Stance.judge(text, parse);
  parse.stance = stj.stance; parse.stanceCues = stj.cues; parse.stanceSrc = stj.src;
  /* 反問、嘲諷式的問句（「誰要跟你走？」「騙誰啊」）照態度走，不當成單純發問 */
  if (!intent && (!parse.question || parse.stance !== "neutral") && !parse.cheat && !parse.modern && parse.stance !== "neutral" &&
      ((S.phase === "guardian" && Stance.negative(parse.stance)) ||
       (S.phase === "event" && S.current && S.current.skel && Verdict.offerScene(S.current.skel, S.current)))){
    INTENTS.forEach(function(it){ if (it.id === "talk") intent = it; });
    parse.intent = "talk"; parse._stanceOnly = true;
  }
  /* 擴充（三十九）：遭遇戰裡對著對手說狠話、叫牠走開，就是把牠嚇走，不必再追問想做什麼 */
  if (!intent && !parse.question && S.phase === "event" && S.current && S.current.skel && kindOf(S.current.skel.id) === "fight" &&
      (parse.stance === "hostile" || parse.stance === "dismiss")){
    INTENTS.forEach(function(it){ if (it.id === "threaten") intent = it; });
    if (intent){ parse.intent = "threaten"; parse._stanceOnly = true; }
  }
  /* 創意用法：道具組合給最接近的結果，不拒絕（藥水混星塵粉當炸彈丟） */
  var llmCombo = parse.llm && parse.llm.kind === "combo";
  var comboItems = llmCombo
    ? (parse.llm.items || []).filter(function(n){ return ITEMS[n] && S.inventory.indexOf(n) >= 0; })
    : Object.keys(ITEMS).filter(function(n){ return text.indexOf(n) >= 0 && S.inventory.indexOf(n) >= 0; });
  if (llmCombo && !comboItems.length && (S.phase === "event" || S.phase === "guardian")){
    pushStory("n", "你伸手往背包裡摸，想湊齊要用的東西，卻發現它們不在身上。");
    renderAll(); saveGame(); return;
  }
  /* 「喝下藥水，再用繃帶纏好傷口」是兩次一般使用，不是混成炸彈丟出去 */
  if (llmCombo && comboItems.length && !/(混|丟|扔|砸|炸|燃燒|點燃|綁|沾|塗|潑|撒向)/.test(text) &&
      comboItems.every(function(n){ return ITEMS[n] && ITEMS[n].use; })){
    if (parse.echo) recordEcho(parse.echo, text, S.current ? S.current.npcId : null);
    S._pendingEchoes = [];
    comboItems.slice(0, 2).forEach(function(n){ useItem(n); });
    return;
  }
  var isCombo = llmCombo ||
                (comboItems.length >= 2 && /(混|丟|炸|燃燒|點燃|綁|沾|塗|潑|撒向)/.test(text)) ||
                (comboItems.length >= 1 && /炸彈|燃燒瓶|火瓶/.test(text));
  if (isCombo && (S.phase === "event" || S.phase === "guardian")){
    comboItems.slice(0, 2).forEach(function(n){
      var ci = S.inventory.indexOf(n); if (ci >= 0) S.inventory.splice(ci, 1);
    });
    if (parse.echo) recordEcho(parse.echo, text, S.current ? S.current.npcId : null);
    var comboNames = comboItems.slice(0, 2).join("和");
    if (S.phase === "guardian"){
      pushStory("n", "你把" + comboNames + "混在一起，星光在指尖竄動。守護者的目光第一次有了波動。");
      guardianFree({ id:"attack", attr:"力" }, text, parse);
      return;
    }
    var social = ["merchant","traveler","faction","echo","liar"].indexOf(S.current.skel.id) >= 0;
    resolveAction({ attr:"敏", dc:13, label:"自由行動：" + text, input:text, parse:parse, intent:"attack",
      evName:S.current.skel.name, npcId:S.current.npcId, affix:S.current.affix, skelId:S.current.skel.id,
      sEff: social
        ? { att:-1, bond:-1, text:"你把" + comboNames + "混在一起丟出去，星光與藥霧炸開，所有人都退開了。局面被你扭了過來，信任也燒掉了一截。" }
        : { gold:8, text:"你把" + comboNames + "混在一起丟出去，星光與藥霧炸開，局面被你硬生生扭了過來，地上還剩幾枚亮晶晶的金幣。" },
      fEff: social
        ? { hp:-6, att:-2, text:"混合物在你手邊先炸開了，星光燙著指尖。對方退開老遠，眼神裡全是戒備。" }
        : { hp:-9, text:"混合物在你手邊先炸開了，星光燙著指尖，你連退數步才站穩。" } });
    return;
  }
  /* 主動冒險：跳進山谷、引怪物等真的會受傷，不拒絕 */
  if (((parse.llm && parse.llm.risky) || /(跳進|跳下|跳崖|縱身|引怪物|弄大營火|把營火弄大|點燃自己|衝進火|跳進湖|跳進水|徒手攀|爬上峭壁)/.test(text)) &&
      (S.phase === "event" || S.phase === "guardian") && (!intent || intent.id !== "flee")){
    if (parse.echo) recordEcho(parse.echo, text, S.current ? S.current.npcId : null);
    resolveAction({ attr:"力", dc:14, noTurn:S.phase === "guardian",
      special:S.phase === "guardian" ? "risky" : null,
      label:"自由行動：" + text, input:text, parse:parse, intent:"move",
      evName:S.phase === "guardian" ? "地區之魘·" + regionNow().guardian : S.current.skel.name,
      npcId:S.current ? S.current.npcId : null, affix:S.current ? S.current.affix : null,
      skelId:S.phase === "guardian" ? "guardian" : S.current.skel.id,
      sEff:{ flag:"insight", text:"你賭對了。風在最後一刻托住你，你落在意想不到的地方，還看清了霧的走向——心跳快得像擂鼓。" },
      fEff:{ hp:-18, text:"代價立刻就來了。你重重摔在地上，骨頭都在抗議，霧趁機圍上來。你扶著膝蓋，好一會兒才站直。" } });
    return;
  }
  /* 場景物件可互動：門邊的星塵碎片、銅齒輪、水痕小路…… */
  if (S.phase === "event" && S.mode !== "tavern" && (!intent || ["search","think","move","talk"].indexOf(intent.id) >= 0)){
    var sceneObj = sceneObjectCfg(text);
    if (sceneObj){
      if (parse.echo) recordEcho(parse.echo, text, S.current.npcId);
      resolveAction({ attr:sceneObj.attr, dc:11, label:"自由行動：" + text, input:text, parse:parse,
        intent:intent ? intent.id : "search",
        evName:S.current.skel.name, npcId:S.current.npcId, affix:S.current.affix, skelId:S.current.skel.id,
        sEff:sceneObj.s, fEff:sceneObj.f });
      return;
    }
  }
  /* 地區之魘階段補底：若語句已命中本區三條應對路線或守護者路徑，即使通用意圖未命中也不應被霧吞句 */
  if (!intent && S.phase === "guardian" && !parse.question){
    var gR = regionNow();
    var gIdx = typeof guardianTrialMatch === "function" ? guardianTrialMatch(text, gR) : -1;
    if (gIdx >= 0){
      var gIds = ["attack", "search", "talk"];
      var gTr = gR && gR.trial && gR.trial[gIdx];
      intent = { id:gIds[gIdx] || "attack", attr:(gTr && gTr.attr) || "力" };
    } else if (typeof GuardianPath !== "undefined" && GuardianPath.classify){
      var gCl = GuardianPath.classify(text, null, parse);
      if (gCl.path === "challenge") intent = { id:"attack", attr:"力" };
      else if (gCl.path === "answer") intent = { id:"search", attr:"感" };
      else if (gCl.path === "promise") intent = { id:"promise", attr:"魅" };
      else if (gCl.path === "companion") intent = { id:"talk", attr:"魅" };
    }
  }
  /* 無法解析 / 提問：GM 以角色口吻追問，不花時間 */
  if (!intent || (parse.question && S.phase === "event" && !(S.current && S.current.npcId) &&
      ["talk","search","think"].indexOf(parse.intent) < 0)){
    var hint = S.phase === "guardian"
      ? "訴說、挑戰、承諾，什麼方式都可以。說出證據，再說結論。"
      : (EVENT_HINTS[S.current.skel.id] || "你可以試著交涉、逃跑，或做任何事。");
    var npcAsk = null;
    if (S.phase === "event" && S.current && S.current.npcId) npcAsk = NPCS[S.current.npcId];
    var compAsk = parse.question && S.party && S.party.length ? S.party.filter(function(p){
      var C = COMPANIONS[p.id]; return C && C.lines.ask && text.indexOf(C.name) >= 0; })[0] : null;
    if (compAsk){
      var CQ = COMPANIONS[compAsk.id];
      pushStory("npc", CQ.lines.ask, { who:CQ.name + " · " + CQ.title });
      pushStory("n", "你把眼前的局面再看一遍：" + hint);
    } else if (npcAsk && !parse.question){
      pushStory("npc", "「……你剛剛說什麼？再說一次，我沒聽懂。」", { who:npcAsk.name + " · " + npcAsk.title });
    } else if (parse.question){
      S._qCount = (S._qCount || 0) + 1;
      var qk = S.phase === "event" && S.current && S.current.skel ? (EVENT_ACTOR[S.current.skel.id] || "") : "";
      if (qk === "traveler" && S.current.skel.id !== "traveler") qk = HUMAN_FOE[S.current.skel.id] ? "foe" : "";
      var qOpen = {
        traveler:["旅人喘著氣，只擠得出幾個字。你從旅人的眼神裡讀到：", "受傷的旅人搖搖頭，指了指自己的傷口。你懂了："],
        foe:["領頭的那個只把刀背往掌心又拍了一下，沒打算回答。你看清楚的是：", "對方冷笑一聲，沒人接你的話。你只好自己看："],
        campfire:["火堆劈啪響了一聲，沒有人回答。你自己心裡清楚：", "你對著火光自言自語。火光照亮的是："],
        monster:["牠只回你一聲低吼。眼前的局面再清楚不過：", "沒有人會在這時候回答你。你只看得見："],
        trap:["機關不會回答問題，但銅線的走向會。你看著它想：", "四下沒有人，只有齒輪喀喀作響。你提醒自己："],
        runes:["石上的刻痕微微發光，像在等你自己讀懂。你想：", "刻痕不會回答，只是一直在那裡。你對自己說："],
        altar:["燭火晃了一下，算是回應。你看著祭壇想：", "祭壇沉默著。燭光底下，你看清楚的是："]
      }[qk] || ["你把問題說出口，霧裡只有自己的回音。眼前的局面倒是很清楚：", "霧把你的問題原封不動還給你。你只好自己看：", "沒有人回答。你深吸一口氣，重新看了一遍眼前："];
      pushStory("n", qOpen[(S._qCount - 1) % qOpen.length] + hint);
    } else {
      S._askCount = (S._askCount || 0) + 1;
      var askLines = [
        "霧把你的話吞了半句，只剩尾音。你需要換個更清楚的做法——" + hint,
        "你的話落在霧裡，沒有激起任何回應。眼前的局面還在等你：" + hint,
        "四周安靜了一瞬，像是沒人聽懂。你深吸一口氣，重新看向眼前——" + hint
      ];
      pushStory("n", askLines[(S._askCount - 1) % askLines.length]);
    }
    S.log.push({ turn:S.turnsUsed, type:"intent-miss", input:text, parsed:parse });
    renderAll(); presentClarify(parse.llm && parse.llm.clarify, safeQuote(text)); saveGame(); return;
  }
  if (parse.echo && !Verdict.echoBlocked(parse.echo, parse.stance)) recordEcho(parse.echo, text, S.current ? S.current.npcId : null);
  if (intent.id === "defend" && typeof isBattleScene === "function" && isBattleScene() && typeof doBattleDefend === "function"){
    doBattleDefend(text, parse);
    return;
  }
  if (S.phase === "event"){
    var ev = S.current, sk = ev.skel;
    /* 自願付出代價：直接成立、不擲骰（擴充二十九） */
    var yh = handleYield(text, parse);
    if (yh === true) return;
    if (intent.id === "yield") intent = yieldFallback(text, parse);
    if (sk.id === "merchant" && intent.id === "trade" && !BARGAIN_RE.test(text) &&
        [1, 2].indexOf(outcomeForIntent(sk, "trade", text).optionIdx) < 0){
      var myo = yieldOutcome(sk, "pay", text);
      if (myo && myo.refuse){ refuseNoTurn(myo.refuse, myo.who, text); return; }
      if (myo && myo.s){
        resolveAction({ attr:null, dc:0, label:"自由行動：" + text, input:text, parse:parse, intent:"trade",
          sEff:myo.s, fEff:myo.s, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id });
        return;
      }
    }
    /* 沒錢不能成交：林姐買補給需至少 15 塊零錢，不足直接被拒、不花時間 */
    if (sk.id === "merchant" && intent.id === "trade" && S.gold < 15 && !Stance.negative(parse.stance)){
      pushStory("npc", "「口袋空空我可不能賒帳。」林姐把東西收進整理箱，「15 塊零錢，一塊都不能少。先攢夠錢或幫我搭把手吧。」",
        { who:"林姐 · 舊物攤主" });
      S.log.push({ turn:S.turnsUsed, type:"trade-refused", input:text, gold:S.gold, region:regionNow().id });
      renderAll(); saveGame(); return;
    }
    var oc = yh ? yh : Verdict.route(sk, intent.id, text, parse);
    if (!oc.attr && oc.optionIdx != null){
      var whyNo = cantAfford(sk, sk.options[oc.optionIdx]);
      if (whyNo){ refuseNoTurn(whyNo, null, text); return; }
    }
    if (sk.id === "merchant" && oc.optionIdx === 1 && S.gold < 18){
      pushStory("npc", "「眼光不錯，可惜錢不夠。」林姐把那罐沒拆封的真貨收回去，「18 塊零錢，湊齊再來吧。」",
        { who:"林姐 · 舊物攤主" });
      S.log.push({ turn:S.turnsUsed, type:"trade-refused", input:text, gold:S.gold, region:regionNow().id });
      renderAll(); saveGame(); return;
    }
    var logic = LogicJudge.judge(text, sk.id, regionNow().id);
    var daily = !logic.pass && !needsCheck(sk.id, intent.id, text);
    if (!oc.attr || oc.dc <= 0) daily = false; /* 本來就不必擲骰的做法，收穫照算 */
    var extra = (parse.intents || []).filter(function(x){
      return x.id !== intent.id && x.id !== "advance" &&
        !(intent.id === "promise" && x.id === "talk");
    }).slice(0, 2).map(function(x){ return INTENT_LABEL[x.id] || x.id; });
    resolveAction({ attr:oc.attr, dc:oc.dc, label:"自由行動：" + text, input:text, parse:parse, intent:intent.id,
      logicSkip:logic.pass, logicHits:logic.hits || [], logicBonus:logic.bonus || 0, noCheck:daily, extraIntents:(isSuggestionText(text) ? [] : extra),
      optionIdx:oc.optionIdx, stance:parse.stance, stanceCues:parse.stanceCues, stanceSrc:parse.stanceSrc, verdictRoute:oc.verdictRoute || null,
      sEff:oc.sEff, fEff:oc.fEff, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id });
    return;
  }
  if (S.phase === "guardian"){
    /* 拒絕、不理、嘲諷都不是在接受試煉：不花次數、不給碎片，守護者照樣等著 */
    if (Stance.negative(parse.stance) && parse.stance !== "hostile" && intent.id !== "attack" && intent.id !== "threaten" && !(typeof GuardianPath !== "undefined" && GuardianPath.answering(text))){
      var GR = regionNow();
      pushStory("n", parse.stance === "mock"
        ? "你的話裡帶著笑。" + GR.guardian + "聽完，一個字也沒回，周圍的霧氣反而更重了。它還在等你真正做出選擇。"
        : "你搖了搖頭，沒有回應。" + GR.guardian + "沒有動，周圍的白霧也沒有散。它還在等你做出選擇。");
      S.log.push({ turn:S.turnsUsed, type:"guardian-declined", input:text, stance:parse.stance, region:GR.id });
      renderAll(); saveGame(); return;
    }
    if (intent.id === "yield") intent = yieldFallback(text, parse, "talk");
    if (intent.id === "defend" && typeof doBattleDefend === "function"){
      doBattleDefend(text, parse); return;
    }
    if (intent.id === "flee"){
      var fleeLogic = LogicJudge.judge(text, "guardian", regionNow().id);
      if (fleeLogic.pass || fleeLogic.guess){
        guardianFree({ id:"promise", attr:"魅" }, text, parse);
        return;
      }
      retreatGuardian(); return;
    }
    if (intent.id === "trade" && S.gold < 15 && !/(討價還價|心服口服|說服|談判)/.test(text)){
      pushStory("n", regionNow().guardian + "看了一眼你空空的掌心，緩緩搖頭。供品不夠，碎片的光紋絲不動——這一招，行不通。");
      S.log.push({ turn:S.turnsUsed, type:"trade-refused", input:text, gold:S.gold, region:regionNow().id, guardian:true });
      renderAll(); saveGame(); return;
    }
    guardianFree(intent, text, parse);
    return;
  }
  renderAll();
}
