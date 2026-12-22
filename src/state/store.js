/* 狀態層：當局 S、meta、codex 與 buildRunRecord／onRunEnded 插座。 */

/* ================= 引擎 ================= */
var SAVE_KEY = "huixiang_save_v2";

var PREV_KEY = "huixiang_prev_v1";

var S = null;

var RNG = null;

/* ---------- 這一幕變更日誌 ---------- */
function snapshotState(){
  return { hp:S.hp, gold:S.gold, sup:S.sup, bond:S.bond, shards:S.shards,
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
  return { id:"t" + Date.now().toString(36) + Math.floor(Math.random() * 999),
    name:sv.charName || "無名旅人", bg:sv.charBg || "一個普通人，醒來就在這裡",
    avatar:sv.identity || "student",
    stats:sv.stats || { "力":11, "敏":11, "智":12, "魅":11, "感":11 },
    traits:sv.traits || [], weakness:sv.weakness || { name:"怕黑", attr:"感", desc:"黑暗裡的聲音，總是比實際大聲。" },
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
  t.name = S.charName; t.bg = S.charBg; t.avatar = S.identity;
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
var ch = parseCharacter(
(charInput && charInput.name) || "無名旅人",
(charInput && charInput.bg) || "一個普通人，醒來就在這裡",
(charInput && charInput.avatar) || "student",
charInput && charInput.alloc);
/* 眾魂之座：綁定旅人檔案。新增旅人或尚無檔案時建檔；
   已有成長（等級/技能）的旅人沿用屬性、特質、等級經驗與技能。 */
var meta = devRun ? null : loadMeta();
var profile = null;
if (devRun){
  profile = travelerFromSave({ charName:ch.name, charBg:ch.bg, identity:ch.avatar,
    stats:ch.stats, traits:ch.traits, weakness:ch.weakness, level:1, xp:0, skills:[] });
  profile.id = DEV_TRAVELER_ID;
} else if (opts.newTraveler && meta.travelers.length < 3){
  profile = travelerFromSave({ charName:ch.name, charBg:ch.bg, identity:ch.avatar,
    stats:ch.stats, traits:ch.traits, weakness:ch.weakness, level:1, xp:0, skills:[] });
  meta.travelers.push(profile);
} else {
  profile = activeTraveler(meta);
  if (!profile){
    profile = travelerFromSave({ charName:ch.name, charBg:ch.bg, identity:ch.avatar,
      stats:ch.stats, traits:ch.traits, weakness:ch.weakness, level:1, xp:0, skills:[] });
    meta.travelers.push(profile);
  }
}
if (!devRun) meta.activeId = profile.id;
var grown = !!(profile.grown || profile.level > 1 || (profile.skills && profile.skills.length));
if (grown){
  ch.name = profile.name; ch.bg = profile.bg; ch.avatar = profile.avatar;
  ch.stats = Object.assign({}, profile.stats);
  ch.traits = JSON.parse(JSON.stringify(profile.traits || ch.traits));
  if (profile.weakness) ch.weakness = Object.assign({}, profile.weakness);
  if (profile.talent) TALENTS.forEach(function(t){ if (t.id === profile.talent) talent = t; });
} else {
  profile.name = ch.name; profile.bg = ch.bg; profile.avatar = ch.avatar;
  profile.stats = Object.assign({}, ch.stats);
  profile.traits = JSON.parse(JSON.stringify(ch.traits));
  profile.weakness = Object.assign({}, ch.weakness);
}
if (!devRun) saveMeta(meta);
var startLevel = grown ? (profile.level || 1) : 1;
var startXp = grown ? (profile.xp || 0) : 0;
var startSkills = grown ? JSON.parse(JSON.stringify(profile.skills || [])) : [];
startSkills.forEach(function(sk){
  var stage = sk.authority ? customStage(sk.authority, startLevel) : null;
  if (stage) {
    sk.spent = 0;
    sk.maxUses = stage.uses;
    sk.cooldown = stage.cooldown;
  }
  sk.uses = sk.maxUses || sk.uses || 1;
  sk.cdUntil = 0;
});
var maxHp = 100 + (talent.id === "tough"? 20: 0);
var ident = IDENTITIES[0];
IDENTITIES.forEach(function(it){ if (it.id === ch.avatar) ident = it; });
var prev = null;
try { prev = JSON.parse(StorageAdapter.get(PREV_KEY) || "null");} catch(e){ prev = null;}
S = {
version:4, seed:seedStr, rngState:0, runId:newClientRunId(),
mode:tavern ? "tavern" : "main", quest:tavern ? quest.id : null, questWins:0,
travelerId:profile.id,
identity:ch.avatar, charName:ch.name, charBg:ch.bg, traits:ch.traits, weakness:ch.weakness, bgCheat:ch.cheat, bgCut:!!ch.bgCut,
talent:talent.id, anomaly:anomaly.id,
stats:ch.stats,
regions:regions, schedule:schedule,
regionIdx:0, eventInRegion:0, schedIdx:0, regionCounts:tavern ? [6] : [6,5,5], guardianRetryTotal:0, guessWrongTotal:0, guardianIntro:false, guardianFails:0,
phase:tavern ? "event" : "summon", turnsUsed:0, hp:maxHp, maxHp:maxHp,
gold:ch.gold + Math.max(0, (ident.gold || 30) - 30), sup:1, shards:0, bond:0,
level:startLevel, xp:startXp, pendingLevels:0, levelUpOpen:false, levelOptions:null,
skills:startSkills, pendingSkill:0, skillLearnOpen:false, skillOptions:null, armedSkill:null, _skillVerdict:null,
inventory:["藥水", "星塵粉", "命運骰子"].concat(ident.item && ITEMS[ident.item] ? [ident.item] : []), rerollArmed:false,
attitudes:{ nova:0, rim:0, kain:0}, metNpc:{ nova:false, rim:false, kain:false},
clues:{}, regionClues:[], echoes:[], bonusNext:{ all:0, byAttr:{}},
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
S.log.push({ turn:0, type:"summon", character:{ name:ch.name, bg:ch.bg, traits:ch.traits, weakness:ch.weakness, stats:ch.stats, avatar:ident.id, startItem:ident.item, startGold:S.gold },
talent:talent.name, anomaly:anomaly.name, regions:regions.map(regionName), seed:seedStr,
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
pushStory("h", "召喚");
pushStory("n", wovenOpening());
if (queueItems.length)
  pushStory("n", "霧散開時，你摸了摸背包——封存之匣與恩賜天平備下的東西都在：" +
    queueItems.map(function(q){ return q.name; }).join("、") + "。這一趟，你不是空手來的。");
if (ch.cheat) pushStory("n", "主神的聲音冷冷落下：「誇口我收下了。在這裡，沒有人無敵——你得靠自己的腳走完。」");
if (ch.bgCut) pushStory("n", "命運之書翻動時，你寫下的幾句話被墨跡吞掉了。書只記旅人自己的來歷，不聽任何人的差遣。");
if (prev) pushStory("n", "霧裡有個灰袍人影多看了你一眼。上一位旅人「" + prev.identity + "」走到「" + prev.ending + "」那一步就停下了；諾瓦還記得那張臉，也會看著你怎麼走。");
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
  var attSum = Object.keys(NPCS).reduce(function(a,id){ return a + S.attitudes[id]; }, 0);
  var endBase = { "stay":300, "return-memory":250, "return-calm":200, "lost-hp":50, "lost-time":50 }[type] || 0;
  var parts = [
    ["歸還碎片", S.shards * 250], ["結局", endBase],
    ["剩餘 HP " + Math.max(0, S.hp) + "×2", Math.max(0, S.hp) * 2], ["交情 " + S.bond + "×30", S.bond * 30],
    ["霧記下的話 " + S.echoes.length + "×15", S.echoes.length * 15], ["等級 " + S.level + "×40", S.level * 40],
    ["霧中之人的好感合計 " + (attSum >= 0 ? "+" : "") + attSum + "×10", attSum * 10], ["區域線索 " + S.regionClues.length + "×10", S.regionClues.length * 10],
    ["諾瓦的話", S.clues && S.clues.echo ? 60 : 0],
    ["技能權柄 " + (S.skills ? S.skills.length : 0) + "×25", (S.skills ? S.skills.length : 0) * 25],
    ["守護者重試 " + (S.guardianRetryTotal || 0) + "×-40", -((S.guardianRetryTotal || 0) * 40)],
    ["推理猜錯 " + (S.guessWrongTotal || 0) + "×-30", -((S.guessWrongTotal || 0) * 30)]
  ];
  if (S.bloodPacts) parts.push(["以血換門 " + S.bloodPacts + "×-150", -(S.bloodPacts * 150)]);
  var total = parts.reduce(function(a,x){ return a + x[1]; }, 0);
  var grade = total >= 1750 ? "S" : (total >= 1450 ? "A" : (total >= 1100 ? "B" : "C"));
  return { total:total, grade:grade, parts:parts };
}

/* ---------- 圖鑑擴充：道具、霧中之敵、路上的事（解鎖後才顯示名字） ---------- */
var CODEX_EXTRA_CATS = ["items", "foes", "sides"];

function codexNorm(c){
  CODEX_EXTRA_CATS.forEach(function(k){ if (!c[k] || typeof c[k] !== "object") c[k] = {}; });
  return c;
}

function codexItemList(){ return Object.keys(ITEMS).filter(function(n){ return n !== "鼓脹的錢袋"; }); }

function codexFoeList(){
  return REGIONS.map(function(r){ return { id:"cr_" + r.id, name:r.creature, desc:r.name + "的魔物", art:monsterArt(r.id) }; })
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
