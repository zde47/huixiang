/* 開發者模式（?dev=1）：跳轉、覆寫、診斷；devDirty 局不寫正式圖鑑與恩賜。 */


function worldState(){
return {
seed:S.seed, turn:S.turnsUsed + 1, turns_used:S.turnsUsed, phase:S.phase,
mode:S.mode || "main", quest:S.quest || null, quest_wins:S.questWins || 0, traveler_id:S.travelerId || null,
character:{ name:S.charName, bg:S.charBg, avatar:S.identity, gender:S.gender, traits:S.traits, skill:S.identitySkill, weakness:S.weakness },
echo_card:S.echoCard, crossing:S.crossing, reactions:S.reactions, nightmare_memory:S.nightmareMemory,
ferry_visits:S.ferryVisits || 0, ferry_anomalies:S.ferryAnomaliesShown || [],
talent:S.talent, anomaly:S.anomaly, stats:S.stats,
level:S.level, xp:S.xp, xp_next:xpNeed(S.level), pending_levels:S.pendingLevels,
hp:S.hp, max_hp:S.maxHp, mind:S.mind, max_mind:S.maxMind, gold:S.gold, supplies:S.sup, shards:S.shards, bond:S.bond,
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
  if (!devEnabled()) return;
  devMountUi();
  var modal = $("dev-modal");
  var hasRun = !!S;
  var actBox = $("dev-controls");
  if (actBox){
    Array.prototype.forEach.call(actBox.querySelectorAll("[data-needs-run]"), function(b){ b.disabled = !hasRun; });
  }
  if (!modal || modal.hidden) return;
  $("dev-state").textContent = hasRun ? JSON.stringify(worldState(), null, 2) : "尚未開局。按左側「⚡ Dev 一鍵開局」直接進第 1 幕。";
  $("dev-log").textContent = hasRun ? S.log.map(function(e){ return JSON.stringify(e); }).join("\n") : "";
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
  var v = (key === "hp") ? adjustHp(delta) : (key === "mind" ? adjustMind(delta) : adjustStat(key, delta));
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
/* ---------- 一鍵開局（?dev=1） ----------
 * 用固定的沙盒測試旅人（平均屬性）呼叫 newRun(..., { dev:true })：
 * state/store.js 在建局當下就標記 devDirty，不讀寫正式旅人、不消耗開局佇列、
 * 不寫 meta，也不播召喚動畫；之後的存檔、圖鑑、恩賜、史冊與雲端守衛一律生效。 */
var DEV_QUICK_CHAR = { name:"測試旅人", bg:"開發者沙盒裡的測試旅人", avatar:"student",
  alloc:{ "力":11, "敏":11, "智":12, "魅":11, "感":11 } };
function devQuickStart(target){
  if (!devEnabled()) return false;
  target = target || "act1";
  S = null;
  var seed = "DEV-" + String(Date.now()).slice(-6);
  if (newRun(seed, JSON.parse(JSON.stringify(DEV_QUICK_CHAR)), { dev:true }) === false || !S) return false;
  S.devDirty = true; /* 冗餘保險：建局後不論哪條 hook 都維持隔離 */
  var ok = target === "guardian" ? devJumpGuardian()
    : target === "gate" ? devJumpGate()
    : target === "region3" ? devJumpRegion(3)
    : target === "region2" ? devJumpRegion(2)
    : devJumpRegion(1);
  devClosePanel();
  if (typeof window !== "undefined" && window.scrollTo) window.scrollTo(0, 0);
  return ok;
}

var DEV_QUICK_TARGETS = [["act1", "⚡ Dev 一鍵開局"], ["region2", "區 2"], ["region3", "區 3"],
  ["guardian", "守護者"], ["gate", "歸還之門"]];
function devQuickButtons(){
  return DEV_QUICK_TARGETS.map(function(t){
    return '<button type="button" class="btn' + (t[0] === "act1" ? "" : " ghost") +
      '" data-dev-quick="' + t[0] + '">' + t[1] + "</button>";
  }).join("");
}
function devOnQuickClick(ev){
  var b = ev.target && ev.target.closest ? ev.target.closest("[data-dev-quick]") : null;
  if (!b) return;
  ev.preventDefault(); ev.stopPropagation();
  devQuickStart(b.dataset.devQuick);
}

/* 寬版 Dev 工具：常駐浮動鈕＋置中彈窗。整組 DOM 只在 ?dev=1 時建立，
 * 正常網址完全沒有這些節點。左欄：一鍵開局、本局跳轉、d20、數值、意圖診斷；
 * 右欄：World State 與決策軌跡。 */
function devMountUi(){
  if (!devEnabled() || typeof document === "undefined") return false;
  if ($("dev-modal")) return true;
  ["view-home", "view-start"].forEach(function(id){
    var sec = $(id);
    if (!sec || sec.querySelector(".dev-quickbar")) return;
    var bar = document.createElement("div");
    bar.className = "dev-ui dev-quickbar";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "開發者快捷列");
    bar.innerHTML = '<span class="dev-tag">DEV</span>' + devQuickButtons();
    bar.addEventListener("click", devOnQuickClick);
    sec.insertBefore(bar, sec.firstChild);
  });
  var fab = document.createElement("button");
  fab.type = "button"; fab.id = "dev-fab"; fab.className = "dev-ui dev-fab";
  fab.setAttribute("aria-haspopup", "dialog");
  fab.textContent = "Dev 工具";
  fab.addEventListener("click", devOpenPanel);
  document.body.appendChild(fab);
  var modal = document.createElement("div");
  modal.id = "dev-modal"; modal.className = "dev-ui dev-modal"; modal.hidden = true;
  modal.innerHTML =
    '<div class="dev-modal-backdrop" data-dev-close="1"></div>' +
    '<div class="dev-modal-card" role="dialog" aria-modal="true" aria-labelledby="dev-modal-title">' +
      '<div class="dev-modal-head"><h2 id="dev-modal-title">Dev 工具</h2>' +
      '<button type="button" class="btn ghost dev-close" data-dev-close="1" aria-label="關閉 Dev 工具">✕</button></div>' +
      '<div class="dev-modal-body">' +
        '<section class="dev-col" aria-label="控制與意圖診斷">' +
          '<h3>一鍵開局</h3><p class="dev-note">用沙盒測試旅人直接開新局，本局標記 devDirty，不寫圖鑑、恩賜、史冊、正式存檔，也不上傳。</p>' +
          '<div class="dev-row dev-quick">' + devQuickButtons() + '</div>' +
          '<div id="dev-controls"></div>' +
        '</section>' +
        '<section class="dev-col" aria-label="World State 與決策軌跡">' +
          '<h3>World State</h3><pre id="dev-state" class="dev-pre"></pre>' +
          '<h3>決策軌跡（意圖解析 → 程式裁定 → 敘事與狀態變化）</h3><pre id="dev-log" class="dev-pre"></pre>' +
          '<div class="dev-row"><button type="button" class="btn" id="btn-copy">複製本輪冒險紀錄</button>' +
          '<span class="copy-status" id="copy-status" role="status"></span></div>' +
        '</section>' +
      '</div>' +
    '</div>';
  modal.addEventListener("click", function(ev){
    var t = ev.target;
    if (t && t.closest && t.closest("[data-dev-close]")){ devClosePanel(); return; }
    devOnQuickClick(ev);
  });
  document.body.appendChild(modal);
  $("btn-copy").addEventListener("click", function(){
    if (!S){ $("copy-status").textContent = "尚未開局，沒有可複製的紀錄。"; return; }
    copyRecord($("copy-status"));
  });
  document.addEventListener("keydown", function(e){
    if (e.key === "Escape" && !modal.hidden) devClosePanel();
  });
  var wrap = $("dev-wrap");
  if (wrap){
    wrap.hidden = false;
    wrap.innerHTML = '<button type="button" class="btn ghost" id="dev-open-wide" aria-haspopup="dialog">開啟寬版開發者面板</button>';
    $("dev-open-wide").addEventListener("click", function(){
      if (typeof closeDrawer === "function") closeDrawer();
      devOpenPanel();
    });
  }
  renderDevControls();
  return true;
}
function devOpenPanel(){
  if (!devMountUi()) return false;
  $("dev-modal").hidden = false;
  document.body.classList.add("dev-modal-open");
  renderDev();
  var close = $("dev-modal").querySelector(".dev-close");
  if (close && close.focus) close.focus({ preventScroll:true });
  return true;
}
function devClosePanel(){
  var modal = $("dev-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove("dev-modal-open");
  var fab = $("dev-fab");
  if (fab && fab.focus) fab.focus({ preventScroll:true });
}

function renderDevControls(){
  var box = $("dev-controls");
  if (!box || !devEnabled()) return;
  if (box.dataset.built) return;
  box.dataset.built = "1";
  var needs = ' data-needs-run="1"';
  box.innerHTML =
    '<h3>本局跳轉</h3><p class="dev-note">作用在目前這一局；使用後本局標記 devDirty。</p>' +
    '<div class="dev-row">' +
    [1,2,3].map(function(n){ return '<button type="button" class="btn ghost"' + needs + ' data-dev-region="' + n + '">跳區 ' + n + '</button>'; }).join("") +
    '<button type="button" class="btn ghost"' + needs + ' data-dev-guardian="1">守護者</button>' +
    '<button type="button" class="btn ghost"' + needs + ' data-dev-gate="1">歸還之門</button></div>' +
    '<div class="dev-row"><input id="dev-event-id" class="dev-input" type="text" placeholder="事件 ID：ferry / act1 / act2 / act3 / liar" aria-label="事件 ID" />' +
    '<button type="button" class="btn ghost"' + needs + ' data-dev-jump="1">跳幕</button></div>' +
    '<h3>強制下次 d20</h3>' +
    '<div class="dev-row"><button type="button" class="btn ghost"' + needs + ' data-dev-d20="20">20</button>' +
    '<button type="button" class="btn ghost"' + needs + ' data-dev-d20="1">1</button>' +
    '<input id="dev-d20-custom" class="dev-input dev-input-num" type="number" min="1" max="20" placeholder="自訂 1–20" aria-label="自訂 d20" />' +
    '<button type="button" class="btn ghost"' + needs + ' data-dev-d20-custom="1">設定</button></div>' +
    '<h3>數值增減</h3>' +
    '<div class="dev-adj">' +
    [["hp","體力"],["mind","心神"],["gold","零錢"],["sup","補給"],["shards","進度"],["bond","羈絆"]].map(function(x){
      return '<div class="dev-adj-cell"><span class="dev-adj-k">' + x[1] + '</span>' +
        '<button type="button" class="btn ghost"' + needs + ' data-dev-adj="' + x[0] + ':-1" aria-label="' + x[1] + '減一">−</button>' +
        '<button type="button" class="btn ghost"' + needs + ' data-dev-adj="' + x[0] + ':1" aria-label="' + x[1] + '加一">＋</button></div>';
    }).join("") + '</div>' +
    '<h3>意圖診斷（intent → logicJudge → facts）</h3>' +
    '<div class="dev-row"><input id="dev-diag-input" class="dev-input" type="text" placeholder="輸入一句話診斷（留空用上一句）" aria-label="意圖診斷輸入" />' +
    '<button type="button" class="btn ghost" data-dev-diag="1">診斷</button></div>' +
    '<pre id="dev-diag-out" class="dev-pre"></pre>';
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
    else return;
    if (b.dataset.devRegion || b.dataset.devGuardian || b.dataset.devGate || b.dataset.devJump) devClosePanel();
  });
}

/* ?dev=1 才掛 UI；DOMContentLoaded 晚於 main.js 的 init（MANIFEST 順序），若已載入完成則立即掛載。 */
if (typeof document !== "undefined"){
  if (document.readyState === "loading" && document.addEventListener)
    document.addEventListener("DOMContentLoaded", function(){ if (devEnabled()) devMountUi(); });
  else if (devEnabled()) devMountUi();
}

export { devJumpEvent, devJumpRegion, devJumpGuardian, devJumpGate, devForceD20, devAdjust, devDiagnose, devQuickStart, devMountUi, devOpenPanel, devClosePanel, DEV_QUICK_CHAR };
