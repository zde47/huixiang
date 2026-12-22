/* 介面：大廳「旅途史冊」（通關紀錄，Phase 2）。
 * 單層捲動彈窗（沿用 #home-modal-body）：篩選全部／主試煉／酒館委託，
 * 點開單筆看細節並可複製文字或 JSON。資料來源只有 RunHistory。 */

var HIST_FILTERS = [["all", "全部"], ["main", "主試煉"], ["tavern", "酒館委託"]];
var histFilter = "all";

function histDate(iso){
  var t = new Date(iso);
  if (!isFinite(t.getTime())) return "";
  function p(n){ return (n < 10 ? "0" : "") + n; }
  return t.getFullYear() + "/" + p(t.getMonth() + 1) + "/" + p(t.getDate()) + " " + p(t.getHours()) + ":" + p(t.getMinutes());
}

function histFind(list, id){
  var hit = null;
  (list || []).forEach(function(x){ if (x.id === id) hit = x; });
  return hit;
}

function histEndingName(r){
  if (r.mode === "tavern"){
    var q = (typeof TAVERN_QUESTS !== "undefined") ? histFind(TAVERN_QUESTS, r.quest) : null;
    var qn = q ? q.name : "酒館委託";
    return qn + (r.ending === "tavern-done" ? " · 委託完成" : " · 委託未完成");
  }
  var E = (typeof ENDINGS !== "undefined" && r.ending) ? ENDINGS[r.ending] : null;
  return E ? E.title.replace("隱藏結局 · ", "").replace("結局 · ", "") : (r.ending || "未完成");
}

function histName(list, id){
  var hit = histFind(list, id);
  return hit ? hit.name : (id || "—");
}

function histRegion(id){ return typeof regionName === "function" ? regionName(id) : id; }

/* 單筆紀錄的純文字版（複製用，也用來組細節頁） */
function histRows(r){
  var ch = r.character || {};
  var traits = (ch.traits || []).map(function(t){ return t && t.name; }).filter(Boolean).join("、") || "—";
  var rows = [
    ["旅人", (ch.name || "無名旅人") + " · Lv." + (ch.level || 1) + (ch.bg ? "（" + ch.bg + "）" : "")],
    ["特質與弱點", traits + " · 弱點：" + ((ch.weakness && ch.weakness.name) || "—")],
    ["天賦與異象", histName(typeof TALENTS !== "undefined" ? TALENTS : [], r.talent) + " · " +
      histName(typeof ANOMALIES !== "undefined" ? ANOMALIES : [], r.anomaly)],
    ["路線", (r.route || []).map(histRegion).join(" → ") || "—"],
    ["結局", histEndingName(r)],
    ["評價", r.score ? (r.score.grade || "—") + " · " + r.score.total + " 分" : "—"],
    ["碎片與交情", "碎片 " + (r.shards || 0) + " · 交情 " + (r.bond || 0) + " · 走過 " + (r.turnsUsed || 0) + " 幕"],
    ["同行者", (r.party || []).map(function(id){
      return (typeof COMPANIONS !== "undefined" && COMPANIONS[id]) ? COMPANIONS[id].name : id; }).join("、") || "—"],
    ["路線代碼", r.seed || "—"],
    ["日期", histDate(r.endedAt)]
  ];
  return rows;
}

function histText(r){
  var lines = ["《回響大陸》旅途史冊"];
  histRows(r).forEach(function(x){ lines.push(x[0] + "：" + x[1]); });
  if ((r.keyChoices || []).length){
    lines.push("關鍵抉擇：");
    r.keyChoices.forEach(function(k){ lines.push("・" + (typeof storyChoiceLine === "function" ? storyChoiceLine(k) : k)); });
  }
  if ((r.echoes || []).length){
    lines.push("霧記下的話：");
    r.echoes.forEach(function(e){
      var label = (typeof ECHO_LABEL !== "undefined" && ECHO_LABEL[e.type]) || e.type || "";
      lines.push("・〈" + label + "〉「" + e.text + "」" + (e.region ? "（" + e.region + "）" : ""));
    });
  }
  return lines.join("\n");
}

function histCopy(text, okMsg){
  var done = function(){ toast(okMsg); };
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done, function(){ histCopyFallback(text); done(); });
      return;
    }
  } catch (e){}
  histCopyFallback(text); done();
}

function histCopyFallback(text){
  var ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); } catch (e){}
  document.body.removeChild(ta);
}

function refreshHistorySub(){
  var el = $("history-sub");
  if (!el) return;
  var n = RunHistory.list().length;
  el.textContent = n ? "已記 " + n + " 局" : "尚無紀錄";
}

function histListHtml(){
  var all = RunHistory.list();
  var list = all.filter(function(r){ return histFilter === "all" || r.mode === histFilter; });
  var cs = (typeof CloudSync !== "undefined" && CloudSync) ? CloudSync.status() : null;
  var h = "<div class='hist-filters' role='group' aria-label='篩選旅途'>" + HIST_FILTERS.map(function(f){
    return "<button type='button' class='btn ghost sys-btn hist-filter" + (histFilter === f[0] ? " on" : "") +
      "' data-hist-filter='" + f[0] + "' aria-pressed='" + (histFilter === f[0]) + "'>" + f[1] + "</button>";
  }).join("") + "</div>";
  h += sysNote("每走完一趟路（主試煉、酒館委託都算），霧會替你記下一頁。這台裝置保存最近 " + RunHistory.max + " 局" +
    (cs && cs.signedIn ? "，登入的旅人帳號會同步到雲端。" : "。到「旅人帳號」登入，可以在其他裝置看到同一本史冊。"));
  if (!list.length){
    h += "<p class='sys-note hist-empty'>" + (all.length ? "這個分類還沒有紀錄。" : "史冊還是空白的。走完一趟路，第一頁就會出現在這裡。") + "</p>";
  } else {
    h += "<ol class='hist-list'>" + list.map(function(r){
      var num = all.length - all.indexOf(r);
      var ch = r.character || {};
      return "<li><button type='button' class='hist-row' data-hist-open='" + esc(r.clientRunId) + "'>" +
        "<span class='hist-no'>第 " + num + " 局</span>" +
        "<span class='hist-main'><b>" + esc(ch.name || "無名旅人") + "</b>" +
        "<span class='sys-tag'>" + (r.mode === "tavern" ? "酒館委託" : "主試煉") + "</span>" +
        (r.score ? "<span class='sys-tag gold'>" + esc(r.score.grade || "—") + " · " + esc(r.score.total) + " 分</span>" : "") + "</span>" +
        "<span class='hist-sub'>" + esc(histEndingName(r)) + " · 碎片 " + esc(r.shards || 0) + " · " + esc(histDate(r.endedAt)) + "</span>" +
        "</button></li>";
    }).join("") + "</ol>";
  }
  var dev = RunHistory.devRuns();
  if (typeof location !== "undefined" && /[?&]dev=1\b/.test(location.search || "") && dev.length)
    h += sysNote("開發者模式：本次頁面另有 " + dev.length + " 局 dev 修改過的紀錄只留在記憶體，不寫入史冊、不上傳。");
  return h;
}

function openRunHistory(){
  openHomeModal("旅途史冊", histListHtml());
  bindHistoryList();
}

function bindHistoryList(){
  var body = $("home-modal-body");
  Array.prototype.forEach.call(body.querySelectorAll("[data-hist-filter]"), function(btn){
    btn.addEventListener("click", function(){
      histFilter = btn.getAttribute("data-hist-filter");
      body.innerHTML = histListHtml();
      bindHistoryList();
      var on = body.querySelector(".hist-filter.on");
      if (on) on.focus({ preventScroll:true });
    });
  });
  Array.prototype.forEach.call(body.querySelectorAll("[data-hist-open]"), function(btn){
    btn.addEventListener("click", function(){ openRunDetail(btn.getAttribute("data-hist-open")); });
  });
}

function openRunDetail(id){
  var r = RunHistory.get(id);
  if (!r){ openRunHistory(); return; }
  var body = $("home-modal-body");
  var h = "<button type='button' class='btn ghost sys-btn hist-back' data-hist-back='1'>← 回到史冊</button>";
  h += "<div class='sys-card hist-detail'><div class='sys-card-head'><b>" + esc(histEndingName(r)) + "</b>" +
    (r.score ? "<span class='sys-tag gold'>" + esc(r.score.grade || "—") + " · " + esc(r.score.total) + " 分</span>" : "") + "</div>";
  h += histRows(r).map(function(x){
    return "<div class='row'><span class='k'>" + esc(x[0]) + "</span><span>" + esc(x[1]) + "</span></div>";
  }).join("");
  if ((r.keyChoices || []).length)
    h += "<div class='row'><span class='k'>關鍵抉擇</span><span>" + r.keyChoices.map(function(k){
      return esc(typeof storyChoiceLine === "function" ? storyChoiceLine(k) : k); }).join("<br />") + "</span></div>";
  if ((r.echoes || []).length)
    h += "<div class='row'><span class='k'>霧記下的話</span><span>" + r.echoes.map(function(e){
      var label = (typeof ECHO_LABEL !== "undefined" && ECHO_LABEL[e.type]) || e.type || "";
      return "〈" + esc(label) + "〉「" + esc(e.text) + "」" + (e.region ? "（" + esc(e.region) + "）" : "");
    }).join("<br />") + "</span></div>";
  h += "</div><div class='hist-actions'>" +
    "<button type='button' class='btn sys-btn' data-hist-copy='text'>複製文字</button>" +
    "<button type='button' class='btn ghost sys-btn' data-hist-copy='json'>複製 JSON</button></div>";
  body.innerHTML = h;
  body.scrollTop = 0;
  body.querySelector("[data-hist-back]").addEventListener("click", openRunHistory);
  Array.prototype.forEach.call(body.querySelectorAll("[data-hist-copy]"), function(btn){
    btn.addEventListener("click", function(){
      if (btn.getAttribute("data-hist-copy") === "json") histCopy(JSON.stringify(r, null, 2), "已複製這一局的 JSON。");
      else histCopy(histText(r), "已複製這一局的文字紀錄。");
    });
  });
  body.querySelector("[data-hist-back]").focus({ preventScroll:true });
}
export { openRunHistory, refreshHistorySub, histText };
