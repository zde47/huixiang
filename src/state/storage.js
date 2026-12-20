/* 存檔層：StorageAdapter 插座（localStorage 實作、舊檔相容）。
 * 所有持久化讀寫都經 StorageAdapter／SessionAdapter，下一階段換雲端
 * 只需替換 backend，不動呼叫端。Node 環境（單元測試）自動退記憶體後備。
 * 鍵名相容既有存檔：huixiang_save_v2、huixiang_meta_v1、huixiang_codex_v1、
 * huixiang_prev_v1；session 鍵：huixiang_byok_v1、huixiang_byok_verified_v1、
 * huixiang_teller_off_v1（金鑰只存 session，不進 localStorage）。 */
function makeStorageAdapter(kind){
  var memory = {};
  function backend(){
    try {
      var b = (kind === "session")
        ? (typeof sessionStorage !== "undefined" ? sessionStorage : null)
        : (typeof localStorage !== "undefined" ? localStorage : null);
      return b;
    } catch (e){ return null; }
  }
  return {
    get: function(key){
      var b = backend();
      if (b) return b.getItem(key);
      return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
    },
    set: function(key, value){
      var b = backend();
      if (b){ b.setItem(key, value); return; }
      memory[key] = String(value);
    },
    remove: function(key){
      var b = backend();
      if (b){ b.removeItem(key); return; }
      delete memory[key];
    },
    getJSON: function(key, fallback){
      try {
        var raw = this.get(key);
        return raw ? JSON.parse(raw) : (fallback === undefined ? null : fallback);
      } catch (e){ return fallback === undefined ? null : fallback; }
    },
    setJSON: function(key, value){ this.set(key, JSON.stringify(value)); }
  };
}
var StorageAdapter = makeStorageAdapter("local");
var SessionAdapter = makeStorageAdapter("session");
export { StorageAdapter, SessionAdapter, makeStorageAdapter };



/* ---------- 存檔 ---------- */

function saveGame(){
  if (!S || S.phase === "ended") return;
  if (S.devDirty) return; /* dev 修改過的局不污染正式存檔 */
  if (QuestActions.active(S)) return QuestActions.saveShared();
  syncTravelerFromRun();
  try {
    S.rngState = RNG.state();
    var copy = Object.assign({}, S, { busy:false });
    StorageAdapter.set(SAVE_KEY, JSON.stringify(copy));
  } catch(e){
    if (!window._saveFailToasted){
      window._saveFailToasted = true;
      try { toast("存檔失敗（瀏覽器儲存空間不足或被封鎖），這一輪可能無法續玩。"); } catch(_e){}
    }
  }
}


/* 公開管線（唯一定義）：loadGameCore → GuardStages 後處理
 * （清除冪等鍵）。story 存檔重建 hook 整合時插入 Core 與
 * GuardStages 之間。 */
function loadGame(){
  var r = (typeof HookPipeline !== "undefined")
    ? HookPipeline.around("loadGame", loadGameCore, this, arguments)
    : loadGameCore();
  if (typeof GuardStages !== "undefined" && GuardStages) r = GuardStages.loadGamePost(r);
  return r;
}
function migrateLegacyNpcId(id){
  var map = { nova:"jianglai", rim:"xiaoman", kain:"lin" };
  return (id && map[id]) ? map[id] : id;
}
function migrateLegacyNpcKeyedObj(obj, mergeFn){
  if (!obj || typeof obj !== "object") return obj;
  var map = { nova:"jianglai", rim:"xiaoman", kain:"lin" };
  Object.keys(map).forEach(function(oldId){
    if (!Object.prototype.hasOwnProperty.call(obj, oldId)) return;
    var newId = map[oldId];
    obj[newId] = mergeFn(obj[newId], obj[oldId]);
    delete obj[oldId];
  });
  return obj;
}
function migrateLegacySaveState(st){
  if (!st || typeof st !== "object") return st;
  var legacyAvatar = {
    knight:"office", mage:"student", merchant:"clerk", swordswoman:"courier",
    apothecary:"nurse", bard:"painter", rogue:"freelancer", priestess:"nurse",
    smith:"courier", hunter:"courier", masked:"freelancer"
  };
  if (typeof IDENTITIES !== "undefined" && Array.isArray(IDENTITIES)){
    var validId = IDENTITIES.some(function(x){ return x.id === st.identity; });
    if (!validId) st.identity = legacyAvatar[st.identity] || "student";
    if (!st.identitySkill && typeof identityById === "function"){
      var idObj = identityById(st.identity);
      if (idObj && idObj.skill) st.identitySkill = Object.assign({}, idObj.skill);
    }
  }
  st.attitudes = migrateLegacyNpcKeyedObj(st.attitudes || {}, function(cur, old){ return cur != null ? cur : (old || 0); });
  ["jianglai","xiaoman","lin"].forEach(function(k){ if (st.attitudes[k] == null) st.attitudes[k] = 0; });
  st.metNpc = migrateLegacyNpcKeyedObj(st.metNpc || {}, function(cur, old){ return !!(cur || old); });
  ["jianglai","xiaoman","lin"].forEach(function(k){ if (st.metNpc[k] == null) st.metNpc[k] = false; });
  if (st.npcMem) migrateLegacyNpcKeyedObj(st.npcMem, function(cur, old){
    if (Array.isArray(cur) && Array.isArray(old)) return cur.concat(old);
    return cur || old;
  });
  if (st._npcLineCount) migrateLegacyNpcKeyedObj(st._npcLineCount, function(cur, old){ return (cur || 0) + (old || 0); });
  if (st._npcAskCount) migrateLegacyNpcKeyedObj(st._npcAskCount, function(cur, old){ return (cur || 0) + (old || 0); });
  if (Array.isArray(st.schedule)){
    st.schedule.forEach(function(e){
      if (e && e.npc) e.npc = migrateLegacyNpcId(e.npc);
    });
  }
  if (st.current){
    if (st.current.npcId) st.current.npcId = migrateLegacyNpcId(st.current.npcId);
    if (st.current.npc) st.current.npc = migrateLegacyNpcId(st.current.npc);
    if (typeof NPCS !== "undefined"){
      if (st.current.npcId && !NPCS[st.current.npcId]) st.current.npcId = null;
      if (st.current.npc && !NPCS[st.current.npc]) st.current.npc = null;
    }
    if (st.current.skel && st.current.skel.id && typeof skelById === "function"){
      var freshSk = skelById(st.current.skel.id);
      if (freshSk) st.current.skel = freshSk;
    }
    if (st.current.region && st.current.region.id && typeof REGIONS !== "undefined"){
      var freshR = REGIONS.filter(function(r){ return r.id === st.current.region.id; })[0];
      if (freshR) st.current.region = freshR;
    }
  }
  if (Array.isArray(st.echoes)) st.echoes.forEach(function(e){ if (e && e.npc) e.npc = migrateLegacyNpcId(e.npc); });
  if (Array.isArray(st.log)) st.log.forEach(function(e){
    if (e && e.npc) e.npc = migrateLegacyNpcId(e.npc);
    if (e && e.npcId) e.npcId = migrateLegacyNpcId(e.npcId);
  });
  if (st._pendingResolution && st._pendingResolution.npcId)
    st._pendingResolution.npcId = migrateLegacyNpcId(st._pendingResolution.npcId);
  if (st._lastScene && st._lastScene.npcId)
    st._lastScene.npcId = migrateLegacyNpcId(st._lastScene.npcId);
  return st;
}

function loadGameCore(){
  try {
    var raw = StorageAdapter.get(SAVE_KEY);
    if (!raw) return false;
    var state = JSON.parse(raw);
    if (!state || [2,3,4,5].indexOf(state.version) < 0) return false;
    if (state.questRun) return QuestActions.restore(state, raw);
    S = state;
    try { scrubMemory(S); } catch (_e){}
    if (S.version === 2){
      /* 舊版 12 事件存檔遷移：補滿 16 事件 */
      var pad = ["ambush","campfire","merchant","traveler","trap","crossroad"];
      var pi = 0;
      while (S.schedule.length < 16) S.schedule.push({ skel:pad[pi++ % pad.length], affix:null, npc:pad[(pi-1)%pad.length] === "merchant" ? "lin" : null });
      S.version = 5;
    }
    S.version = 5;
    migrateLegacySaveState(S);
    if (!S.runId) S.runId = newClientRunId(); /* Phase 2：舊存檔補通關紀錄去重鍵，下次存檔寫回 */
    S.mode = S.mode || "main";
    S.quest = S.quest || null;
    S.questWins = S.questWins || 0;
    if (S.mind == null) S.mind = S.maxMind || 100;
    if (S.maxMind == null) S.maxMind = 100;
    if (!S.echoCard) S.echoCard = "missed_call";
    if (!S.crossing) S.crossing = "sleep_phone";
    if (!S.gender) S.gender = "m";
    if (!S.reactions) S.reactions = { face:0, letgo:0, evade:0, immerse:0, rewrite:0, mend:0 };
    if (!S.nightmareMemory) S.nightmareMemory = { who:"", place:"", obj:"", details:[], answered:0, foggy:0 };
    if (S.ferryVisits == null) S.ferryVisits = 0;
    if (!S.ferryAnomaliesShown) S.ferryAnomaliesShown = [];
    if (!S.echoCardUsed) S.echoCardUsed = { shieldUsed:false, talkRerollUsed:false, warnedRegions:{} };
    if (!S.paintedClues) S.paintedClues = [];
    if (!S.regionHazyClues) S.regionHazyClues = {};
    if (!S.regionRelicFails) S.regionRelicFails = {};
    if (!S.hotspotsDone) S.hotspotsDone = {};
    if (!S.attitudes) S.attitudes = { jianglai:0, xiaoman:0, lin:0 };
    ["jianglai","xiaoman","lin"].forEach(function(k){ if (S.attitudes[k] == null) S.attitudes[k] = 0; });
    if (!S.metNpc) S.metNpc = { jianglai:false, xiaoman:false, lin:false };
    if (!S.travelerId){
      var migMeta = loadMeta(), migT = activeTraveler(migMeta);
      if (migT) S.travelerId = migT.id;
    }
    S.skills = S.skills || [];
    /* 舊存檔：旅途中未領的技能改到「記憶烙印」領（份數由等級推算） */
    S.pendingSkill = 0;
    S.skillLearnOpen = false;
    S.skillOptions = null; S._skillVerdict = null;
    S.armedSkill = (S.armedSkill == null ? null : S.armedSkill);
    S._packSel = null;
    S.echoFailed = !!S.echoFailed;
    S.clueRetryFails = S.clueRetryFails || 0;
    S.retreatedShards = S.retreatedShards || 0;
    S._stageMode = null; S._stageOutcome = null; S._bubbleSuppress = false;
    RNG = makeRng(S.seed);
    RNG.setState(S.rngState || hashSeed(S.seed));
    S.busy = false;
    S._rerollPending = false;
    S._pendingEchoes = S._pendingEchoes || [];
    S._usedItems = S._usedItems || [];
    S._itemRefIdx = S._itemRefIdx || 0;
    S._bgRefDone = !!S._bgRefDone;
    S._checkPreview = null;
    S._lastScene = S._lastScene || null;
    S._travelFrom = S._travelFrom || null;
    S._echoRefKey = S._echoRefKey || null;
    S._npcLineCount = S._npcLineCount || {};
    S._npcAskCount = S._npcAskCount || {};
    S.guardianRetryTotal = S.guardianRetryTotal || 0;
    S.guessWrongTotal = S.guessWrongTotal || 0;
    if ((S.guardianFails || 0) >= GUARDIAN_TRIES && S.pendingNext !== "guardian-bargain") S.guardianFails = GUARDIAN_TRIES - 1;
    S.bloodPacts = S.bloodPacts || 0;
    if (!S.regionCounts) S.regionCounts = (S.mode === "tavern") ? [6] : [5,5,6];
    S._askCount = S._askCount || 0;
    S._cheatCount = S._cheatCount || 0;
    lastStageKey = ""; lastStageBaseKey = "";
    if (S.phase === "summon"){ showSummonReveal(); return true; }
    showView("game");
    renderAll();
    if (S._pendingClueRetry){
      var pc = S._pendingClueRetry;
      finishClueRetry(pc);
      return true;
    }
    if (S._pendingResolution){
      var pr = S._pendingResolution;
      S._pendingResolution = null;
      var cfg = Object.assign({}, pr, { _presetRoll:pr.roll, _alreadyCountedTurn:true });
      delete cfg.roll;
      if (cfg.autoCheckKind === "sup")
        cfg.autoCheck = function(){ return S.sup > 0; };
      S.awaiting = false;
      resolveAction(cfg);
      return true;
    }
    if (S.skillLearnOpen) presentSkillLearn();
    else if (S.levelUpOpen) presentLevelUp();
    else if (S.awaiting) showContinue();
    else if (S.phase === "event" && S.current) renderEventChoices();
    else if (S.phase === "guardian") renderGuardianChoices();
    else if (S.phase === "gate") renderChoices(gateChoices());
    else if (S.phase === "interlude") presentInterludeChoicesOnly();
    else showContinue();
    return true;
  } catch(e){ return false; }
}
