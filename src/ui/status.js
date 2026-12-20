/* 介面：狀態列與共用小工具。 */

var $ = function(id){ return document.getElementById(id); };

function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]; }); }


/* ---------- 渲染 ---------- */
function showView(v){
$("view-home").hidden = v!== "home";
$("view-start").hidden = v!== "start";
$("view-summon").hidden = v!== "summon";
$("view-game").hidden = v!== "game";
$("view-end").hidden = v!== "end";
$("view-recap").hidden = v!== "recap";
if (v !== "recap") stopRecapPlay();
}

function renderAll(){
  if (!S) return;
  renderStatus(); renderStage(); renderDialogue(); renderStory(); renderManual(); renderDev();
}


/* 公開管線（唯一定義）：renderStatusCore → SettlementStages
 * 同伴專長標籤後處理。story partytag 建立 hook 整合時插入
 * Core 與 SettlementStages 之間。 */
function renderStatus(){
  var r = HookPipeline.around("renderStatus", renderStatusCore, this, arguments);
  if (typeof SettlementStages !== "undefined" && SettlementStages) r = SettlementStages.renderStatusPost(r);
  return r;
}
function renderStatusCore(){
var turnMax = turnCap();
var turn = clamp(S.turnsUsed + ((S.phase === "event" && !S.awaiting && !(S.busy && !S._listening) &&
  !S._rerollPending && !S.levelUpOpen && !S.skillLearnOpen) ? 1 : 0), 1, turnMax);
var hpPct = Math.round(S.hp / S.maxHp * 100);
var xpPct = Math.round(S.xp / xpNeed(S.level) * 100);
var sc = clamp(S.shards || 0, 0, 3); /* 顯示夾 0..3，異常值不拋 RangeError */
var shards = "◆".repeat(sc) + "◇".repeat(3 - sc);
var tav = S.mode === "tavern";
var mindHtml = "";
if (!tav && S.maxMind){
  var mindPct = Math.round(clamp(S.mind, 0, S.maxMind) / S.maxMind * 100);
  mindHtml = '<span class="mindwrap"><span class="mindk">心神</span><span class="mindbar' + (mindPct <= 30 ? " low" : "") + '"><i style="width:' + mindPct + '%"></i></span><b>' + S.mind + "</b></span>";
}
$("statusbar").innerHTML =
(QuestActions.active(S) ? "" : "<span>幕 <b>" + turn + "/" + turnMax + "</b></span>") +
'<span class="xpwrap"><b>Lv.' + S.level + '</b><span class="xpbar"><i style="width:' + xpPct + '%"></i></span></span>' +
'<span class="hpwrap"><span class="hpk">' + (tav ? "HP" : "體力") + '</span><span class="hpbar' + (hpPct <= 30? " low": "") + '"><i style="width:' + hpPct + '%"></i></span><b>' + S.hp + "</b></span>" +
mindHtml +
'<span class="goldtag"><span class="coin"></span><b>' + S.gold + "</b></span>" +
'<span class="suptag">補給 <b>' + S.sup + "</b></span>" +
(QuestActions.active(S) ? '<span class="daytag">⧗ ' + esc(QuestActions.clock(S.questRun)) + '</span>'
  : tav
  ? '<span><b class="shards">✦' + (S.questWins || 0) + "/6</b></span>" + '<span class="daytag">⧗ ' + tavernClock() + "</span>"
  : '<span><b class="shards">' + shards + "</b></span>") +
'<span class="regiontag">' + esc(tav ? questById(S.quest).title : regionNow().name) + "</span>" +
'<span class="spacer"></span>' +
'<span class="seedtag">刻印 ' + esc(S.seed) + "</span>" +
'<button id="btn-pack" type="button">背包</button>' +
'<button id="btn-manual" type="button">旅人</button>' +
'<button id="btn-codex" type="button">圖鑑</button>' +
'<button id="btn-log" type="button">日誌</button>';
$("btn-manual").addEventListener("click", function(){ openDrawer("panel-traveler");});
$("btn-log").addEventListener("click", function(){ openDrawer("panel-log");});
$("btn-pack").addEventListener("click", function(){ openDrawer("panel-pack");});
$("btn-codex").addEventListener("click", function(){ openDrawer("panel-codex");});
}

var toastTimer = null;

function toast(msg){
  var t = $("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.hidden = true; }, 2600);
}

/* 守衛層的 DOM 介面：engine/ 不碰 DOM，需要讀輸入框／狀態列時經此注入。 */
var GuardUi = {
  readInput: function(){ var i = $("free-input"); return i ? i.value : ""; },
  clearInput: function(){ var i = $("free-input"); if (i) i.value = ""; },
  feedbackText: function(){ var el = $("quest-core-feedback"); return el ? el.textContent : ""; },
  partyTag: function(){ return document.querySelector("#statusbar .partytag"); },
  choicesBox: function(){ return $("choices"); },
  appendEndSummary: function(html){ var es = $("end-summary"); if (es) es.innerHTML += html; },
  extraArt: function(id){ return (typeof __art62extraImg === "function") ? __art62extraImg(id) : null; }
};
