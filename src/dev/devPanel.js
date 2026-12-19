/* 開發者模式（?dev=1）：跳轉、覆寫、診斷；devDirty 局不寫正式圖鑑與恩賜。 */


function worldState(){
return {
seed:S.seed, turn:S.turnsUsed + 1, turns_used:S.turnsUsed, phase:S.phase,
mode:S.mode || "main", quest:S.quest || null, quest_wins:S.questWins || 0, traveler_id:S.travelerId || null,
character:{ name:S.charName, bg:S.charBg, avatar:S.identity, traits:S.traits, weakness:S.weakness},
talent:S.talent, anomaly:S.anomaly, stats:S.stats,
level:S.level, xp:S.xp, xp_next:xpNeed(S.level), pending_levels:S.pendingLevels,
hp:S.hp, max_hp:S.maxHp, gold:S.gold, supplies:S.sup, shards:S.shards, bond:S.bond,
region_index:S.regionIdx, region:regionNow().id, event_in_region:S.eventInRegion,
guardian_fails:S.guardianFails, insight:insightBonus(),
route:S.regions, schedule:S.schedule.map(function(e){ return e.skel;}), schedule_pos:S.schedIdx,
inventory:S.inventory, reroll_armed:S.rerollArmed, npc_attitudes:S.attitudes,
clues:S.clues, region_clues:S.regionClues, echoes:S.echoes, bonus_next:S.bonusNext,
used_items:S._usedItems || [], bg_referenced:!!S._bgRefDone,
skills:S.skills || [], pending_skill:S.pendingSkill || 0, armed_skill:S.armedSkill,
score:S.score || null, codex:codexProgress(),
intent_parser:Teller.on ? "teller (LLM via backend proxy) → rule-engine adjudication; fallback rule-engine" : "rule-engine (teller offline)", npc_memory:S.npcMem || {}, logic_judge:"keyword (formal: LLM semantic, same schema)", skill_evaluator:"keyword+power-words vs library caps (formal: LLM, same schema)"
};
}

function renderDev(){
var on =!!(S && S.devOn);
var db = $("dev-btn");
if (db){ db.textContent = "開發者視圖" + (on? " ✓": ""); db.setAttribute("aria-pressed", on? "true": "false");}
  if (db) db.hidden = !/[?&]dev=1/.test(location.search);
  var dw = $("dev-wrap"); if (dw) dw.hidden = !/[?&]dev=1/.test(location.search);
  if (db && db.hidden) on = false;
  $("dev-panel").hidden = !on;
  if (!on || !S) return;
  $("dev-state").textContent = JSON.stringify(worldState(), null, 2);
  $("dev-log").textContent = S.log.map(function(e){ return JSON.stringify(e); }).join("\n");
}

function copyRecord(statusEl){
  var record = { game:"回響大陸", seed:S.seed, character:{ name:S.charName, bg:S.charBg, traits:S.traits, weakness:S.weakness, level:S.level },
    talent:talentObj().name, anomaly:anomalyObj().name, echoes:S.echoes,
    route:S.regions.map(regionName), ending:S.ending, world_state:worldState(), key_choices:S.keyChoices, recap:buildRecapScenes(), log:S.log };
  var text = JSON.stringify(record, null, 2);
  var done = function(){ statusEl.textContent = "已複製本輪冒險紀錄（結構化 JSON，可作為之後劇情演繹的素材）。"; shelfMiniToast(); };
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done, function(){ fallbackCopy(text); done(); });
  } else { fallbackCopy(text); done(); }
}

function fallbackCopy(text){
  var ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); } catch(e){}
  document.body.removeChild(ta);
}

/* ---------- 強化版開發者工具（?dev=1） ----------
 * 跳轉／覆寫一旦使用就標記 S.devDirty：結算不寫正式圖鑑與恩賜點數
 * （state/store.js、state/mutations.js 守衛），也不寫正式存檔
 * （state/storage.js 守衛）。非 dev 網址完全不顯示。 */
function devEnabled(){
  return typeof location !== "undefined" && /[?&]dev=1/.test(location.search);
}
function devMark(){
  if (S) S.devDirty = true;
}
function devResetTransient(){
  if (!S) return;
  S.busy = false; S.awaiting = false;
  S.levelUpOpen = false; S.skillLearnOpen = false;
  S._rerollPending = false; S._once54 = {};
}
function devJumpEvent(skelId){
  if (!S || !skelById(skelId)) return false;
  devMark(); devResetTransient();
  var npc = null;
  for (var i = 0; i < S.schedule.length; i++)
    if (S.schedule[i].skel === skelId && S.schedule[i].npc) npc = S.schedule[i].npc;
  S.schedule.splice(S.schedIdx, 0, { skel:skelId, npc:npc, slot:"dev" });
  showView("game");
  presentEvent();
  renderAll(); renderDev();
  return true;
}
function devJumpRegion(n){
  if (!S || n < 1 || n > 3) return false;
  devMark(); devResetTransient();
  var counts = S.regionCounts || [6,5,5];
  var start = 0;
  for (var i = 0; i < n - 1; i++) start += counts[i] || 0;
  S.regionIdx = n - 1;
  S.eventInRegion = 0;
  S.guardianIntro = false; S.guardianFails = 0;
  S.schedIdx = Math.min(start, S.schedule.length - 1);
  S.turnsUsed = start;
  showView("game");
  presentEvent();
  renderAll(); renderDev();
  return true;
}
function devJumpGuardian(){
  if (!S) return false;
  devMark(); devResetTransient();
  S.guardianIntro = false;
  showView("game");
  presentGuardian();
  renderAll(); renderDev();
  return true;
}
function devJumpGate(){
  if (!S) return false;
  devMark(); devResetTransient();
  if (S.shards < 3) S.shards = 3;
  showView("game");
  presentGate();
  renderAll(); renderDev();
  return true;
}
function devForceD20(v){
  if (!S) return false;
  devMark();
  S._devForceD20 = Math.max(1, Math.min(20, Math.floor(Number(v) || 0)));
  renderDev();
  return S._devForceD20;
}
function devAdjust(key, delta){
  if (!S) return null;
  devMark();
  var v = (key === "hp") ? adjustHp(delta) : adjustStat(key, delta);
  renderAll(); renderDev();
  return v;
}
function devDiagnose(text){
  var t = String(text || "");
  var out = { input:t };
  try { out.intent = IntentParser.parse(t, { inventory:(S && S.inventory) || [], phase:S && S.phase }); }
  catch (e){ out.intent = { error:String(e && e.message || e) }; }
  try {
    var skelId = (S && S.phase === "guardian") ? "guardian"
      : (S && S.current && S.current.skel && S.current.skel.id) || null;
    out.logicJudge = skelId ? LogicJudge.judge(t, skelId, regionNow().id) : null;
    out.skelId = skelId;
  } catch (e){ out.logicJudge = { error:String(e && e.message || e) }; }
  try {
    out.facts = {
      party: (S && S.party || []).map(function(p){ return p.id; }),
      partyLeft: (S && S.partyLeft || []).slice(),
      metNpc: S ? Object.keys(S.metNpc || {}).filter(function(k){ return S.metNpc[k]; }) : [],
      shards: S ? S.shards : null,
      devDirty: !!(S && S.devDirty)
    };
  } catch (e){ out.facts = { error:String(e && e.message || e) }; }
  return out;
}
function devLastInput(){
  if (!S || !S.log) return "";
  for (var i = S.log.length - 1; i >= 0; i--){
    var e = S.log[i];
    if (e && (e.input || e.text) && (e.type === "action" || e.type === "free" || e.input))
      return e.input || e.text || "";
  }
  return "";
}
function renderDevControls(){
  var box = $("dev-controls");
  if (!box || !devEnabled()) return;
  if (box.dataset.built) return;
  box.dataset.built = "1";
  box.innerHTML =
    '<p class="sans" style="font-size:.85rem;margin:4px 0;">流程跳轉（使用後本局標記 devDirty，不寫圖鑑／恩賜／正式存檔）</p>' +
    '<div class="dev-row">' +
    [1,2,3].map(function(n){ return '<button type="button" class="btn ghost" data-dev-region="' + n + '">跳區 ' + n + '</button>'; }).join("") +
    '<button type="button" class="btn ghost" data-dev-guardian="1">守護者</button>' +
    '<button type="button" class="btn ghost" data-dev-gate="1">歸還之門</button></div>' +
    '<div class="dev-row"><input id="dev-event-id" type="text" placeholder="事件 ID：liar / faction / chain_liar3" style="flex:1;min-height:44px;" />' +
    '<button type="button" class="btn ghost" data-dev-jump="1">跳幕</button></div>' +
    '<p class="sans" style="font-size:.85rem;margin:8px 0 4px;">強制下次 d20</p>' +
    '<div class="dev-row"><button type="button" class="btn ghost" data-dev-d20="20">20</button>' +
    '<button type="button" class="btn ghost" data-dev-d20="1">1</button>' +
    '<input id="dev-d20-custom" type="number" min="1" max="20" placeholder="自訂" style="width:80px;min-height:44px;" />' +
    '<button type="button" class="btn ghost" data-dev-d20-custom="1">設定</button></div>' +
    '<p class="sans" style="font-size:.85rem;margin:8px 0 4px;">數值增減</p>' +
    '<div class="dev-row">' +
    [["hp","HP"],["gold","金幣"],["sup","補給"],["shards","碎片"],["bond","羈絆"]].map(function(x){
      return '<span>' + x[1] + ' <button type="button" class="btn ghost" data-dev-adj="' + x[0] + ':-1">−</button>' +
        '<button type="button" class="btn ghost" data-dev-adj="' + x[0] + ':1">＋</button></span>';
    }).join("") + '</div>' +
    '<p class="sans" style="font-size:.85rem;margin:8px 0 4px;">意圖診斷（intent → logicJudge → facts）</p>' +
    '<div class="dev-row"><input id="dev-diag-input" type="text" placeholder="輸入一句話診斷" style="flex:1;min-height:44px;" />' +
    '<button type="button" class="btn ghost" data-dev-diag="1">診斷</button></div>' +
    '<pre id="dev-diag-out"></pre>';
  box.addEventListener("click", function(ev){
    var b = ev.target.closest ? ev.target.closest("button") : null;
    if (!b) return;
    if (b.dataset.devRegion) devJumpRegion(Number(b.dataset.devRegion));
    else if (b.dataset.devGuardian) devJumpGuardian();
    else if (b.dataset.devGate) devJumpGate();
    else if (b.dataset.devJump){
      var id = ($("dev-event-id").value || "").trim();
      if (id && !devJumpEvent(id)) toast("找不到事件：" + id);
    }
    else if (b.dataset.devD20) devForceD20(Number(b.dataset.devD20));
    else if (b.dataset.devD20Custom) devForceD20(Number($("dev-d20-custom").value));
    else if (b.dataset.devAdj){
      var parts = b.dataset.devAdj.split(":");
      devAdjust(parts[0], Number(parts[1]));
    }
    else if (b.dataset.devDiag){
      var text = ($("dev-diag-input").value || "").trim() || devLastInput();
      $("dev-diag-out").textContent = JSON.stringify(devDiagnose(text), null, 2);
    }
  });
}

registerHookStage("renderDev", "dev/devPanel:renderDev#1", 55.000, function(next){
  return function(){
  if (devEnabled() && S && S.devOn === undefined) S.devOn = true;
  next();
  if (devEnabled() && S && S.devOn) renderDevControls();
};
});
export { devJumpEvent, devJumpRegion, devJumpGuardian, devJumpGate, devForceD20, devAdjust, devDiagnose };
