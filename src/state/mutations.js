/* 狀態層：集中狀態操作（HP／同伴／技能／道具／交易）。 */

function gainXp(amount, deltas){
if (!amount) return;
S.xp += amount;
deltas.push({ t:"經驗 +" + amount, up:true});
while (S.xp >= xpNeed(S.level)){
S.xp -= xpNeed(S.level);
S.level++;
S.pendingLevels = (S.pendingLevels || 0) + 1;
if (S.level % 2 === 0){ deltas.push({ t:"✦ 主神權柄 +1：回大廳到「權柄之座」領取", up:true}); }
deltas.push({ t:"✦ 升級！Lv." + S.level, up:true});
}
}

/* ---------- 結局：判語換恩賜＋封存存入 ---------- */
function clearFactor(key, cleared){
  if (S._clearInfo) return S._clearInfo;
  var m = loadMeta(), t = null;
  m.travelers.forEach(function(x){ if (x.id === S.travelerId) t = x; });
  var prevN = (t && t.clears) ? (t.clears[key] || 0) : 0;
  var info = { key:key, cleared:!!cleared, first:!!cleared && prevN === 0, n:prevN, mult:prevN > 0 ? 0.3 : 1 };
  if (t && cleared && !(S && S.devDirty)){ t.clears = t.clears || {}; t.clears[key] = prevN + 1; saveMeta(m); } /* dev 局只算倍率、不寫正式通關次數 */
  S._clearInfo = info;
  return info;
}

function clearNote(){
  var c = S && S._clearInfo;
  if (!c) return "";
  if (!c.cleared) return c.n > 0 ? "<br />這位旅人早已通過這場試煉，這次恩賜只算三成。" : "";
  return "<br />" + (c.first ? "這位旅人第一次通過這場試煉，恩賜全額。"
    : "這位旅人已通過這場試煉 " + c.n + " 次，這次恩賜只算三成。換一位旅人走，就能再拿全額。");
}

function awardGrace(points){
  if (S && S.devDirty) return 0; /* dev 局不寫正式恩賜點數 */
  if (!points || S._graceAwarded) return 0;
  S._graceAwarded = true;
  var m = loadMeta();
  m.grace += points; m.graceEarned += points;
  saveMeta(m);
  return points;
}

/* 公開管線（唯一定義）：GuardStages 連點去抖 → buySupplyCore。 */
function buySupply(price){
  if (typeof GuardStages !== "undefined" && GuardStages && !GuardStages.buyDebounceGate("buySupply", price)) return;
  return buySupplyCore(price);
}
function buySupplyCore(price){
  if (S.busy || S.gold < price) return;
  S.gold -= price; S.sup += 1;
  pushStory("res", "路邊小販收下 " + price + " 枚金幣，把一份乾糧和水塞進你的背包，笑著揮手：「路上小心，旅人。」",
    { deltas:[{ t:"金幣 -" + price, up:false }, { t:"補給 +1", up:true }] });
  S.log.push({ turn:S.turnsUsed, type:"shop", item:"補給", price:price, region:regionNow().id,
    state:{ hp:S.hp, gold:S.gold, sup:S.sup, shards:S.shards, bond:S.bond } });
  S._stageOutcome = "success";
  renderAll(); spawnFloaters([{ t:"補給 +1", up:true }], "success");
  presentInterludeChoicesOnly(); saveGame();
}

/* 公開管線（唯一定義）：SettlementStages 前置閘（金幣/唯一道具，
 * 不消耗去抖）→ GuardStages 連點去抖 → buyShopItemCore。 */
function buyShopItem(it){
  if (typeof SettlementStages !== "undefined" && SettlementStages && !SettlementStages.buyShopItemGate(it)) return;
  if (typeof GuardStages !== "undefined" && GuardStages && !GuardStages.buyDebounceGate("buyShopItem", it)) return;
  return buyShopItemCore(it);
}
function buyShopItemCore(it){
  if (!S || S.busy || S.awaiting || S.gold < it.price) return;
  if (it.unique && S.inventory.indexOf(it.name) >= 0){ toast("「" + it.name + "」已經有一件了。"); return; }
  S.gold -= it.price;
  if (it.name === "補給") S.sup += 1; else S.inventory.push(it.name);
  S._bubbleLine = "「成交。」莉姆把" + it.name + "推到你面前，「金幣花在刀口上，這才叫旅人。」";
  S._bubbleSuppress = false;
  pushStory("res", "你付了 " + it.price + " 枚金幣，買下" + it.name + "。莉姆在帳本上記了一筆，笑容真了三分。",
    { deltas:[{ t:"金幣 -" + it.price, up:false }, { t:"獲得" + it.name, up:true }] });
  S.log.push({ turn:S.turnsUsed, type:"shop", item:it.name, price:it.price, region:regionNow().id,
    state:{ hp:S.hp, gold:S.gold, sup:S.sup, shards:S.shards, bond:S.bond } });
  S._stageOutcome = "success";
  renderAll();
  spawnFloaters([{ t:"金幣 -" + it.price, up:false }], "success");
  renderEventChoices();
  saveGame(); scrollDialogue();
}

function guardianTurnsAway(){
  var R = regionNow();
  S._lastOutcome = "fail";
  pushStory("npc", "「三次了。門檻不為同一個人開第四次。」" + R.guardian + "收回目光，卻沒有轉身，「碎片還在我手裡。你若真要，拿你身上的一部分來換。」", { who:R.guardian });
  S.pendingNext = "guardian-bargain";
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}

function canBloodPact(){ return S.maxHp - BLOOD_PACT_HP >= 30 && S.hp > 1; }

/* 公開管線（唯一定義）：GuardStages 冪等閘 → bloodPactGuardianCore。 */
function bloodPactGuardian(){
  if (typeof GuardStages !== "undefined" && GuardStages && !GuardStages.bloodPactGate()) return;
  return bloodPactGuardianCore();
}
function bloodPactGuardianCore(){
  var R = regionNow();
  S.maxHp -= BLOOD_PACT_HP;
  S.hp = Math.min(S.hp, S.maxHp);
  S.bloodPacts = (S.bloodPacts || 0) + 1;
  S.shards = Math.min(3, (S.shards || 0) + 1); /* 碎片上限 3 */
  S.guardianFails = 0;
  codexUnlock("guardians", R.id);
  pushStory("res", "你把手按上門檻。有什麼從你身體裡被抽走了，像一盞燈被調暗了一格，再也調不回來。" + R.guardian + "鬆開手，碎片落進你掌心，冰得發燙。",
    { deltas:[{ t:"最大 HP -" + BLOOD_PACT_HP + "（永久）", up:false }, { t:"歸還碎片 +1（" + S.shards + "/3）", up:true }] });
  S.log.push({ turn:S.turnsUsed, type:"guardian-pact", region:R.id, regionName:R.name, guardian:R.guardian, shards:S.shards, maxHp:S.maxHp });
  S._travelFrom = { regionId:R.id, guardian:R.guardian, kind:"shard" };
  S._lastScene = { kind:"guardian", skelId:"guardian", npcId:null, regionId:R.id, outcome:"success", turn:S.turnsUsed };
  if (S.regionIdx >= 2) S.pendingNext = S.shards >= 3 ? "gate" : "time-end";
  else S.pendingNext = "interlude";
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}

/* 公開管線（唯一定義）：GuardStages 冪等閘 → leaveGuardianEmptyCore。 */
function leaveGuardianEmpty(){
  if (typeof GuardStages !== "undefined" && GuardStages && !GuardStages.leaveGuardianEmptyGate()) return;
  return leaveGuardianEmptyCore();
}
function leaveGuardianEmptyCore(){
  var R = regionNow();
  S.retreatedShards = (S.retreatedShards || 0) + 1;
  S.guardianFails = 0;
  pushStory("res", "你沒有伸手。" + R.guardian + "點了點頭，霧從兩側合攏——這一枚碎片的光，在你眼前熄了。",
    { deltas:[{ t:"碎片落空（" + S.shards + "/3）", up:false }] });
  S.log.push({ turn:S.turnsUsed, type:"guardian-retreat", forced:true, region:R.id, regionName:R.name,
    guardian:R.guardian, shards:S.shards });
  S._travelFrom = { regionId:R.id, guardian:R.guardian, kind:"retreat" };
  S._lastScene = { kind:"guardian", skelId:"guardian", npcId:null, regionId:R.id, outcome:"fail", turn:S.turnsUsed };
  S.pendingNext = S.regionIdx >= 2 ? "time-end" : "interlude";
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}

function retreatGuardian(){
  var R = regionNow();
  S.retreatedShards = (S.retreatedShards || 0) + 1;
  S.awaiting = true;
  S._lastOutcome = "fail";
  pushStory("res", "你主動退後一步——不是被打退，是你決定繞開「" + R.guardian + "」，走進霧裡。碎片的光在身後熄了。這一枚，你親手放棄了。",
    { deltas:[{ t:"放棄碎片（" + S.shards + "/3）", up:false }] });
  S.log.push({ turn:S.turnsUsed, type:"guardian-retreat", region:R.id, regionName:R.name,
    guardian:R.guardian, shards:S.shards });
  S._travelFrom = { regionId:R.id, guardian:R.guardian, kind:"retreat" };
  S._lastScene = { kind:"guardian", skelId:"guardian", npcId:null, regionId:R.id, outcome:"fail", turn:S.turnsUsed };
  if (S.regionIdx >= 2) S.pendingNext = "time-end";
  else S.pendingNext = "interlude";
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}



function doRest(from){
  if (S.busy || S.sup <= 0) return;
  if (S.hp >= S.maxHp){ toast("HP 已滿，不需要休整，補給先留著。"); return; }
  S.sup--;
  var heal = 20 + (S.anomaly === "harvest" ? 10 : 0);
  var before = S.hp; S.hp = clamp(S.hp + heal, 0, S.maxHp);
  pushStory("res", "你生起營火，煮了熱食，在火邊沉沉睡了一覺。醒來時霧還沒散，傷口卻不那麼疼了。",
    { deltas:[{ t:"補給 -1", up:false }, { t:"HP " + fmtSigned(S.hp - before), up:true }] });
  S.log.push({ turn:S.turnsUsed, type:"rest", event:from, region:regionNow().id, regionName:regionNow().name,
    deltas:["補給 -1", "HP " + fmtSigned(S.hp - before)],
    state:{ hp:S.hp, gold:S.gold, sup:S.sup, shards:S.shards, bond:S.bond } });
  S._stageMode = "campfire";
  S._stageOutcome = "success";
  S._lastOutcome = "success";
  renderAll();
  spawnFloaters([{ t:"HP " + fmtSigned(S.hp - before), up:true }], "success");
  if (from === "guardian"){
    /* 守護者面前休整完，舞台回到守護者，敘事與畫面一致 */
    S._stageMode = null; S._stageOutcome = null;
    renderStage(true);
    renderGuardianChoices();
  } else presentInterludeChoicesOnly();
  saveGame(); scrollDialogue();
}

/* 公開管線（唯一定義）：SettlementStages 冪等/持有閘 →
 * useItemCore。ui 裝備穿戴、story 道具回饋、找貓封鎖 hook
 * 整合時插入閘與 Core 之間（原包裝順序：本閘最外）。 */
function useItem(name){
  if (typeof SettlementStages !== "undefined" && SettlementStages && !SettlementStages.useItemGate(name)) return;
  return HookPipeline.around("useItem", useItemCore, this, arguments);
}
function useItemCore(name){
if (!S || S.busy || S.phase === "ended") return;
var idx = S.inventory.indexOf(name);
if (idx < 0) return;
var it = ITEMS[name];
if (!it ||!it.use){ toast("「" + name + "」是被動道具，效果會自動生效。"); return;}
if (it.use === "reroll" && S.rerollArmed){ toast("命運骰子已經啟用了，下一次判定失敗會自動重擲。"); return;}
if (it.use === "hp" && S.hp >= S.maxHp){ toast("HP 已滿，「" + name + "」先留著，不浪費。"); return;}
if ((it.use === "bonus" || it.use === "bonusAll" || it.use === "echoBell") &&
    bonusNextTotal(it.use === "bonus" ? it.attr : null) >= BONUS_CAP){
  toast("判定加成已達上限 +" + BONUS_CAP + "，「" + name + "」先留著。"); return;
}
S.inventory.splice(idx, 1);
var overflowNote = "";
if (it.use === "hp"){
var b = S.hp; S.hp = clamp(S.hp + it.val, 0, S.maxHp);
pushStory("item", name === "藥水" ? "你喝下藥水，溫熱的感覺從喉嚨散到四肢。" : (name === "月光藥劑" ? "月光藥劑滑入喉嚨，清涼的光沿著傷口亮起。" : "你仔細包紮傷口，疼痛退了一些。"),
{ deltas:[{ t:"HP " + fmtSigned(S.hp - b) + (S.hp - b < it.val ? "（已回滿）" : ""), up:true}]});
}
if (it.use === "bonus"){
var addedB = addBonusNext(it.val, it.attr);
pushStory("item", "你翻開筆記本，把這一輪的見聞快速記下，字跡在紙上排成一條清晰的路。",
{ deltas:[{ t:ATTR_NAME[it.attr] + "判定 +" + addedB + "（下一次" + (addedB < it.val ? " · 已達上限 +" + BONUS_CAP : "") + "）", up:true}]});
if (addedB < it.val) overflowNote = "（判定加成已達上限 +" + BONUS_CAP + "，多出部分散掉了）";
}
if (it.use === "bonusAll"){
var addedA = addBonusNext(it.val, null);
pushStory("item", name === "星核" ? "你捏碎星核，暖光沿著指紋爬滿整隻手。" : "你把星塵粉撒在掌心，星光沿著指紋亮起。",
{ deltas:[{ t:"下一次判定 +" + addedA + (addedA < it.val ? "（已達上限 +" + BONUS_CAP + "）" : ""), up:true}]});
if (addedA < it.val) overflowNote = "（判定加成已達上限 +" + BONUS_CAP + "，多出的星光散掉了）";
}
if (it.use === "reroll"){
S.rerollArmed = true;
pushStory("item", "你把命運骰子握在掌心，它微微發熱，像在等一個需要改主意的時刻。",
{ deltas:[{ t:"命運骰子已啟用", up:true}]});
}
if (it.use === "echoBell"){
S.bond = clamp(S.bond + 1, 0, 10);
var addedE = addBonusNext(2, null);
pushStory("item", "回響鈴輕輕響了一聲，霧裡有人影抬起頭，朝你的方向看了一眼。",
{ deltas:[{ t:"下一次判定 +" + addedE, up:true}]});
if (addedE < 2) overflowNote = "（判定加成已達上限 +" + BONUS_CAP + "，多出部分散掉了）";
}
if (!S._usedItems) S._usedItems = [];
S._usedItems.push({ name:name, turn:S.turnsUsed });
S.log.push({ turn:S.turnsUsed, type:"item", item:name, region:regionNow().id, regionName:regionNow().name, state:{ hp:S.hp, gold:S.gold, sup:S.sup, shards:S.shards, bond:S.bond } });
  S._stageOutcome = "success";
toast("用了「" + name + "」" + overflowNote);
renderAll(); saveGame();
}

/* 公開管線（唯一定義）：GuardStages 冪等閘 → learnSkillCore。 */
function learnSkill(sk){
  if (typeof GuardStages !== "undefined" && GuardStages && !GuardStages.learnSkillGate()) return;
  return learnSkillCore(sk);
}
function learnSkillCore(sk){
  if (!S.skills) S.skills = [];
  S.skills.push(sk);
  S.pendingSkill = Math.max(0, (S.pendingSkill || 0) - 1);
  S.skillOptions = null; S.skillLearnOpen = false; S._skillVerdict = null;
  pushStory("res", "主神把權柄〈" + sk.name + "〉放進你掌心，沉甸甸的，像握住一小塊星星。",
    { deltas:[{ t:"學會技能〈" + sk.name + "〉", up:true }] });
  S._lastScene = { kind:"skill", skelId:null, npcId:null, regionId:regionNow().id, outcome:"success", turn:S.turnsUsed };
  S.log.push({ turn:S.turnsUsed, type:"skill-learn", skill:sk, level:S.level, region:regionNow().id });
  renderAll(); saveGame();
  if (S.pendingLevels > 0) presentLevelUp();
  else if (S.pendingSkill > 0) presentSkillLearn();
  else showContinue();
}

function equipSlotOf(name){ var it = ITEMS[name]; return it && it.slot ? it.slot : null; }

function syncEquip(){
  if (!S) return {};
  if (!S.equip || typeof S.equip !== "object") S.equip = {};
  var inv = S.inventory || [];
  EQUIP_ORDER.forEach(function(slot){
    var cur = S.equip[slot];
    if (cur && (inv.indexOf(cur) < 0 || equipSlotOf(cur) !== slot)) cur = null;
    if (!cur && !(S.equipOff && S.equipOff[slot])){
      for (var i = 0; i < inv.length; i++) if (equipSlotOf(inv[i]) === slot){ cur = inv[i]; break; }
    }
    S.equip[slot] = cur || null;
  });
  return S.equip;
}

function equippedList(){
  var eq = syncEquip();
  return EQUIP_ORDER.map(function(s){ return eq[s]; }).filter(Boolean);
}

function isEquipped(name){ return equippedList().indexOf(name) >= 0; }

/* 生效的被動：已裝上的三格＋背包裡不佔格的被動物 */
function activePassives(){
  if (!S) return [];
  var out = equippedList().slice();
  (S.inventory || []).forEach(function(n){
    var it = ITEMS[n];
    if (it && it.passive && !it.slot) out.push(n);
  });
  return out;
}

function equipNamesFor(attr){
  return activePassives().filter(function(n){
    var p = (ITEMS[n] || {}).passive || {};
    return p.attr === attr || (p.mods && p.mods[attr]);
  });
}

function equipItem(name, quiet){
  if (QuestActions.blocksMutation()) return false;
  var slot = equipSlotOf(name);
  if (!S || !slot || S.inventory.indexOf(name) < 0) return false;
  syncEquip();
  var prev = S.equip[slot];
  if (prev === name){
    if (!quiet) pushStory("n", "〈" + name + "〉本來就在" + EQUIP_SLOTS[slot] + "格上，你只是把它扶正了些。");
    return true;
  }
  S.equip[slot] = name;
  if (S.equipOff) delete S.equipOff[slot];
  var lines = EQUIP_LINES[slot];
  var line = lines[(S.turnsUsed + name.length) % lines.length].replace("{n}", "〈" + name + "〉");
  pushStory("item", line + (prev ? "〈" + prev + "〉收回背包裡。" : ""),
    { deltas:[{ t:EQUIP_SLOTS[slot] + "：" + name, up:true }] });
  S.log.push({ turn:S.turnsUsed, type:"equip", item:name, slot:slot, prev:prev || null, region:regionNow().id });
  return true;
}

function equipFromText(text){
  if (!S || !EQUIP_VERB_RE.test(text)) return false;
  var named = Object.keys(ITEMS).filter(function(n){ return ITEMS[n].slot && text.indexOf(n) >= 0; });
  if (!named.length) return false;
  pushStory("me", text);
  var owned = named.filter(function(n){ return S.inventory.indexOf(n) >= 0; });
  if (!owned.length){
    pushStory("n", "你伸手往背包裡摸，指尖只碰到布底——你說的那樣東西，不在身上。");
  } else {
    var bySlot = {};
    owned.forEach(function(n){ bySlot[equipSlotOf(n)] = n; });
    Object.keys(bySlot).forEach(function(s){ equipItem(bySlot[s], false); });
  }
  renderAll(); saveGame();
  return true;
}

function partyNames(){ return (S.party || []).map(function(p){ return COMPANIONS[p.id].name; }); }

function partyReact(tags, evName){
  if (!tags.length || !S.party.length) return;
  var said = false, leaving = [];
  S.party.forEach(function(p){
    var C = COMPANIONS[p.id], delta = 0, liked = null, hated = null;
    tags.forEach(function(t){
      if (C.like.indexOf(t) >= 0){ delta += 1; liked = t; }
      if (C.hate.indexOf(t) >= 0){ delta -= (t === "plunder" ? 2 : 1); hated = t; }
    });
    if (!delta) return;
    var tag = hated || liked;
    p.mood += delta;
    p.mem.push("在" + evName + "，你" + TAG_WORD[tag]);
    if (p.mem.length > 6) p.mem.shift();
    if (p.mood <= -2){ leaving.push(p); return; }
    if (!said){ said = true; pushStory("npc", delta > 0 ? C.lines.like : C.lines.hate, { who:C.name + " · " + C.title }); }
  });
  leaving.forEach(function(p){
    var C = COMPANIONS[p.id];
    var memLine = p.mem[p.mem.length - 1] || "你做的事";
    pushStory("npc", C.lines.leave.replace("{mem}", memLine), { who:C.name + " · " + C.title });
    if (p.id === "thief") S.gold = Math.max(0, S.gold - 6);
    S.party.splice(S.party.indexOf(p), 1);
    S.partyLeft.push(p.id);
    S.log.push({ turn:S.turnsUsed, type:"companion-leave", companion:p.id, name:C.name, why:memLine });
  });
}

/* 公開管線（唯一定義）：SettlementStages 入隊最後防線閘 →
 * joinPartyCore。 */
function joinParty(id, evName){
  if (typeof SettlementStages !== "undefined" && SettlementStages && !SettlementStages.joinPartyGate(id)) return;
  return joinPartyCore(id, evName);
}
function joinPartyCore(id, evName){
  var C = COMPANIONS[id];
  if (S.party.some(function(p){ return p.id === id; })) return;
  if (S.party.length >= 2){
    pushStory("n", C.name + "看了看你身邊的人，搖搖頭：「你的隊伍已經夠擠了。霧裡見。」");
    return;
  }
  S.party.push({ id:id, mood:1, mem:["在" + evName + "遇見你"], joined:S.turnsUsed });
  S.feats.joined++;
  /* 正文只寫看得到的事；同行加值放在變化標籤裡 */
  pushStory("res", C.name + "收拾好東西，走到你身側。",
    { deltas:[{ t:"同行：" + C.name + "（" + ATTR_NAME[C.attr] + "判定 +2" + (C.fight ? "，遭遇戰另 +" + C.fight : "") + "）", up:true }] });
  S.log.push({ turn:S.turnsUsed, type:"companion-join", companion:id, name:C.name, event:evName });
  if (id === "bard" && typeof Story50 !== "undefined") { try { Story50.plant("song"); } catch(e){} }
}

function queueChain(skel, foe, from, delay){
  if (S.chains.some(function(c){ return c.skel === skel; })) return;
  S.chains.push({ skel:skel, foe:foe, from:from, at:S.turnsUsed + delay });
}

function storyAfterCheck(special, outcome){
  storyState();
  if (S.mode === "tavern") return;
  var e = S.log[S.log.length - 1];
  if (!e || e.type !== "check" || e._story) return;
  e._story = true;
  var ok = outcome === "success" || outcome === "crit";
  var tags = [];
  (e.echoesAdded || []).forEach(function(x){ if (TAG_WORD[x.type === "threat" ? "threat" : x.type]) tags.push(x.type); });
  var sk = e.skel ? skelById(e.skel) : null;
  var kind = e.skel ? kindOf(e.skel) : null;
  var evName = e.event || "路上";
  if (sk && kind === "fight"){
    var idx = Verdict.optionOf(sk, e);
    if (idx === null) idx = (e.intent === "attack") ? 0 : ((e.intent === "sneak" || e.intent === "flee" || e.intent === "move") ? 2 : 1);
    /* 各遭遇戰的選項順序不同：魔物襲擊是「迎擊／閃避反擊／觀察弱點」，觀察不算躲開 */
    var appr = (FIGHT_APPROACH[sk.id] || ["force","talk","evade"])[idx] || "talk";
    if (appr === "force"){
      if (ok){
        S.feats.force++; S.notoriety++; tags.push("force");
        if (S.hp > 0 && FOE_NAME[sk.id]) S._spoils = { skel:sk.id, ev:evName, foe:FOE_NAME[sk.id] };
        if (S.notoriety >= 4 && !S.feats.gangQueued){ S.feats.gangQueued = 1; queueChain("chain_gang", null, sk.id, 1); }
      }
    } else if (appr === "evade"){ S.feats.evade++; tags.push("evade"); }
    e.approach = appr;
  }
  /* 同行、入夥、上繳只從這次的判定結果（選項＋態度）推出來；對不上的不套用 */
  if (sk && ok) Verdict.boundEffects(sk, e).forEach(function(fx){
    if (fx === "join") joinParty(COMP_EVENT[sk.id], sk.name);
    else if (fx === "gang"){ S.feats.gang = 1; S.notoriety++; joinParty("gang", sk.name); }
    else if (fx === "tribute"){ S.feats.tribute++; S.notoriety++; tags.push("threat"); }
  });
  if (sk && sk.act){
    var ai = Verdict.optionOf(sk, e);
    S.acts[sk.act] = { ok:ok, idx:ai, stance:e.verdict ? e.verdict.stance : null };
    S.log.push({ turn:S.turnsUsed, type:"act", act:sk.act, ok:ok, choice:ai });
  }
  partyReact(tags, evName);
}

function takeSpoils(spare){
  var sp = S._spoils; if (!sp) return;
  S._spoils = null;
  var human = !!HUMAN_FOE[sp.skel];
  if (spare){
    S.feats.spare++; S.bond += 1;
    pushStory("res", human ? "你收起武器，讓" + sp.foe + "自己爬起來走。對方回頭看了你一眼，那眼神你記住了。"
                           : (SPOIL_TEXT[sp.skel] || {}).spare || ("你沒有追。" + sp.foe + "拖著傷退進霧裡，回頭看了你一眼。"),
      { deltas:[{ t:"羈絆 +1", up:true }] });
    if (human) queueChain("chain_grateful", sp.foe, sp.skel, 3);
    partyReact(["spare"], sp.ev);
  } else {
    S.feats.plunder++; S.notoriety++; S.gold += 12;
    pushStory("res", human ? "你把" + sp.foe + "身上能拿的都拿了，連靴子裡藏的幾枚也沒放過。對方咬著牙，一句話也沒說。"
                           : (SPOIL_TEXT[sp.skel] || {}).plunder || ("你把" + sp.foe + "藏東西的窩翻了出來，能用的全收進背包。"),
      { deltas:[{ t:"金幣 +12", up:true }] });
    /* 尋仇只來一次：再贏一次，就沒有人敢再跟上來 */
    if (human && sp.skel !== "chain_revenge") queueChain("chain_revenge", sp.foe, sp.skel, 4);
    else if (sp.skel === "chain_revenge") pushStory("res", "這一次，霧裡再也沒有人敢跟上來。");
    if (S.notoriety >= 4 && !S.feats.gangQueued){ S.feats.gangQueued = 1; queueChain("chain_gang", null, sp.skel, 1); }
    partyReact(["plunder"], sp.ev);
  }
  S.log.push({ turn:S.turnsUsed, type:"spoils", choice:spare ? "spare" : "plunder", foe:sp.foe, skel:sp.skel, notoriety:S.notoriety });
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}

/* 公開管線（唯一定義）：SettlementStages 沒錢拒絕閘（不消耗
 * 冪等鍵）→ GuardStages 冪等閘 → tradeGuardianCore。 */
function tradeGuardian(kind, compId){
  if (typeof SettlementStages !== "undefined" && SettlementStages && !SettlementStages.tradeGuardianGoldGate(kind)) return;
  if (typeof GuardStages !== "undefined" && GuardStages && !GuardStages.tradeGuardianGate()) return;
  return tradeGuardianCore(kind, compId);
}
function tradeGuardianCore(kind, compId){
  if (!S || S.busy || S.phase !== "guardian") return;
  storyState();
  var R = regionNow(), text, deltas = [];
  if (kind === "gold"){
    if (S.gold < GUARDIAN_TRADE_GOLD) return;
    S.gold -= GUARDIAN_TRADE_GOLD;
    text = "你把錢袋放在門檻上。" + R.guardian + "沒有數，只是把手覆上去：「你用你換得到的東西換。這也是一種答案。」碎片落進你掌心。";
    deltas.push({ t:"金幣 -" + GUARDIAN_TRADE_GOLD, up:false });
  } else {
    var p = null; S.party.forEach(function(x){ if (x.id === compId) p = x; });
    if (!p) return;
    var C = COMPANIONS[p.id];
    S.party.splice(S.party.indexOf(p), 1);
    S.partyLeft.push(p.id);
    text = C.name + "往前走了一步，站到" + R.guardian + "身邊：「我替你守在這裡。你走吧，別回頭。」霧從腳邊漫上來，像一件灰袍。碎片落進你掌心，" + C.name + "沒有再看你。";
    deltas.push({ t:C.name + "留下守門", up:false });
    S.log.push({ turn:S.turnsUsed, type:"companion-leave", companion:p.id, name:C.name, why:"留下替你守門" });
  }
  S.feats.trades++;
  S.shards = Math.min(3, (S.shards || 0) + 1); /* 碎片上限 3 */
  S.guardianFails = 0;
  codexUnlock("guardians", R.id);
  deltas.push({ t:"歸還碎片 +1（" + S.shards + "/3）", up:true });
  pushStory("me", kind === "gold" ? "以物換門：交出 " + GUARDIAN_TRADE_GOLD + " 枚金幣" : "讓" + ((COMPANIONS[compId] || {}).name || "同伴") + "留下來替你守門");
  pushStory("res", text, { deltas:deltas });
  S.log.push({ turn:S.turnsUsed, type:"guardian-trade", how:kind, companion:compId || null, region:R.id, regionName:R.name, guardian:R.guardian, shards:S.shards });
  S._travelFrom = { regionId:R.id, guardian:R.guardian, kind:"shard" };
  S._lastScene = { kind:"guardian", skelId:"guardian", npcId:null, regionId:R.id, outcome:"success", turn:S.turnsUsed };
  S.awaiting = true;
  if (S.regionIdx >= 2) S.pendingNext = S.shards >= 3 ? "gate" : "time-end";
  else S.pendingNext = "interlude";
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}

/* ---------- 集中狀態操作（開發者模式與新功能共用，避免散寫 S 欄位） ---------- */
function adjustHp(delta){
  if (!S) return null;
  S.hp = Math.max(0, Math.min(S.maxHp || S.hp, S.hp + delta));
  return S.hp;
}
function adjustStat(key, delta){
  if (!S || ["gold","sup","shards","bond"].indexOf(key) < 0) return null;
  S[key] = Math.max(0, (S[key] || 0) + delta);
  if (key === "shards") S[key] = Math.min(3, S[key]); /* 碎片上限 3 */
  return S[key];
}
function addCompanion(id){
  if (!S || !COMPANIONS[id]) return false;
  if (S.party.some(function(p){ return p.id === id; })) return false;
  S.party.push({ id:id, mood:1, mem:[], joined:S.turnsUsed });
  S.partyLeft = (S.partyLeft || []).filter(function(x){ return x !== id; });
  return true;
}
function removeCompanion(id){
  if (!S) return false;
  var before = S.party.length;
  S.party = S.party.filter(function(p){ return p.id !== id; });
  if (S.party.length === before) return false;
  S.partyLeft = S.partyLeft || [];
  if (S.partyLeft.indexOf(id) < 0) S.partyLeft.push(id);
  return true;
}
function consumeSkill(skill){
  if (!S || !skill) return false;
  if (skill.uses != null && skill.uses <= 0) return false;
  if (skill.uses != null) skill.uses -= 1;
  return true;
}
export { adjustHp, adjustStat, addCompanion, removeCompanion, consumeSkill, clearFactor };
