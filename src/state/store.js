/* 狀態層：當局 S、meta、codex 與 buildRunRecord／onRunEnded 插座。 */

/* ================= 引擎 ================= */
var SAVE_KEY = "huixiang_save_v2";

var PREV_KEY = "huixiang_prev_v1";

var S = null;

var RNG = null;

/* ---------- 這一幕變更日誌 ---------- */
function snapshotState(){
  return { hp:S.hp, mind:S.mind, gold:S.gold, sup:S.sup, bond:S.bond, shards:S.shards,
    level:S.level, xp:S.xp, attitudes:Object.assign({}, S.attitudes),
    inventory:S.inventory.slice() };
}

function inventoryDiff(before, after){
  function counts(list){ var m = {}; list.forEach(function(n){ m[n] = (m[n] || 0) + 1; }); return m; }
  var b = counts(before), a = counts(after), gained = [], lost = [];
  Object.keys(a).forEach(function(n){ if (a[n] > (b[n] || 0)) gained.push(n + "×" + (a[n] - (b[n] || 0))); });
  Object.keys(b).forEach(function(n){ if (b[n] > (a[n] || 0)) lost.push(n + "×" + (b[n] - (a[n] || 0))); });
  return { gained:gained, lost:lost };
}

function questById(id){
  for (var i = 0; i < TAVERN_QUESTS.length; i++) if (TAVERN_QUESTS[i].id === id) return TAVERN_QUESTS[i];
  return TAVERN_QUESTS[0];
}



/* ============================================================
   大廳長期系統（精簡可用版）：他界之門／封存之匣／眾魂之座／恩賜天平
   跨局資料存 huixiang_meta_v1，與單局存檔 huixiang_save_v2 分開；
   舊存檔第一次載入時自動遷移為第一名旅人，不動舊存檔格式。
   ============================================================ */
var META_KEY = "huixiang_meta_v1";
var DEV_TRAVELER_ID = "dev-sandbox";

var pendingNewTraveler = false;
 /* 容量 4→6 花 60 恩賜點，6→8 花 120 */
function defaultMeta(){
  return { v:1, travelers:[], activeId:null,
    safebox:{ cap:4, items:[] }, grace:0, graceEarned:0,
    queue:[], quests:{} };
}

function travelerFromSave(sv){
  var ident = (typeof identityById === "function") ? identityById(sv.identity || "student") : { id:"student", name:"學生", stats:{ "力":10, "敏":12, "智":13, "魅":12, "感":13 }, skill:{ id:"fast_learner", name:"學得快", desc:"失敗後，下一次同類判定 +2" } };
  return { id:"t" + Date.now().toString(36) + Math.floor(Math.random() * 999),
    name:sv.charName || "林默", bg:sv.charBg || (ident.name + " · 被拉進霧裡的現代旅人"),
    avatar:ident.id, gender:sv.gender || "m",
    echoCard:sv.echoCard || null, crossing:sv.crossing || null,
    stats:sv.stats || Object.assign({}, ident.stats),
    traits:sv.traits || [ { name:ident.skill.name, attr:"智", desc:ident.skill.desc } ],
    weakness:sv.weakness || { name:"怕黑", attr:"感", desc:"停電與暗處的聲音，總比實際大聲。" },
    level:sv.level || 1, xp:sv.xp || 0, skills:sv.skills || [],
    talent:sv.talent || null, grown:!!((sv.level || 1) > 1 || (sv.skills && sv.skills.length)) };
}

function loadMeta(){
  var m = null;
  try { m = JSON.parse(StorageAdapter.get(META_KEY) || "null"); } catch(e){ m = null; }
  if (m && m.v === 1 && Array.isArray(m.travelers)){
    m.safebox = m.safebox || { cap:4, items:[] };
    m.queue = m.queue || []; m.quests = m.quests || {};
    m.grace = m.grace || 0; m.graceEarned = m.graceEarned || 0;
    return m;
  }
  /* 舊存檔遷移：進行中的一局 → 第一名旅人；只有前行者紀錄也建檔 */
  m = defaultMeta();
  try {
    var sv = JSON.parse(StorageAdapter.get(SAVE_KEY) || "null");
    if (sv && sv.charName){
      var t = travelerFromSave(sv);
      m.travelers.push(t); m.activeId = t.id;
    } else {
      var prev = JSON.parse(StorageAdapter.get(PREV_KEY) || "null");
      if (prev && prev.identity){
        var t2 = travelerFromSave({ charName:prev.identity });
        m.travelers.push(t2); m.activeId = t2.id;
      }
    }
  } catch(e){}
  saveMeta(m);
  return m;
}

function saveMeta(m){
  try { StorageAdapter.set(META_KEY, JSON.stringify(m)); } catch(e){}
}

function activeTraveler(m){
  m = m || loadMeta();
  for (var i = 0; i < m.travelers.length; i++)
    if (m.travelers[i].id === m.activeId) return m.travelers[i];
  return m.travelers[0] || null;
}

function syncTravelerFromRun(){
  if (!S || !S.travelerId || S.devDirty) return; /* dev 局不把修改寫回正式旅人 */
  var m = loadMeta();
  if (writeTravelerToMeta(m)) saveMeta(m);
}

function writeTravelerToMeta(m, preserveSelection){
  if (!S || !S.travelerId) return false;
  var t = null;
  m.travelers.forEach(function(x){ if (x.id === S.travelerId) t = x; });
  if (!t) return;
  t.name = S.charName; t.bg = S.charBg; t.avatar = S.identity; t.gender = S.gender || t.gender || "m";
  if (S.echoCard) t.echoCard = S.echoCard;
  if (S.crossing) t.crossing = S.crossing;
  t.stats = Object.assign({}, S.stats);
  t.traits = JSON.parse(JSON.stringify(S.traits || []));
  t.weakness = S.weakness ? Object.assign({}, S.weakness) : t.weakness;
  t.level = S.level; t.xp = S.xp;
  t.skills = JSON.parse(JSON.stringify(S.skills || []));
  t.talent = S.talent || t.talent;
  if (S.level > 1 || (S.skills && S.skills.length)) t.grown = true;
  if (!preserveSelection) m.activeId = t.id;
  return true;
}

/* 通關紀錄去重鍵：每一局一個穩定 id（Phase 2）。存進 S.runId 隨存檔保存。 */
function newClientRunId(){
  try {
    if (typeof crypto !== "undefined" && crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch (e){}
  return "r" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

/* 舊存檔沒有 runId 時的穩定後備鍵：同一局重算得到同一值 */
function legacyRunId(st){
  var basis = [st.seed || "", st.travelerId || "", st.charName || "", st.mode || "main",
    st.quest || "", st.turnsUsed || 0, st.ending || ""].join("|");
  var h = 0x811c9dc5;
  for (var i = 0; i < basis.length; i++){ h ^= basis.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return "legacy-" + h.toString(36);
}

function addOpeningItems(state, items){
  items.forEach(function(item){
    if (item.name === "補給") state.sup++;
    else if (ITEMS[item.name]) state.inventory.push(item.name);
  });
}

function newRun(seedStr, charInput, opts){
opts = opts || {};
var tavern = opts.mode === "tavern";
/* 開發者一鍵開局（?dev=1）：沙盒旅人只活在記憶體，整局一開始就標記 devDirty；
   不讀寫正式旅人、不消耗開局佇列、不寫 meta，召喚動畫交給呼叫端略過。 */
var devRun = opts.dev === true && !tavern;
var quest = tavern ? questById(opts.quest) : null;
var questCore = tavern && quest.id === "cat" && opts.questCore === true;
RNG = makeRng(seedStr);
var talent = RNG.pick(TALENTS);
var anomaly = RNG.pick(ANOMALIES);
var regions = tavern ? ["market"]
  : RNG.shuffle(REGIONS.map(function(r){ return r.id;})).slice(0, 3);
var schedule = questCore ? [] : tavern
  ? quest.stages.map(function(st, i){ return { skel:"q" + quest.id + (i + 1), affix:null, npc:null }; })
  : buildSchedule(RNG, regions);
var avatarId = (charInput && (charInput.avatar || charInput.identity)) || "student";
var ident = (typeof identityById === "function") ? identityById(avatarId) : IDENTITIES[0];
var gender = (charInput && charInput.gender) === "f" ? "f" : "m";
var defaultName = (ident.defaultNames && ident.defaultNames[gender]) || "林默";
var rawName = (typeof stripTags === "function") ? stripTags((charInput && charInput.name) || "") : String((charInput && charInput.name) || "").replace(/<[^>]*>/g, "").trim();
var answers = (charInput && (charInput.answers || charInput.soulAnswers)) || null;
var echoCard = (charInput && charInput.echoCard && typeof echoCardById === "function")
  ? echoCardById(charInput.echoCard)
  : (typeof drawEchoCard === "function" ? drawEchoCard(answers, RNG) : { id:"missed_call", name:"未接來電", quote:"", desc:"" });
var crossing = (charInput && charInput.crossing && typeof crossingById === "function")
  ? crossingById(charInput.crossing)
  : (typeof CROSSING_ORIGINS !== "undefined" ? RNG.pick(CROSSING_ORIGINS) : { id:"sleep_phone", name:"睡夢中醒來", item:"沒訊號的手機", opening:"" });
var ch = {
  name: rawName || defaultName,
  bg: (charInput && charInput.bg && tavern) ? charInput.bg : (ident.name + "（" + (gender === "f" ? "女" : "男") + "）· 技能〈" + (ident.skill ? ident.skill.name : "") + "〉"),
  avatar: ident.id,
  gender: gender,
  traits: ident.skill ? [{ name:ident.skill.name, attr:echoCard.attr || "感", desc:ident.skill.desc }] : [],
  weakness: RNG.pick(GENERIC_WEAKNESSES),
  stats: (devRun && charInput && charInput.alloc) ? Object.assign({}, charInput.alloc) : Object.assign({}, ident.stats),
  cheat: false,
  bgCut: false,
  gold: ident.gold || 30
};
/* 眾魂之座：綁定旅人檔案。新增旅人或尚無檔案時建檔；
   已有成長（等級/技能）的旅人沿用屬性、特質、等級經驗與技能。 */
var meta = devRun ? null : loadMeta();
var profile = null;
if (devRun){
  profile = travelerFromSave({ charName:ch.name, charBg:ch.bg, identity:ch.avatar, gender:gender,
    echoCard:echoCard.id, crossing:crossing.id, stats:ch.stats, traits:ch.traits, weakness:ch.weakness, level:1, xp:0, skills:[] });
  profile.id = DEV_TRAVELER_ID;
} else if (opts.newTraveler && meta.travelers.length < 3){
  profile = travelerFromSave({ charName:ch.name, charBg:ch.bg, identity:ch.avatar, gender:gender,
    echoCard:echoCard.id, crossing:crossing.id, stats:ch.stats, traits:ch.traits, weakness:ch.weakness, level:1, xp:0, skills:[] });
  meta.travelers.push(profile);
} else {
  profile = activeTraveler(meta);
  if (!profile){
    profile = travelerFromSave({ charName:ch.name, charBg:ch.bg, identity:ch.avatar, gender:gender,
      echoCard:echoCard.id, crossing:crossing.id, stats:ch.stats, traits:ch.traits, weakness:ch.weakness, level:1, xp:0, skills:[] });
    meta.travelers.push(profile);
  }
}
if (!devRun) meta.activeId = profile.id;
var grown = !!(profile.grown || profile.level > 1 || (profile.skills && profile.skills.length));
if (grown && tavern){
  ch.name = profile.name; ch.bg = profile.bg; ch.avatar = profile.avatar;
  ch.stats = Object.assign({}, profile.stats);
  ch.traits = JSON.parse(JSON.stringify(profile.traits || ch.traits));
  if (profile.weakness) ch.weakness = Object.assign({}, profile.weakness);
  if (profile.talent) TALENTS.forEach(function(t){ if (t.id === profile.talent) talent = t; });
} else {
  if (grown){
    /* 主線保留旅人等級與已學記憶烙印，其餘依本次身分與回響卡出發 */
    if (profile.talent) TALENTS.forEach(function(t){ if (t.id === profile.talent) talent = t; });
  }
  profile.name = ch.name; profile.bg = ch.bg; profile.avatar = ch.avatar; profile.gender = gender;
  profile.echoCard = echoCard.id; profile.crossing = crossing.id;
  profile.stats = Object.assign({}, ch.stats);
  profile.traits = JSON.parse(JSON.stringify(ch.traits));
  profile.weakness = Object.assign({}, ch.weakness);
}
if (!devRun) saveMeta(meta);
var startLevel = grown ? (profile.level || 1) : 1;
var startXp = grown ? (profile.xp || 0) : 0;
var startSkills = grown ? JSON.parse(JSON.stringify(profile.skills || [])) : [];
startSkills.forEach(function(sk){ sk.uses = sk.maxUses || sk.uses || 1; sk.cdUntil = 0; });
var maxHp = 100 + (talent.id === "tough" && tavern ? 20 : 0);
var maxMind = 100 + (echoCard.maxMindBonus || 0);
var prev = null;
try { prev = JSON.parse(StorageAdapter.get(PREV_KEY) || "null");} catch(e){ prev = null;}
var startInv = tavern
  ? ["藥水", "星塵粉", "命運骰子"].concat(ident.item && ITEMS[ident.item] ? [ident.item] : [])
  : ["醫療繃帶", "熱薑茶", "幸運硬幣"];
if (!tavern){
  if (ident.item && ITEMS[ident.item] && startInv.indexOf(ident.item) < 0) startInv.push(ident.item);
  if (crossing.item && ITEMS[crossing.item] && startInv.indexOf(crossing.item) < 0) startInv.push(crossing.item);
}
S = {
version:5, seed:seedStr, rngState:0, runId:newClientRunId(),
mode:tavern ? "tavern" : "main", quest:tavern ? quest.id : null, questWins:0,
travelerId:profile.id,
identity:ch.avatar, gender:gender, charName:ch.name, charBg:ch.bg, traits:ch.traits, weakness:ch.weakness, bgCheat:ch.cheat, bgCut:!!ch.bgCut,
identitySkill:ident.skill ? Object.assign({}, ident.skill) : null,
echoCard:echoCard.id, crossing:crossing.id, soulAnswers:answers,
talent:talent.id, anomaly:anomaly.id,
stats:ch.stats,
regions:regions, schedule:schedule,
regionIdx:0, eventInRegion:0, schedIdx:0, regionCounts:tavern ? [6] : [5,5,6], guardianRetryTotal:0, guessWrongTotal:0, guardianIntro:false, guardianFails:0,
phase:tavern ? "event" : "summon", turnsUsed:0, hp:maxHp, maxHp:maxHp, mind:maxMind, maxMind:maxMind,
gold:ch.gold, sup:1, shards:0, bond:0,
reactions:{ face:0, letgo:0, evade:0, immerse:0, rewrite:0, mend:0 },
nightmareMemory:{ who:"", place:"", obj:"", details:[], answered:0, foggy:0 },
ferryVisits:0, ferryAnomaliesShown:[],
echoCardUsed:{ shieldUsed:false, talkRerollUsed:false, warnedRegions:{} },
lastFailAttr:null, useMemoryAdvantage:false, paintedClues:[],
level:startLevel, xp:startXp, pendingLevels:0, levelUpOpen:false, levelOptions:null,
skills:startSkills, pendingSkill:0, skillLearnOpen:false, skillOptions:null, armedSkill:null, _skillVerdict:null,
inventory:startInv, rerollArmed:false,
attitudes:{ jianglai:0, xiaoman:0, lin:0 }, metNpc:{ jianglai:false, xiaoman:false, lin:false },
clues:{}, regionClues:[], regionHazyClues:{}, regionRelicFails:{}, hotspotsDone:{}, echoes:[], bonusNext:{ all:0, byAttr:{}},
current:null, pendingNext:null, busy:false, awaiting:false, echoFailed:false, clueRetryFails:0, retreatedShards:0, _stageMode:null, _stageOutcome:null, _bubbleSuppress:false,
_pendingEchoes:[], _usedItems:[], _itemRefIdx:0, _bgRefDone:false, _checkPreview:null,
_lastScene:null, _travelFrom:null, _echoRefKey:null, _npcLineCount:{}, _askCount:0, _cheatCount:0, _traitTailTurn:0, _woundLineTurn:0,
story:[], log:[], keyChoices:[], prevRun:prev, ending:null
};
if (devRun) S.devDirty = true;
/* 封存之匣取出／恩賜天平換得的開局道具，在此帶入並消耗佇列 */
var queueItems = devRun ? [] : meta.queue.slice();
if (queueItems.length && !questCore){
  meta.queue = [];
  saveMeta(meta);
  addOpeningItems(S, queueItems);
}
S.log.push({ turn:0, type:"summon", character:{ name:ch.name, bg:ch.bg, traits:ch.traits, weakness:ch.weakness, stats:ch.stats, avatar:ident.id, gender:gender, startItem:ident.item, crossingItem:crossing.item, startGold:S.gold },
echoCard:echoCard.name, crossing:crossing.name, talent:talent.name, anomaly:anomaly.name, regions:regions.map(regionName), seed:seedStr,
mode:S.mode, quest:S.quest, travelerId:S.travelerId,
queue:questCore ? [] : queueItems.map(function(q){ return q.name; })});
if (tavern){
  if (questCore){
    QuestActions.init(S);
    if (queueItems.length) S.questRun.openingCarry = queueItems;
  }
  pushStory("h", quest.title);
  pushStory("n", questCore ? quest.desc : quest.desc + "你接下委託——" + S.charName + "，Lv." + S.level +
    "，天賦「" + talent.name + "」，今晚的霧帶著「" + anomaly.name + "」的氣息。約六幕，把事情辦完，酒館的燈還亮著等你回來結算。");
  if (queueItems.length && !questCore)
    pushStory("n", "出發前，你把封存與恩賜換得的東西清點了一遍：" +
      queueItems.map(function(q){ return q.name; }).join("、") + "，都帶在身上了。");
  lastStageKey = ""; lastStageBaseKey = "";
  preloadArt();
  if (questCore) return QuestActions.begin();
  saveGame();
  return;
}
pushStory("h", "入霧");
pushStory("n", wovenOpening());
if (queueItems.length)
  pushStory("n", "你低頭摸了摸口袋——從封存之匣與恩賜天平帶來的隨身物件都在：" +
    queueItems.map(function(q){ return q.name; }).join("、") + "。這一趟不是空手來的。");
if (prev) pushStory("n", "白霧裡似乎閃過上一位旅人「" + prev.identity + "」留下的氣息——那趟旅程止步於「" + prev.ending + "」。而這一次，輪到你走這片霧。");
lastStageKey = "";
if (devRun) return;
showSummonReveal();
}

function pushStory(k, t, extra){
  var e = { k:k, t:t };
  if (extra) Object.assign(e, extra);
  S.story.push(e);
  return e;
}


/* ============================================================
   主神大廳版新增系統（規則引擎原型；正式版介面預留）
   - LogicJudge：關鍵詞推理判斷。正式版換 LLM 語意判斷，
     輸入玩家原句與事件上下文，回傳相同 { pass, reason }。
   - SkillEvaluator：關鍵詞＋強度詞評分、對照技能庫上下限。
     正式版換 LLM 評估，回傳相同裁定結構。不得宣稱已串真 LLM。
   ============================================================ */
var CODEX_KEY = "huixiang_codex_v1";

function loadCodex(){
  try { var c = JSON.parse(StorageAdapter.get(CODEX_KEY) || "null"); if (c && c.endings) return c; } catch(e){}
  return { endings:{}, npcs:{}, guardians:{}, regions:{}, runs:0, bestScore:0, bestGrade:"" };
}

function saveCodex(c){
  if (typeof S !== "undefined" && S && S.devDirty) return; /* dev 局不寫正式圖鑑 */
  try { StorageAdapter.set(CODEX_KEY, JSON.stringify(c)); } catch(e){}
}

function codexUnlock(cat, id){
  if (typeof S !== "undefined" && S && S.devDirty) return false; /* dev 局不解鎖正式圖鑑 */
  var c = loadCodex();
  if (!c[cat][id]){ c[cat][id] = true; saveCodex(c); return true; }
  return false;
}

function codexProgress(c){
  c = c || loadCodex();
  var cats = [["endings", Object.keys(ENDINGS).length], ["npcs", Object.keys(NPCS).length],
              ["guardians", REGIONS.length], ["regions", REGIONS.length]];
  var got = 0, total = 0;
  cats.forEach(function(x){ total += x[1]; got += Object.keys(c[x[0]]).length; });
  return { got:got, total:total };
}

/* ---------- 通關評分 ---------- */
function computeScore(type){
  var attSum = Object.keys(NPCS).reduce(function(a,id){ return a + (S.attitudes[id] || 0); }, 0);
  var endBase = { "true-wake":360, "true-dream":320, "face":280, "mend":280, "letgo":240, "immerse":200, "rewrite":180, "evade":100,
                  "early-settle":140, "early-accident":60, "lost-hp":50, "lost-mind":50, "lost-time":50,
                  "stay":200, "return-memory":260, "return-calm":220 }[type] || 100;
  var mindVal = S.mind != null ? Math.max(0, S.mind) : 0;
  var parts = [
    ["已渡過地區之魘", S.shards * 240], ["結局", endBase],
    ["剩餘體力 " + Math.max(0, S.hp) + "×2", Math.max(0, S.hp) * 2],
    ["剩餘心神 " + mindVal, mindVal],
    ["牽絆 " + S.bond + "×30", S.bond * 30],
    ["回響 " + S.echoes.length + "×15", S.echoes.length * 15], ["等級 " + S.level + "×40", S.level * 40],
    ["霧中人物好感合計 " + (attSum >= 0 ? "+" : "") + attSum + "×10", attSum * 10],
    ["地區遺憾線索 " + S.regionClues.length + "×15", S.regionClues.length * 15],
    ["夢魘線索", (S.clues && (S.clues.echo || S.clues.ledger)) ? 60 : 0],
    ["記憶烙印 " + (S.skills ? S.skills.length : 0) + "×25", (S.skills ? S.skills.length : 0) * 25],
    ["頭目重試 " + (S.guardianRetryTotal || 0) + "×-40", -((S.guardianRetryTotal || 0) * 40)],
    ["看穿猜錯 " + (S.guessWrongTotal || 0) + "×-30", -((S.guessWrongTotal || 0) * 30)]
  ];
  if (S.bloodPacts) parts.push(["硬扛代價 " + S.bloodPacts + "×-120", -(S.bloodPacts * 120)]);
  var total = parts.reduce(function(a,x){ return a + x[1]; }, 0);
  var grade = total >= 1750 ? "S" : (total >= 1450 ? "A" : (total >= 1100 ? "B" : "C"));
  return { total:total, grade:grade, parts:parts };
}

/* ---------- 圖鑑擴充：道具、霧中之魘、路上的事（解鎖後才顯示名字） ---------- */
var CODEX_EXTRA_CATS = ["items", "foes", "sides"];

function codexNorm(c){
  CODEX_EXTRA_CATS.forEach(function(k){ if (!c[k] || typeof c[k] !== "object") c[k] = {}; });
  if (c.npcs && typeof c.npcs === "object"){
    var nm = { nova:"jianglai", rim:"xiaoman", kain:"lin" };
    Object.keys(nm).forEach(function(k){ if (c.npcs[k]){ c.npcs[nm[k]] = true; delete c.npcs[k]; } });
  }
  return c;
}

function codexItemList(){ return Object.keys(ITEMS).filter(function(n){ return !ITEMS[n].legacy; }); }

function codexFoeList(){
  return REGIONS.map(function(r){ return { id:"cr_" + r.id, name:r.creature, desc:r.name + "的魘", art:monsterArt(r.id) }; })
    .concat(CODEX_FOE_SKELS.filter(function(id){ return skelById(id); }).map(function(id){
      return { id:id, name:CODEX_FOE_NAME[id] || skelById(id).name, desc:skelById(id).name, art:propArt(EVENT_ACTOR[id] || "traveler") };
    }));
}

function codexSideList(){
  return SKELETONS.filter(function(sk){
    var k = kindOf(sk.id);
    return k && k !== "fight" && k !== "act" && !SUPPLY_SKELS[sk.id] && !sk.quest;
  }).map(function(sk){
    var reg = null;
    if (sk.region) REGIONS.forEach(function(r){ if (r.id === sk.region) reg = r.name; });
    return { id:sk.id, name:sk.name, desc:(KIND_NAME[kindOf(sk.id)] || "路上") + (reg ? " · " + reg : "") + (sk.chain ? " · 後續" : ""),
      art:propArt(EVENT_ACTOR[sk.id] || "traveler", sk.region) };
  });
}

function codexSeeItems(){
  if (!S || !S.inventory) return;
  var c = loadCodex(), changed = false;
  S.inventory.forEach(function(n){ if (ITEMS[n] && !c.items[n]){ c.items[n] = true; changed = true; } });
  if (changed) saveCodex(c);
}

function codexSeeCheck(e){
  if (!e || !e.skel) return;
  var k = kindOf(e.skel);
  if (e.skel === "ambush") codexUnlock("foes", "cr_" + e.region);
  else if (k === "fight"){ if (CODEX_FOE_SKELS.indexOf(e.skel) >= 0) codexUnlock("foes", e.skel); }
  else if (k && k !== "act" && !SUPPLY_SKELS[e.skel]) codexUnlock("sides", e.skel);
}

/* ---------- 通關紀錄插座 ----------
 * buildRunRecord(S)：把一輪收斂成乾淨紀錄（拿掉肥大除錯欄位），含去重鍵 clientRunId。
 * onRunEnded(record)：結局結算完成時的唯一掛鉤（主試煉、酒館委託、找貓）。
 *   一律保存最後一筆於記憶體供開發者模式檢視；devDirty 局只進記憶體，
 *   不寫 huixiang_runs_v1、不上傳；正式局寫入旅途史冊（同 clientRunId 只記一次），
 *   已登入時交給 CloudSync 上傳（失敗不影響本機）。 */
var lastRunRecord = null;
function buildRunRecord(state){
  var st = state || (typeof S !== "undefined" ? S : null);
  if (!st) return null;
  return {
    clientRunId: st.runId || (st.questRun && st.questRun.runId) || legacyRunId(st),
    game: "回響大陸",
    version: (typeof GAME_VERSION !== "undefined" ? GAME_VERSION : null),
    seed: st.seed || null,
    mode: st.mode || "main",
    quest: st.quest || null,
    character: {
      name: st.charName || null, bg: st.charBg || null,
      identity: st.identity || null, traits: (st.traits || []).slice(),
      weakness: st.weakness || null, level: st.level || 1
    },
    talent: st.talent || null,
    anomaly: st.anomaly || null,
    route: (st.regions || []).slice(),
    ending: st.ending || null,
    shards: st.shards || 0,
    bond: st.bond || 0,
    turnsUsed: st.turnsUsed || 0,
    score: st.score ? { total: st.score.total, grade: st.score.grade } : null,
    echoes: (st.echoes || []).map(function(e){
      return { type: e.type, text: e.text, region: e.region, turn: e.turn };
    }),
    keyChoices: (st.keyChoices || []).slice(),
    party: (st.party || []).map(function(p){ return p.id; }),
    devDirty: !!st.devDirty,
    endedAt: new Date().toISOString()
  };
}
function onRunEnded(record){
  lastRunRecord = record || null;
  if (!record) return lastRunRecord;
  if (record.devDirty === true){
    if (typeof RunHistory !== "undefined" && RunHistory) RunHistory.pushDev(record);
    return lastRunRecord;
  }
  var res = (typeof RunHistory !== "undefined" && RunHistory) ? RunHistory.add(record) : null;
  if (res && res.added && typeof CloudSync !== "undefined" && CloudSync && typeof CloudSync.afterRunEnded === "function"){
    try { CloudSync.afterRunEnded(record); } catch (e){}
  }
  return lastRunRecord;
}
export { buildRunRecord, onRunEnded, syncTravelerFromRun, newClientRunId, legacyRunId };
