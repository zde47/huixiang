/* 介面：結局頁與結算呈現。 */

function renderEndSafebox(){
  var el = $("end-safebox");
  if (!el || !S) return;
  var m = loadMeta(), cap = m.safebox.cap, items = m.safebox.items;
  var counts = {};
  S.inventory.forEach(function(n){ counts[n] = (counts[n] || 0) + 1; });
  var names = Object.keys(counts);
  var h = "<div class='end-safebox'><h3>封存之匣 · 把道具留給下一趟路</h3>" +
    "<p class='sys-note'>匣中 " + items.length + " / " + cap + " 格" +
    (items.length ? "：" + esc(items.join("、")) : "") +
    "。存入的道具跨局保存，開局前在大廳「封存之匣」取出帶入；沒存入的，隨這一趟路散去。</p>";
  if (!names.length) h += "<p class='sys-note'>背包已空，沒有可存入的道具。</p>";
  else h += names.map(function(n){
    var full = items.length >= cap;
    return "<div class='sys-row'><span><b>" + esc(n) + "</b> ×" + counts[n] +
      " <small>" + esc((ITEMS[n] || {}).desc || "") + "</small></span>" +
      "<button type='button' class='btn ghost sys-btn' data-deposit='" + esc(n) + "'" +
      (full ? " disabled" : "") + ">存入匣中" + (full ? "（匣已滿）" : "") + "</button></div>";
  }).join("");
  h += "</div>";
  el.innerHTML = h;
  Array.prototype.forEach.call(el.querySelectorAll("[data-deposit]"), function(btn){
    btn.addEventListener("click", function(){
      var name = btn.getAttribute("data-deposit");
      var mm = loadMeta();
      if (mm.safebox.items.length >= mm.safebox.cap){ toast("封存之匣已滿。"); return; }
      var idx = S.inventory.indexOf(name);
      if (idx < 0) return;
      S.inventory.splice(idx, 1);
      mm.safebox.items.push(name);
      saveMeta(mm);
      renderEndSafebox(); refreshHallSystems();
      toast("「" + name + "」已封存，下一趟路可取出帶入。");
    });
  });
}

/* ---------- 酒館委託結算 ---------- */
function tavernScore(){
  var wins = S.questWins || 0;
  var parts = [["委託完成幕數", wins * 60], ["剩餘 HP", Math.max(0, S.hp)],
    ["羈絆", S.bond * 15], ["回響", S.echoes.length * 10], ["等級", S.level * 20]];
  var total = parts.reduce(function(a, x){ return a + x[1]; }, 0);
  var grade = wins >= 6 ? "S" : (wins >= 5 ? "A" : (wins >= 3 ? "B" : "C"));
  return { total:total, grade:grade, parts:parts, wins:wins };
}

/* 公開管線（唯一定義）：SettlementStages 結算冪等閘 →
 * endTavernCore。artExtra 酒館場景 hook 整合時插入 Core 後。 */
function endTavern(completed, why){
  if (typeof SettlementStages !== "undefined" && SettlementStages && !SettlementStages.endTavernGate()) return;
  return HookPipeline.around("endTavern", endTavernCore, this, arguments);
}
function endTavernCore(completed, why){
  var q = questById(S.quest);
  S.phase = "ended"; S.ending = completed ? "tavern-done" : "tavern-fail";
  var score = tavernScore();
  if (!completed) score.grade = "C";
  S.score = score;
  var clr = clearFactor("quest-" + q.id, completed);
  var gracePts = completed ? Math.max(1, Math.round((8 + score.wins * 3 + (score.grade === "S" ? 6 : score.grade === "A" ? 4 : 0)) * clr.mult)) : Math.max(1, Math.round(4 * clr.mult));
  awardGrace(gracePts);
  syncTravelerFromRun();
  if (!S.devDirty){ /* dev 局不寫正式委託紀錄、不刪正式存檔 */
    var m = loadMeta();
    var rec = m.quests[q.id] || { done:0, best:"" };
    if (completed){
      rec.done = (rec.done || 0) + 1;
      var rank = { S:4, A:3, B:2, C:1 };
      if (!rec.best || rank[score.grade] > rank[rec.best]) rec.best = score.grade;
    }
    m.quests[q.id] = rec;
    saveMeta(m);
    try { StorageAdapter.remove(SAVE_KEY); } catch(e){}
  }
  onRunEnded(buildRunRecord(S));
  S.log.push({ turn:S.turnsUsed, type:"ending", ending:S.ending, quest:q.id,
    wins:score.wins, grade:score.grade, grace:gracePts });
  $("end-stage").innerHTML = artImg(ART.ev.stall, "scene-img") + regionParticles("market") +
    '<div class="actor player ' + (completed ? "happy" : "defeated") + '"><div class="fig">' +
    playerArt(S.identity) + "</div></div>";
  $("end-title").textContent = q.title + " · 結算";
  $("end-score").innerHTML = '<div class="grade-card"><div class="grade">' + score.grade + '</div><div class="g-info">' +
    '<span class="g-k">委 託 判 語</span><br /><b>' + score.total + ' 分</b> · ' +
    score.parts.filter(function(x){ return x[1] !== 0; }).map(function(x){ return '<span class="nw">' + esc(x[0] + "＝" + x[1]) + "</span>"; }).join("\u00a0· ") +
    '<br />判語換得恩賜點數 <b>+' + gracePts + '</b>（現有 ' + loadMeta().grace +
    '），可在大廳「恩賜天平」換開局道具。' + clearNote() + authEndHint() + '</div></div>';
  $("end-story").textContent = completed
    ? q.verdict[score.grade] + "\n委託完成 " + score.wins + " / 6 幕。這趟短路，是" + S.charName +
      "走完的——" + traitNames() + "的本事，都用上了。"
    : (why === "late"
      ? tavernClock() + "，委託的期限過了，" + (S.eventInRegion < 6 ? "還有 " + (6 - S.eventInRegion) + " 段路沒走完。" : "最後一步沒趕上。") + q.client + "沒有再等下去。" + RETURN_CODA
      : "你在委託途中倒下了，酒館的人把你抬回來，灌了碗熱湯。委託沒能完成，但霧記得你努力過——養好傷，再來接一次。" + RETURN_CODA);
  var rows = [
    ["委託", q.name + "（" + q.client + "）"], ["旅人", S.charName + "（" + S.charBg + "）"],
    ["完成幕數", score.wins + " / 6"], ["等級", "Lv." + S.level],
    ["最終狀態", "HP " + Math.max(0, S.hp) + " · 金幣 " + S.gold + " · 補給 " + S.sup],
    ["回響", S.echoes.length + " 道"],
    ["技能權柄", (S.skills && S.skills.length) ? S.skills.map(function(x){ return x.name; }).join("、") : "尚未領取"],
    ["委託判語", score.grade + " · " + score.total + " 分 · 恩賜點數 +" + gracePts]
  ];
  var html = rows.map(function(r){
    return '<div class="row"><span class="k">' + esc(r[0]) + "</span><span>" + esc(r[1]) + "</span></div>";
  }).join("");
  if (S.keyChoices.length)
    html += '<div class="row"><span class="k">關鍵抉擇</span><span>' + endKeyChoicesHtml(S.keyChoices, storyChoiceLine) + "</span></div>";
  $("end-summary").innerHTML = endSummaryWrap(html);
  renderEndSafebox();
  updateEndButtons();
  recapScenes = buildRecapScenes();
  showView("end");
  window.scrollTo(0, 0);
  refreshHallSystems();
}

function updateEndButtons(){
  var tavern = S && S.mode === "tavern";
  $("btn-again").textContent = tavern ? "再接一次這件委託" : "同一位旅人，再走一趟霧中之路";
  $("btn-sameseed").hidden = !!tavern;
  $("btn-newchar").hidden = !!tavern;
}


/* 公開管線（唯一定義）：SettlementStages 結算冪等閘 →
 * endRunCore。story 結局回收與 artExtra 結局場景 hook 整合時
 * 插入 Core 後（原包裝順序：本閘最外、只結算一次）。 */
function endRun(type){
  if (typeof SettlementStages !== "undefined" && SettlementStages && !SettlementStages.endRunGate(type)) return;
  return HookPipeline.around("endRun", endRunCore, this, arguments);
}
function endRunCore(type){
S.phase = "ended"; S.ending = type;
var score = computeScore(type);
S.score = score;
var clr = clearFactor("main", /^(face|letgo|mend|rewrite|immerse|evade|true-|return|stay)/.test(type));
var gracePts = Math.max(0, Math.floor(score.total / 25 * clr.mult));
awardGrace(gracePts);
syncTravelerFromRun();
var codex = loadCodex();
codex.endings[type] = true;
S.regions.forEach(function(id){ codex.regions[id] = true; });
Object.keys(NPCS).forEach(function(id){ if (S.metNpc[id]) codex.npcs[id] = true; });
codex.runs = (codex.runs || 0) + 1;
if (score.total > (codex.bestScore || 0)){ codex.bestScore = score.total; codex.bestGrade = score.grade; }
saveCodex(codex);
var E = ENDINGS[type] || ENDINGS.face;
var prev = { identity:S.charName, ending:E.title.replace(/^(真|提早|隱藏)?結局 · /,""), seed:S.seed, turns:S.turnsUsed};
if (!S.devDirty){ /* dev 局不覆寫上一局紀錄、不刪正式存檔 */
  try { StorageAdapter.set(PREV_KEY, JSON.stringify(prev));} catch(e){}
  try { StorageAdapter.remove(SAVE_KEY);} catch(e){}
}
onRunEnded(buildRunRecord(S));
S.log.push({ turn:S.turnsUsed, type:"ending", ending:type, bond:S.bond, shards:S.shards, echoes:S.echoes, level:S.level});
var endBg, endActors;
if (type === "true-wake" || type === "true-dream"){
  endBg = artImg(ART.cover, "scene-img");
  endActors = '<div class="actor player happy"><div class="fig">' + playerArt(S.identity) + '</div></div><div class="actor foe"><div class="fig">' + npcArt("jianglai") + "</div></div>";
} else if (type === "immerse" || type === "rewrite" || type === "early-settle" || type === "stay"){
  endBg = artImg(ART.cover, "scene-img");
  endActors = '<div class="actor player happy"><div class="fig">' + playerArt(S.identity) + "</div></div>";
} else if (type.indexOf("lost") === 0 || type === "early-accident" || type === "evade"){
  endBg = artImg(ART.endLost, "scene-img");
  endActors = anomalyOverlay("fog") + '<div class="actor player defeated"><div class="fig">' + playerArt(S.identity) + "</div></div>";
} else {
  endBg = artImg(ART.ev.door, "scene-img");
  endActors = '<div class="actor player happy"><div class="fig">' + playerArt(S.identity) + "</div></div>";
}
$("end-stage").innerHTML = endBg + regionParticles(regionNow().id) + endActors;
$("end-title").textContent = E.title;
var pr = codexProgress(codex);
$("end-score").innerHTML = '<div class="grade-card"><div class="grade">' + score.grade + '</div><div class="g-info">' +
'<span class="g-k">旅 程 判 語</span><br /><b>' + score.total + ' 分</b> · ' +
score.parts.filter(function(x){ return x[1] !== 0; }).map(function(x){ return '<span class="nw">' + esc(x[0] + "＝" + x[1]) + "</span>"; }).join("\u00a0· ") +
'<br />判語換得恩賜點數 <b>+' + gracePts + '</b>（現有 ' + loadMeta().grace +
'），可在大廳「恩賜天平」換開局道具。' + clearNote() +
'<br />殘響圖鑑 ' + pr.got + " / " + pr.total + "——白霧會替你記著。" + authEndHint() + "</div></div>";
var echoText = "";
var promises = S.echoes.filter(function(e){ return e.type === "promise";}).length;
var lies = S.echoes.filter(function(e){ return e.type === "lie";}).length;
var helps = S.echoes.filter(function(e){ return e.type === "help";}).length;
if (/^(face|letgo|mend|true-wake|return)/.test(type) && promises) echoText = "\n你記住了這一路說過的話，也把它帶回了現實那一秒。";
if (type.indexOf("lost") === 0 && S.echoes.length) echoText = "\n你說過的話還留在白霧裡，下一位旅人經過時或許會聽見。";
var idDef = typeof identityById === "function" ? identityById(S.identity) : {};
echoText += "\n這趟路，是" + S.charName + "（" + (idDef.name || "旅人") + "）親手走完的。";
$("end-story").textContent = E.text.replace("{route}", S.regions.map(regionName).join("、")) + echoText;
var card = typeof echoCardById === "function" ? echoCardById(S.echoCard) : null;
var rows = [
["命運刻印", S.seed], ["旅人", S.charName + "（" + (idDef.name || "旅人") + "）"],
["身分技能", (idDef.skill ? idDef.skill.name : "—") + " · 弱點：" + S.weakness.name],
["回響卡", card ? card.name : "—"],
["等級", "Lv." + S.level], ["霧象", anomalyObj().name],
["走過的地區", S.regions.map(regionName).join(" → ")], ["幕數", S.turnsUsed + " / " + turnCap() + " 幕"],
["最終狀態", "體力 " + Math.max(0, S.hp) + "/" + S.maxHp + (S.maxMind ? " · 心神 " + Math.max(0, S.mind) + "/" + S.maxMind : "") + " · 零錢 " + S.gold + " · 補給 " + S.sup],
["回響", S.echoes.length + " 道（承諾 " + promises + " · 謊言 " + lies + " · 善意 " + helps + "）"],
["記憶烙印", (S.skills && S.skills.length) ? S.skills.map(function(x){ return x.name; }).join("、") : "尚未領取"],
["旅程判語", score.grade + " · " + score.total + " 分"]
];
var html = rows.map(function(r){ return '<div class="row"><span class="k">' + esc(r[0]) + '</span><span>' + esc(r[1]) + '</span></div>';}).join("");
if (S.echoes.length) html += '<div class="row"><span class="k">回響紀錄</span><span>' + S.echoes.filter(function(e, i, a){
  for (var j = 0; j < i; j++) if (a[j].type === e.type && a[j].text === e.text) return false; return true; }).map(function(e){
return "〈" + ECHO_LABEL[e.type] + "〉「" + esc(e.text) + "」（" + esc(e.region) + "）";}).reduce(capEchoes, []).join("<br />") + "</span></div>";
if (S.keyChoices.length) html += '<div class="row"><span class="k">關鍵抉擇</span><span>' + endKeyChoicesHtml(S.keyChoices, storyChoiceLine) + "</span></div>";
var att = Object.keys(NPCS).map(function(id){ return NPCS[id].name + " " + fmtSigned(S.attitudes[id]);}).join(" · ");
html += '<div class="row"><span class="k">霧中之人</span><span>' + esc(att) + "</span></div>";
$("end-summary").innerHTML = endSummaryWrap(html);
renderEndSafebox();
updateEndButtons();
recapScenes = buildRecapScenes();
showView("end");
window.scrollTo(0, 0);
}

/* 結算：關鍵抉擇同一件事只留最後一次，最多 6 筆 */
function endKeyChoicesHtml(list, fmt){
  var seen = {}, items = [];
  (list || []).forEach(function(s, i){
    var str = String(s || ""), cut = str.indexOf("：");
    var key = cut > 0 ? str.slice(0, cut) : str;
    if (seen[key] != null) items[seen[key]] = null;
    seen[key] = items.length;
    items.push({ s:str, i:i, key:key });
  });
  items = items.filter(Boolean);
  var total = items.length, MAX = 6;
  if (items.length > MAX){
    items.forEach(function(it){
      it.p = (/守護者|門|試煉/.test(it.key) ? 3 : 0) + (/（(大成功|大失敗)）$/.test(it.s) ? 2 : 0) + (/（失敗）$/.test(it.s) ? 1 : 0);
    });
    var keep = items.slice().sort(function(a, b){ return (b.p - a.p) || (b.i - a.i); }).slice(0, MAX);
    items = items.filter(function(it){ return keep.indexOf(it) >= 0; });
  }
  var html = items.map(function(it){ return esc(fmt(it.s)); }).join("<br />");
  if (total > items.length) html += '<span class="kc-more">其餘 ' + (total - items.length) + " 段，都收在「故事回顧」裡。</span>";
  return html;
}

function capEchoes(acc, x, i, a){
  if (a.length <= 6 || i < 5) acc.push(x);
  else if (i === 5) acc.push('<span class="kc-more">……還有 ' + (a.length - 5) + " 道回響，留在霧裡。</span>");
  return acc;
}

function endSummaryWrap(html){
  var mobile = window.matchMedia && window.matchMedia("(max-width:640px)").matches;
  return '<details class="end-more"' + (mobile ? "" : " open") + "><summary>這一輪的細節</summary>" + html + "</details>";
}

/* 背包裡沒有的道具：說完之後把眼前的局面再交代一次，下一個行動擲骰時畫面不會停在「不在身上」 */
function missHint(){
  try {
    if (S.phase === "guardian") return "正面對抗、用線索看穿執念、開口安撫，或轉身抽離。";
    if (S.phase === "event" && S.current && S.current.skel) return "眼前的局面還在等你：" + (EVENT_HINTS[S.current.skel.id] || "你可以試著交涉、逃跑，或做任何事。");
  } catch (e){}
  return "";
}

/* 結算：稱號一列橫跨，其他補上的列放進「這一輪的細節」 */
function endPrependRows(sum, rows){
  var idRow = null, rest = [];
  rows.forEach(function(r){ if (r[0] === "霧裡的人記得你是" || r[0] === "這一輪的你") idRow = r; else rest.push(r); });
  var restHtml = rest.map(function(r){ return '<div class="row"><span class="k">' + esc(r[0]) + '</span><span>' + esc(r[1]) + "</span></div>"; }).join("");
  var det = sum.querySelector("details.end-more"), head = det && det.querySelector("summary");
  if (restHtml){ if (head) head.insertAdjacentHTML("afterend", restHtml); else sum.insertAdjacentHTML("afterbegin", restHtml); }
  if (idRow) sum.insertAdjacentHTML("afterbegin", '<div class="id-row">' + esc(idRow[0]) + "<b>" + esc(idRow[1]) + "</b></div>");
}
