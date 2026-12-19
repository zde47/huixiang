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
function loadGameCore(){
  try {
    var raw = StorageAdapter.get(SAVE_KEY);
    if (!raw) return false;
    var state = JSON.parse(raw);
    if (!state || [2,3,4].indexOf(state.version) < 0) return false;
    if (state.questRun) return QuestActions.restore(state, raw);
    S = state;
    try { scrubMemory(S); } catch (_e){}
    if (S.version === 2){
      /* 舊版 12 事件存檔遷移：補滿 18 事件，肖像 id 不變直接相容 */
      var pad = ["ambush","campfire","merchant","traveler","trap","crossroad"];
      var pi = 0;
      while (S.schedule.length < 18) S.schedule.push({ skel:pad[pi++ % pad.length], affix:null, npc:pad[(pi-1)%pad.length] === "merchant" ? "rim" : null });
      S.version = 3;
    }
    S.version = 4;
    if (!S.runId) S.runId = newClientRunId(); /* Phase 2：舊存檔補通關紀錄去重鍵，下次存檔寫回 */
    S.mode = S.mode || "main";
    S.quest = S.quest || null;
    S.questWins = S.questWins || 0;
    if (!S.travelerId){
      var migMeta = loadMeta(), migT = activeTraveler(migMeta);
      if (migT) S.travelerId = migT.id;
    }
    S.skills = S.skills || [];
    /* 舊存檔：旅途中未領的技能改到大廳「權柄之座」領（份數由等級推算） */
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
    if (!S.regionCounts) S.regionCounts = (S.schedule && S.schedule.length > 16) ? [6,6,6] : [6,5,5];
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
