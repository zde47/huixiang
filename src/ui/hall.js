/* 介面：霧的邊緣大廳與長期系統彈窗。 */

function refreshHallSystems(){
  var m = loadMeta(), t = activeTraveler(m);
  var sb = $("safebox-sub"), tv = $("travelers-sub"), gr = $("grace-sub");
  if (sb) sb.textContent = "匣中 " + m.safebox.items.length + "\u00a0/\u00a0" + m.safebox.cap + " 格";
  if (tv) tv.textContent = t ? (t.name + " · Lv." + t.level + "（" + m.travelers.length + "/3）") : "尚無旅人檔案";
  if (gr) gr.textContent = "恩賜點數 " + m.grace;
  var au = $("authority-sub");
  if (au) au.textContent = t ? (authorityPoints(t) ? "可領 " + authorityPoints(t) + " 份" : (Math.floor((t.level || 1) / 2) === 0 ? "Lv.2 解鎖" : "已領完")) : "記憶所留";
  refreshCreateNote(m);
  if (typeof refreshHistorySub === "function") refreshHistorySub(); /* Phase 2：旅途史冊局數 */
  if (typeof refreshAccountSub === "function") refreshAccountSub(); /* Phase 2：旅人帳號狀態 */
}

function queueText(m){
  if (!m.queue.length) return "";
  var counts = {};
  m.queue.forEach(function(q){ counts[q.name] = (counts[q.name] || 0) + 1; });
  return Object.keys(counts).map(function(n){ return n + "×" + counts[n]; }).join("、");
}

function refreshCreateNote(m){
  var el = $("create-note");
  if (!el) return;
  m = m || loadMeta();
  var t = activeTraveler(m), parts = [];
  if (pendingNewTraveler)
    parts.push("正在建立新的旅人檔案（眾魂之座 " + m.travelers.length + "/3），踏入白霧後存入座位。");
  else if (t)
    parts.push("目前旅人：<b>" + esc(t.name) + "</b> · Lv." + t.level +
      (t.grown ? "（等級與記憶烙印沿用成長）" : "（點選身分與靈魂三問後直接入霧）") +
      "。想換人，到大廳「眾魂之座」切換。");
  if (m.queue.length)
    parts.push("開局將帶入：" + esc(queueText(m)) + "（封存之匣取出／恩賜天平換得，帶入後消耗）。");
  el.innerHTML = parts.join("<br />");
  el.hidden = !parts.length;
}

function prefillFromTraveler(t){
  if (!t) return;
  if ($("char-name")) $("char-name").value = t.name || "";
  if ($("char-bg")) $("char-bg").value = t.bg || "";
  if (typeof selectGender === "function" && t.gender) selectGender(t.gender);
  selectAvatar(t.avatar || "student");
  setAllocFromStats(t.stats);
  refreshCreateNote();
}

/* ---------- 彈窗共用 ---------- */
function sysNote(html){ return "<p class='sys-note'>" + html + "</p>"; }

function bindModalButtons(){
  Array.prototype.forEach.call($("home-modal-body").querySelectorAll("[data-sys]"), function(btn){
    btn.addEventListener("click", function(){
      sysAction(btn.getAttribute("data-sys"), btn.getAttribute("data-arg"), btn);
    });
  });
}

function sysAction(act, arg, btn){
  if (act.indexOf("auth-") === 0){ authAction(act, arg); return; }
  var m = loadMeta();
  if (act === "main-trial"){
    closeHomeModal();
    pendingNewTraveler = false;
    openHallCreate(false);
    return;
  }
  if (act === "quest"){
    var hasSave = false;
    try { hasSave = !!StorageAdapter.get(SAVE_KEY); } catch(e){}
    if (hasSave && btn.getAttribute("data-confirm") !== "1"){
      var origText = btn.textContent;
      btn.setAttribute("data-confirm", "1");
      btn.textContent = "目前有一趟路進行中，接委託會覆蓋它——再按一次確認";
      clearTimeout(btn.__confirmTimer);
      btn.__confirmTimer = setTimeout(function(){
        if (btn.getAttribute("data-confirm") === "1"){
          btn.removeAttribute("data-confirm"); btn.textContent = origText;
        }
      }, 5000);
      return;
    }
    if (btn) clearTimeout(btn.__confirmTimer);
    closeHomeModal();
    startTavern(arg);
    return;
  }
  if (act === "safebox-out"){
    var i = Number(arg), name = m.safebox.items[i];
    if (name == null) return;
    m.safebox.items.splice(i, 1);
    m.queue.push({ name:name, from:"safebox" });
    saveMeta(m); openSafebox(); refreshHallSystems();
    toast("「" + name + "」已取出，將在下一趟路開局帶入。");
    return;
  }
  if (act === "queue-back"){
    var qi = Number(arg), q = m.queue[qi];
    if (!q || q.from !== "safebox") return;
    if (m.safebox.items.length >= m.safebox.cap){ toast("封存之匣已滿，放不回去。"); return; }
    m.queue.splice(qi, 1);
    m.safebox.items.push(q.name);
    saveMeta(m); openSafebox(); refreshHallSystems();
    return;
  }
  if (act === "safebox-expand"){
    var cost = SAFEBOX_EXPAND[m.safebox.cap];
    if (!cost) return;
    if (m.grace < cost){ toast("恩賜點數不足（需要 " + cost + "，現有 " + m.grace + "）。"); return; }
    m.grace -= cost;
    m.safebox.cap += 2;
    saveMeta(m); openSafebox(); refreshHallSystems();
    toast("封存之匣擴充為 " + m.safebox.cap + " 格。");
    return;
  }
  if (act === "traveler-switch"){
    m.activeId = arg; saveMeta(m);
    pendingNewTraveler = false;
    prefillFromTraveler(activeTraveler(m));
    openTravelers(); refreshHallSystems();
    toast("已切換為「" + activeTraveler(m).name + "」，之後的旅程將沿用其成長。");
    return;
  }
  if (act === "traveler-remove"){
    var gone = null;
    m.travelers.forEach(function(x){ if (x.id === arg) gone = x; });
    if (!gone) return;
    var runOf = null;
    try { var sv0 = JSON.parse(StorageAdapter.get(SAVE_KEY) || "null"); runOf = sv0 ? sv0.travelerId : null; } catch(e){}
    if (btn && btn.getAttribute("data-confirm") !== "1"){
      btn.setAttribute("data-confirm", "1");
      btn.textContent = runOf === arg
        ? "「" + gone.name + "」還有一趟路沒走完，移除會一併抹去——再按一次確認"
        : "移除後無法復原——再按一次確認";
      return;
    }
    m.travelers = m.travelers.filter(function(x){ return x.id !== arg; });
    if (m.activeId === arg) m.activeId = m.travelers.length ? m.travelers[0].id : null;
    saveMeta(m);
    if (runOf === arg){ try { StorageAdapter.remove(SAVE_KEY); } catch(e){} }
    try { refreshPrevNote(); } catch(e){}
    if (m.activeId) prefillFromTraveler(activeTraveler(m));
    openTravelers(); refreshHallSystems();
    toast("「" + gone.name + "」的檔案已從眾魂之座移除。");
    return;
  }
  if (act === "traveler-new"){
    if (m.travelers.length >= 3){ toast("眾魂之座已滿（最多 3 名旅人），先移除一位。"); return; }
    pendingNewTraveler = true;
    closeHomeModal();
    if ($("char-name")) $("char-name").value = "";
    if ($("char-bg")) $("char-bg").value = "";
    if ($("seed-input")) $("seed-input").value = "";
    if (typeof renderIdentityPreview === "function") renderIdentityPreview();
    if (typeof renderSoulQuestions === "function") renderSoulQuestions();
    refreshCreateNote(m);
    openHallCreate(false);
    return;
  }
  if (act === "grace-buy"){
    var it = GRACE_SHOP[Number(arg)];
    if (!it) return;
    if (m.grace < it.price){ toast("恩賜點數不足（需要 " + it.price + "，現有 " + m.grace + "）。"); return; }
    if (it.unique && m.queue.some(function(q){ return q.name === it.name; })){
      toast("「" + it.name + "」已在開局帶入清單裡，限一件。"); return;
    }
    m.grace -= it.price;
    m.queue.push({ name:it.name, from:"grace" });
    saveMeta(m); openGraceShop(); refreshHallSystems();
    toast("換得「" + it.name + "」，下一趟路開局帶入。");
    return;
  }
}

/* ---------- 他界之門 ---------- */
var QUEST_DAYS = { cat:3, herb:3, slime:4, letter:3 };

var DAY_PARTS = ["清晨", "午後", "入夜"];

var NUM_ZH = ["零","一","二","三","四","五","六","七","八","九","十"];

function questDays(id){ return QUEST_DAYS[id] || 3; }

function tavernClock(slots){
  var s = slots == null ? (S.qSlots || 0) : slots;
  return "第 " + (Math.floor(s / 3) + 1) + " 天 · " + DAY_PARTS[s % 3];
}

function q0Days(){ var q = questById(S.quest); return q.client + "要你在" + NUM_ZH[questDays(S.quest)] + "天內辦好。"; }

function tavernDaysLeftText(){
  var left = questDays(S.quest) * 3 - (S.qSlots || 0);
  if (left <= 0) return "期限已到";
  return "期限還剩 " + left + " 段時光";
}

function tavernTimeStep(ok, deltas){
  S.qSlots = (S.qSlots || 0) + (ok ? 1 : 2);
  var limit = questDays(S.quest) * 3;
  deltas.push({ t:"⧗ " + (ok ? "" : "多耗了一段時光 · ") + "到了" + tavernClock() +
    (S.qSlots >= limit ? "（期限已到）" : ""), up:ok });
  if (S.qSlots > limit || (S.qSlots >= limit && S.eventInRegion + 1 < 6)) S._questLate = true;
}

function openQuests(){
  var m = loadMeta(), t = activeTraveler(m), clears = (t && t.clears) || {};
  var done1 = TAVERN_QUESTS.filter(function(q){ return clears["quest-" + q.id]; }).length;
  var h = "<span class='locked-kicker'>他 界 之 門 · 旅 程 系 列</span>" +
    "<p class='locked-oracle'>「彼門之後，霧色殊異。」</p>" +
    sysNote("門後的旅程分成兩個系列。<b>酒館新手系列</b>是四件短委託，各有<b>天數期限</b>。" +
      "找貓依行動消耗時光，其餘委託判定成功走一段，失敗多耗一段。<b>霧中旅程系列</b>要走過三段共十六幕。" +
      "每位旅人<b>第一次通過</b>某場旅程，恩賜全額；之後再走同一場只算三成。" +
      (t ? "目前出發的旅人：<b>" + esc(t.name) + "</b> · Lv." + t.level + "。" : "尚無旅人檔案，將以創角表單的旅人出發。"));
  h += "<div class='series-head'><b>酒館新手系列</b><span class='sys-tag'>給剛到大陸的旅人</span>" +
    (t ? "<span class='sys-tag gold'>這位旅人已通過 " + done1 + " / " + TAVERN_QUESTS.length + "</span>" : "") + "</div>";
  h += TAVERN_QUESTS.map(function(q){
    var rec = m.quests[q.id] || {}, n = clears["quest-" + q.id] || 0, d = questDays(q.id);
    var accept = "<button type='button' class='btn sys-btn' data-sys='quest' data-arg='" + q.id + "'>接下委託 · " + esc(q.name) + "</button>";
    var controls = q.id === "cat" ? "<div class='cat-hall-actions'>" + accept +
      "<button type='button' class='btn ghost sys-btn cat-flow-open' aria-haspopup='dialog'>劇情路線</button></div>" : accept;
    return "<div class='sys-card'><div class='sys-card-head'><b>" + esc(q.name) + "</b>" +
      "<span class='sys-tag'>" + esc(q.client) + "</span>" +
      "<span class='sys-tag'>⧗ " + NUM_ZH[d] + "天內</span>" +
      (n ? "<span class='sys-tag'>已通過 " + n + " 次 · 再走只算三成</span>" : (t ? "<span class='sys-tag gold'>首次通過 · 恩賜全額</span>" : "")) +
      (rec.best ? "<span class='sys-tag gold'>最高判語 " + esc(rec.best) + "</span>" : "") + "</div>" +
      "<p>" + esc(q.desc) + "</p><p class='sys-reward'>" + esc(q.reward.replace("（約 6 幕）", "")) + (q.id === "cat" ? "（期限" : "（約 6 幕，期限") + NUM_ZH[d] + "天）</p>" +
      controls + "</div>";
  }).join("");
  var nMain = clears.main || 0;
  h += "<div class='series-head'><b>霧中旅程系列</b><span class='sys-tag'>主線模式</span>" +
    (t ? "<span class='sys-tag gold'>這位旅人已走完 " + nMain + " 次</span>" : "") + "</div>" +
    sysNote("回響大陸 · 現代遺憾之霧：三段共 16 幕，在六座沉沒的現代地區間分岔選擇，經歷個人夢魘三階段（看見、認清、選擇）與最後的霧的盡頭。" +
      (nMain ? "這位旅人已走完 " + nMain + " 次，再走只算三成。" : (t ? "首次完成 · 恩賜全額。" : "")) +
      "從大廳正中央的「入霧之門」出發。");
  openHomeModal("他界之門", h);
  bindModalButtons();
  $("home-modal-body").querySelector(".cat-flow-open").onclick = QuestActions.showHallFlow;
}

function startTavern(questId){
  var m = loadMeta(), t = activeTraveler(m);
  var ch = t ? { name:t.name, bg:t.bg, avatar:t.avatar, alloc:Object.assign({}, t.stats) }
             : currentCharInput();
  pendingNewTraveler = false;
  var previousRun = S, previousRng = RNG;
  if (newRun(randomSeed(), ch, { mode:"tavern", quest:questId, questCore:true }) === false){
    S = previousRun;
    RNG = previousRng;
    return;
  }
  showView("game");
  presentEvent();
  window.scrollTo(0, 0);
}

/* ---------- 封存之匣 ---------- */
function openSafebox(){
  var m = loadMeta(), cap = m.safebox.cap, items = m.safebox.items;
  var cost = SAFEBOX_EXPAND[cap];
  var h = "<span class='locked-kicker'>封 存 之 匣 · 跨 局 保 存</span>" +
    "<p class='locked-oracle'>「匣中所藏，乃不肯隨霧而逝之物。」</p>" +
    sysNote("結局時可以把背包道具存進匣裡（在結局頁操作），跨局保存；" +
      "開局前在這裡<b>取出帶入</b>，下一趟路（霧中主線或酒館委託）開始時就會進背包。容量 <b>" + cap + " 格</b>" +
      (cost ? "，可用恩賜點數擴充。" : "（已最大）。") + "目前恩賜點數 <b>" + m.grace + "</b>。");
  h += "<div class='sys-slots'>";
  for (var i = 0; i < cap; i++){
    if (i < items.length)
      h += "<div class='sys-slot'><span class='sys-slot-icon'>" + itemIcon(items[i]) + "</span>" +
        "<span class='sys-slot-name'>" + esc(items[i]) + "</span>" +
        "<span class='sys-slot-desc'>" + esc((ITEMS[items[i]] || {}).desc || "") + "</span>" +
        "<button type='button' class='btn ghost sys-btn' data-sys='safebox-out' data-arg='" + i + "'>取出帶入</button></div>";
    else
      h += "<div class='sys-slot empty'><span class='sys-slot-name'>空位</span>" +
        "<span class='sys-slot-desc'>結局時存入道具</span></div>";
  }
  h += "</div>";
  if (m.queue.length){
    h += "<h3 class='sys-h'>下一趟路開局帶入</h3>" + m.queue.map(function(q, qi){
      return "<div class='sys-row'><span>" + esc(q.name) + " <small>（" +
        (q.from === "safebox" ? "封存之匣取出" : "恩賜天平換得") + "）</small></span>" +
        (q.from === "safebox"
          ? "<button type='button' class='btn ghost sys-btn' data-sys='queue-back' data-arg='" + qi + "'>放回匣中</button>"
          : "<span class='sys-tag'>開局消耗</span>") + "</div>";
    }).join("");
  }
  if (cost)
    h += "<div class='sys-row'><span>擴充容量 " + cap + " → " + (cap + 2) + " 格</span>" +
      "<button type='button' class='btn sys-btn' data-sys='safebox-expand'" +
      (m.grace < cost ? " disabled" : "") + ">花 " + cost + " 恩賜點擴充" +
      (m.grace < cost ? "（點數不足，現有 " + m.grace + "）" : "") + "</button></div>";
  openHomeModal("封存之匣", h);
  bindModalButtons();
}

/* ---------- 眾魂之座 ---------- */
function openTravelers(){
  var m = loadMeta();
  var h = "<span class='locked-kicker'>眾 魂 之 座 · 多 名 旅 人</span>" +
    "<p class='locked-oracle'>「座位虛設，名猶未書——書下者，霧皆記之。」</p>" +
    sysNote("最多保存 <b>3 名旅人檔案</b>（名字、背景、肖像、屬性、等級經驗與技能各自獨立）。" +
      "在大廳切換目前旅人，進霧中主線或酒館委託都沿用其成長；舊存檔已自動遷移為第一名旅人。");
  h += "<div class='sys-seats'>";
  for (var i = 0; i < 3; i++){
    var t = m.travelers[i];
    if (!t){
      h += "<div class='sys-seat empty'><div class='sys-seat-name'>空座</div>" +
        "<p class='sys-note'>尚未書下名字。</p>" +
        "<button type='button' class='btn sys-btn' data-sys='traveler-new'>新增旅人</button></div>";
      continue;
    }
    var isActive = t.id === m.activeId;
    var statText = ATTRS.map(function(a){ return a + (t.stats[a] || 10); }).join(" ");
    var skillText = (t.skills && t.skills.length)
      ? t.skills.map(function(s){ return "〈" + s.name + "〉"; }).join("、") : "尚未學技能";
    h += "<div class='sys-seat" + (isActive ? " active" : "") + "'>" +
      "<div class='sys-seat-fig'>" + playerArt(t.avatar, t.gender) + "</div>" +
      "<div class='sys-seat-name'>" + esc(t.name) + " <small>Lv." + t.level + "</small></div>" +
      (isActive ? "<span class='sys-tag gold'>目前旅人</span>" : "") +
      "<p class='sys-note'>「" + esc(t.bg) + "」</p>" +
      "<p class='sys-note'>" + esc(statText) + " · 經驗 " + (t.xp || 0) + "<br />技能：" + esc(skillText) + "</p>" +
      (isActive ? ""
        : "<button type='button' class='btn sys-btn' data-sys='traveler-switch' data-arg='" + t.id + "'>切換為目前旅人</button>") +
      "<button type='button' class='btn ghost sys-btn' data-sys='traveler-remove' data-arg='" + t.id + "'>移除檔案</button>" +
      "</div>";
  }
  h += "</div>";
  openHomeModal("眾魂之座", h);
  bindModalButtons();
}

function authReportHtml(v, t, trades){
  var sk = authApplyTrades(v, trades);
  var mod = authBestMod(t, v.attr);
  var who = v.attr === "all" ? "最擅長的屬性" : ATTR_NAME[v.attr];
  var rows = [];
  rows.push("① 強度檢查：請求威力 +" + v.requested + "，Lv." + t.level + " 的上限 +" + v.maxBonus +
    (v.hits.length ? "（強度詞：" + v.hits.join("、") + "）" : "") + (v.over ? "，超出上限，權柄被削弱。" : "，在上限之內。"));
  v.seals.forEach(function(n){ rows.push("② 特殊能力：" + n); });
  rows.push("③ 對照技能庫：專精技能 +3（3 次、冷卻 2 幕）；任意判定 +2。這份權柄 " +
    (v.attr === "all" && !(v.attrs && v.attrs.length) ? "任意" : skillAttrName(v)) + "判定 +" + sk.bonus + "，" + sk.uses + " 次，冷卻 " + sk.cooldown + " 幕。");
  rows.push("④ 三種難度試擲（以" + who + "修正 " + fmtSigned(mod) + " 估算）：" +
    [["日常", 10], ["險境", 13], ["守護者", 16]].map(function(x){
      return x[0] + "（難度 " + x[1] + "）" + authRate(x[1], mod, 0) + "% → " + authRate(x[1], mod, sk.bonus) + "%";
    }).join("；") + "。");
  rows.push("⑤ 不同模式：霧中旅程 16 幕裡最多用 " + authUsesIn(16, sk.uses, sk.cooldown) + " 次；酒館委託約 6 幕，最多用 " +
    authUsesIn(6, sk.uses, sk.cooldown) + " 次。每一趟路開始時次數回滿。");
  if (sk.debuff) rows.push("⑥ 代價：" + sk.debuff + "。");
  if (v.effect) rows.push("⑦ 特色保留：" + v.effect.label + "——" +
    (v.effect.kind === "heal" ? "判定成功時回復 8 體力" : (v.effect.kind === "bond" ? "判定成功時羈絆 +1" : "判定成功時下一次判定 +1")) + "。");
  if (v.unlock) rows.push("⑧ 成長：" + v.unlock);
  var tradeBtns = AUTH_TRADES.map(function(tr){
    var on = trades.indexOf(tr.id) >= 0;
    var noUses = tr.id === "uses" && v.uses <= 1;
    return "<button type='button' class='btn ghost sys-btn" + (on ? " on" : "") + "' data-sys='auth-trade' data-arg='" + tr.id + "'" + (noUses ? " disabled" : "") + ">" +
      (on ? "✔ " : "") + (noUses ? "次數已達下限 1 次，不能再換" : tr.label + "，威力 +1") + "</button>";
  }).join("");
  return "<div class='verdict-card'><span class='vc-k'>天 平 裁 定</span>" +
    "<div class='vc-name'>〈" + esc(v.name) + "〉</div>" +
    "<div class='vc-row'>你寫下的本事：〈" + esc(v.originalName) + "〉" + esc(v.desc) + "</div>" +
    rows.map(function(r){ return "<div class='vc-row'>" + authRow(r) + "</div>"; }).join("") +
    "<div class='vc-row'><b>想要更強？</b>自己提出代價，天平最多讓你多 +1（上限 +" + (v.maxBonus + 1) + "）。</div>" +
    "<div class='auth-trades'>" + tradeBtns + "</div>" +
    "<div style='margin-top:12px;display:flex;gap:8px;flex-wrap:wrap'>" +
    "<button type='button' class='btn sys-btn' data-sys='auth-accept'>收下這份記憶烙印</button>" +
    "<button type='button' class='btn ghost sys-btn' data-sys='auth-back'>改寫描述</button>" +
    "<button type='button' class='btn ghost sys-btn' data-sys='auth-cancel'>取消</button></div></div>";
}

function authAction(act, arg){
  /* 其餘 auth-* 由下方權柄之座 hook 處理；這裡只留 auth-trade。 */
  var m = loadMeta(), t = activeTraveler(m);
  if (!t){ openAuthority(); return; }
  if (act === "auth-trade" && AUTH_V){
    var i = AUTH_V.trades.indexOf(arg);
    if (i >= 0) AUTH_V.trades.splice(i, 1);
    else if (AUTH_V.trades.length < 1) AUTH_V.trades.push(arg);
    else { AUTH_V.trades = [arg]; }
    openAuthority(); return;
  }
}

/* ---------- 恩賜天平 ---------- */
function openGraceShop(){
  var m = loadMeta();
  var h = "<span class='locked-kicker'>恩 賜 天 平 · 以 判 語 換 恩 賜</span>" +
    "<p class='locked-oracle'>「天平既醒，判語可易恩賜。」</p>" +
    sysNote("每一趟路的結算判語會換成<b>恩賜點數</b>累積（霧中主線判語分 ÷ 25，酒館委託依結算另計）。" +
      "在這裡換開局道具，下一趟路開始時帶入背包；點數不足不能買。目前恩賜點數 <b>" + m.grace + "</b>" +
      (m.graceEarned ? "（累計獲得 " + m.graceEarned + "）" : "") + "。");
  h += GRACE_SHOP.map(function(it, i){
    var owned = it.unique && m.queue.some(function(q){ return q.name === it.name; });
    var dis = m.grace < it.price || owned;
    return "<div class='sys-row'><span class='sys-shop-icon'>" +
      itemIcon(it.name) + "</span>" +
      "<span class='sys-shop-main'><b>" + esc(it.name) + "</b><br /><small>" + esc(it.desc) + "</small></span>" +
      "<button type='button' class='btn sys-btn' data-sys='grace-buy' data-arg='" + i + "'" +
      (dis ? " disabled" : "") + ">" + it.price + " 點換取" +
      (owned ? "（已在帶入清單）" : (m.grace < it.price ? "（點數不足）" : "")) + "</button></div>";
  }).join("");
  if (m.queue.length)
    h += sysNote("下一趟路開局帶入：" + esc(queueText(m)) + "。");
  var cost = SAFEBOX_EXPAND[m.safebox.cap];
  if (cost)
    h += sysNote("封存之匣擴充（" + m.safebox.cap + " → " + (m.safebox.cap + 2) + " 格）需 " + cost +
      " 點，在「封存之匣」裡操作。");
  openHomeModal("恩賜天平", h);
  bindModalButtons();
}

function renderLobbyCodex(){
  var el = $("codex-progress"); if (!el) return;
  var pr = codexProgress(loadCodex());
  el.textContent = "霧之所記 " + pr.got + "\u00a0/\u00a0" + pr.total;
}

function showHallHome(){
  var h = $("hall-home"), c = $("hall-create");
  if (h) h.hidden = false;
  if (c) c.hidden = true;
  var tt = $("btn-to-title"); if (tt) tt.hidden = false;
  refreshHallSystems();
}

function openHallCreate(focusName){
  var h = $("hall-home"), c = $("hall-create");
  if (h) h.hidden = true;
  if (c) c.hidden = false;
  var tt = $("btn-to-title"); if (tt) tt.hidden = true;
  refreshCreateNote();
  window.scrollTo(0, 0);
  if (focusName) $("char-name").focus({ preventScroll:true });
}

function goHome(animate){
  stopRecapPlay();
  closeDrawer();
  if (S && S.charName){
    $("char-name").value = S.charName;
    $("char-bg").value = S.charBg;
    selectAvatar(S.identity);
    setAllocFromStats(S.stats);
  }
  refreshPrevNote();
  showHallHome();
  if (animate) pageTransitionTo("start");
  else { showView("start"); window.scrollTo(0, 0); }
}

function openHomeModalCore(title, bodyHtml){ /* 公開 openHomeModal 由 ledger.js 單一定義（附版號註記）後呼叫此 Core */
  $("home-modal-title").textContent = title;
  $("home-modal-body").innerHTML = bodyHtml;
  $("home-modal").hidden = false;
  $("home-modal-close").focus({ preventScroll:true });
}

function closeHomeModal(){ $("home-modal").hidden = true; }

var HELP_HTML =
  "<div class='help-body'>" +
  "<h3>目標</h3><p>你是一名帶著某段遺憾被拉進白霧裡的現代旅人。沒有劍與魔法，只有原本的現代身分、隨身物件與記憶。走過三段共 16 幕（第 5、10、15 幕會收束進你自己的夢魘三階段：看見、認清、選擇），在霧的盡頭給出你的答案——離開會回到被拉進來的那一秒；體力歸零會倒在路上，心神歸零會忘記自己原本是誰。</p>" +
  "<h3>怎麼行動</h3><p>可以直接打字說你想做什麼——面對、交涉、觀察、使用隨身物件、離開都可以，也可以點選建議卡填入輸入框，改字後再行動。在個人夢魘裡可以回答細節、打字寫下稱呼或場景，也可以回答「想不起來」把細節留在霧裡。</p>" +
  "<h3>判定</h3><p>日常行動多半免判定；危險場面、關鍵抉擇、與魘交鋒會擲 d20 判定。寫出具體推理（地區線索＋結論）有機會免擲骰直接通過。致命檢定擲出大失敗（1）時會先詢問是否使用幸運硬幣重擲。</p>" +
  "<h3>地區之魘</h3><p>每座沉沒的地區深處都盤踞著一隻執念凝成的「魘」。面對魘共有四種打法：打（力/敏）、看穿（智/感，帶線索可直接點破）、說（魅）、逃（敏，累積逃避）。交鋒前可開啟「引用記憶細節」獲得判定 +3，代價是消耗 10 點心神（畫家「描摹」免消耗）。</p>" +
  "<h3>成長</h3><p>升級可提升屬性或獲得新特質；每升 2 級多一格記憶烙印，回大廳到「記憶烙印」挑選或自創技能，由規則天平平衡強度。背包、旅人、圖鑑與日誌都在畫面上方的手冊裡。</p>" +
  "<h3>裝備（手持、衣物、隨身）</h3><p>三個裝備格各裝一件生效（如折疊雨傘、厚外套、隨身物件等），在背包點選即可換裝，不花時間。</p>" +
  "<h3>他界之門（酒館委託）</h3><p>主線之外保留原本的酒館短篇委託：找貓、採藥、打史萊姆、送信四選一，每件約 6 幕，有天數期限與獨立獎勵。</p>" +
  "<h3>封存之匣 · 眾魂之座 · 恩賜天平</h3><p>結局頁可將背包道具存入封存之匣跨局帶入；眾魂之座可保存最多 3 名獨立旅人檔案；每趟路的結算判語換成恩賜點數，可在恩賜天平換取開局道具。所有結局、霧中之人與地區之魘都會收錄進殘響圖鑑。</p></div>";


/* ---------- 權柄之座（組員建議）：自創權柄進技能庫、已選可放回、改寫願望保留原文、技能庫可刪除、自創後清空 ---------- */
/* 頂層宣告：下方 IIFE 賦值實作；嚴格模式下未宣告賦值會在載入時拋 ReferenceError */
var openAuthority;
(function(){
  if (typeof authAction !== "function") return;
  var DRAFT = null, DEL = null, LIB_MAX = 12;
  function lib(t){
    t.customLib = t.customLib || [];
    /* 舊存檔：以前自創後直接帶在身上的權柄，補進技能庫，放回去也不會不見 */
    (t.skills || []).forEach(function(sk){
      if (sk.custom && !t.customLib.some(function(x){ return x.id === sk.id; })) t.customLib.push(JSON.parse(JSON.stringify(sk)));
    });
    return t.customLib;
  }
  function attrTxt(a){ return a === "all" ? "任意" : ATTR_NAME[a]; }
  function card(sk, pts, custom){
    var dis = pts ? "" : " disabled";
    var h = "<div class='auth-libcard'><button type='button' class='lvl-card sys-btn' data-sys='auth-lib' data-arg='" + esc(sk.id) + "'" + dis + ">" +
      "<span class='kind'>" + (custom ? "自 創" : "技 能 庫") + "</span><span class='mark'>" + esc(sk.icon || "✦") + "</span>" +
      "<span class='name'>" + esc(sk.name) + "</span><span class='desc'>" + esc(sk.desc || "") + "<br />" +
      attrTxt(sk.attr) + "判定 +" + sk.bonus + " · " + (sk.maxUses || sk.uses) + " 次 · 冷卻 " + sk.cooldown + " 幕" +
      (sk.debuff ? "<br />代價：" + esc(sk.debuff) : "") + "</span></button>";
    if (custom){
      h += DEL === sk.id
        ? "<div class='auth-del'><button type='button' class='btn ghost sys-btn' data-sys='auth-delok' data-arg='" + esc(sk.id) + "'>確定抹去〈" + esc(sk.name) + "〉</button>" +
          "<button type='button' class='btn ghost sys-btn' data-sys='auth-delno'>留著</button></div>"
        : "<div class='auth-del'><button type='button' class='btn ghost sys-btn' data-sys='auth-edit' data-arg='" + esc(sk.id) + "'>改寫</button>" +
          "<button type='button' class='btn ghost sys-btn' data-sys='auth-del' data-arg='" + esc(sk.id) + "'>從技能庫抹去</button></div>";
    }
    return h + "</div>";
  }
  openAuthority = function(){
    var m = loadMeta(), t = activeTraveler(m);
    var h = "<span class='locked-kicker'>記 憶 烙 印 · 經 驗 沉 澱</span><p class='locked-oracle'>「走過的路，都會留在手上。」</p>";
    if (!t){
      h += sysNote("眾魂之座還沒有旅人。先走一趟霧中旅程，讓記憶留下痕跡，再回來領取烙印。");
      openHomeModal("記憶烙印", h); bindModalButtons(); return;
    }
    var before = JSON.stringify(t.customLib || null), L = lib(t);
    if (JSON.stringify(L) !== before) saveMeta(m);
    if (AUTH_V){ h += authReportHtml(AUTH_V.v, t, AUTH_V.trades); openHomeModal("記憶烙印", h); bindModalButtons(); return; }
    var pts = authorityPoints(t), owned = t.skills || [];
    h += sysNote("旅人每升 2 級多一格記憶烙印。從技能庫挑選帶在身上；放回技能庫就能換一份。開局時次數回滿。" +
      "目前旅人 <b>" + esc(t.name) + "</b> Lv." + (t.level || 1) + "，還能挑 <b>" + pts + "</b> 份。");
    h += "<div class='sys-row'><span class='sys-shop-main'><b>帶在身上的烙印</b><br /><small>" +
      (owned.length ? owned.map(function(sk){
        return esc((sk.icon || "✦") + " " + sk.name) + "（" + (sk.attrs && sk.attrs.length ? skillAttrName(sk) : attrTxt(sk.attr)) + " +" + sk.bonus + " · " + (sk.maxUses || sk.uses) + " 次 · 冷卻 " + sk.cooldown + "）" +
          " <button type='button' class='btn ghost sys-btn auth-unpick' data-sys='auth-unpick' data-arg='" + esc(sk.id) + "'>放回技能庫</button>";
      }).join("<br />") : "還沒有。") + "</small></span></div>";
    if (!pts && Math.floor((t.level || 1) / 2) === 0){
      h += sysNote("升至 Lv.2 後解鎖第一格隨身烙印。");
    } else if (!pts && owned.length >= Math.floor((t.level || 1) / 2)){
      h += sysNote("下一份烙印在 Lv." + ((Math.floor((t.level || 1) / 2) + 1) * 2) + "。想換一份，先把身上的放回技能庫。");
    }
    var ids = owned.map(function(x){ return x.id; });
    var base = SKILL_LIBRARY.filter(function(x){ return ids.indexOf(x.id) < 0; });
    var mine = L.filter(function(x){ return ids.indexOf(x.id) < 0; });
    h += "<p class='sys-note'><b>技能庫</b>：" + (pts ? "挑一份帶在身上。" : (Math.floor((t.level || 1) / 2) === 0 ? "Lv.2 解鎖第一格後才能挑。" : "現在沒有空位，先放回一份才能挑。")) + "</p><div class='lvl-grid'>" +
      base.map(function(sk){ return card(sk, pts, false); }).join("") + mine.map(function(sk){ return card(sk, pts, true); }).join("") + "</div>";
    var d = DRAFT || { name:"", desc:"" };
    if (d.replaces){ var rp = L.filter(function(x){ return x.id === d.replaces; })[0]; if (rp) h += sysNote("正在改寫〈" + esc(rp.name) + "〉：重新交給規則天平裁定，接受後會取代技能庫裡原本那一份。"); }
    h += "<div class='skill-form'><b>自創記憶烙印</b>" +
      "<label for='auth-name'>技能名稱</label><input id='auth-name' type='text' maxlength='16' autocomplete='off' placeholder='例如：臨危冷靜' value='" + esc(d.name) + "' />" +
      "<label for='auth-desc'>技能描述（寫清楚它能做什麼）</label><textarea id='auth-desc' maxlength='120' placeholder='例如：深呼吸穩住慌亂，看清眼前細節'>" + esc(d.desc) + "</textarea>" +
      "<div style='margin-top:10px'><button type='button' class='btn sys-btn' data-sys='auth-eval'>交給規則天平裁定</button></div>" +
      "<p class='sys-note'>規則天平平衡後會放進技能庫，再從技能庫挑選帶上。太強的寫法會自動平衡，你也可以自己提出代價換更強。</p></div>";
    openHomeModal("記憶烙印", h); bindModalButtons();
  };
  
  registerHookStage("authAction", "ui/hall:authAction#1", 24.000, function(next){
    return function(act, arg){
    var m = loadMeta(), t = activeTraveler(m);
    if (!t){ openAuthority(); return; }
    var L = lib(t);
    if (act === "auth-lib"){
      if (!authorityPoints(t)){ toast(Math.floor((t.level || 1) / 2) === 0 ? "升至 Lv.2 後解鎖第一格隨身權柄。" : "現在沒有空位，先把身上的權柄放回技能庫。"); return; }
      var c = L.filter(function(x){ return x.id === arg; })[0];
      if (!c) return next(act, arg);
      if ((t.skills || []).some(function(x){ return x.id === c.id; })) return;
      var sk = JSON.parse(JSON.stringify(c)); sk.uses = sk.maxUses || sk.uses; sk.cdUntil = 0;
      t.skills = t.skills || []; t.skills.push(sk);
      t.grown = true; saveMeta(m); openAuthority(); refreshHallSystems();
      toast("你把權柄〈" + sk.name + "〉帶在身上。"); return;
    }
    if (act === "auth-unpick"){
      var s = (t.skills || []).filter(function(x){ return x.id === arg; })[0];
      if (!s) return;
      t.skills = t.skills.filter(function(x){ return x.id !== arg; });
      saveMeta(m); openAuthority(); refreshHallSystems();
      toast("〈" + s.name + "〉放回了技能庫。"); return;
    }
    if (act === "auth-del"){ DEL = arg; openAuthority(); return; }
    if (act === "auth-cancel"){ AUTH_V = null; DRAFT = null; openAuthority(); return; }
    if (act === "auth-edit"){
      var ed = L.filter(function(x){ return x.id === arg; })[0];
      if (ed && (t.skills || []).some(function(x){ return x.id === arg; })){ toast("先把〈" + ed.name + "〉放回技能庫，才能改寫。"); return; }
      if (ed){ AUTH_V = null; DRAFT = { name:ed.name, desc:ed.desc || "", replaces:ed.id }; }
      openAuthority(); return;
    }
    if (act === "auth-delno"){ DEL = null; openAuthority(); return; }
    if (act === "auth-delok"){
      var g = L.filter(function(x){ return x.id === arg; })[0];
      DEL = null;
      if (!g || (t.skills || []).some(function(x){ return x.id === arg; })){ openAuthority(); return; }
      t.customLib = L.filter(function(x){ return x.id !== arg; });
      saveMeta(m); openAuthority();
      toast("〈" + g.name + "〉從技能庫抹去了。"); return;
    }
    if (act === "auth-eval"){
      var name = stripTags(($("auth-name") || {}).value || "").trim();
      var desc = stripTags(($("auth-desc") || {}).value || "").trim();
      DRAFT = { name:name, desc:desc, replaces:(DRAFT && DRAFT.replaces) || null };
      if (!name || !desc){ toast("先寫下技能名稱與描述，才能交給規則天平裁定。"); return; }
      if (L.length >= LIB_MAX && !DRAFT.replaces){ toast("技能庫已經放滿了，先抹去一份自創權柄。"); return; }
      AUTH_V = { v:SkillEvaluator.evaluate(name, desc, t.level || 1), trades:[] };
      openAuthority(); return;
    }
    if (act === "auth-back"){
      if (AUTH_V && AUTH_V.v) DRAFT = { name:AUTH_V.v.originalName || (DRAFT && DRAFT.name) || "", desc:AUTH_V.v.desc || (DRAFT && DRAFT.desc) || "", replaces:(DRAFT && DRAFT.replaces) || null };
      AUTH_V = null; openAuthority(); return;
    }
    if (act === "auth-accept" && AUTH_V){
      var v = AUTH_V.v, k = authApplyTrades(v, AUTH_V.trades);
      if (DRAFT && DRAFT.replaces && !(t.skills || []).some(function(x){ return x.id === DRAFT.replaces; })) L = L.filter(function(x){ return x.id !== DRAFT.replaces; });
      L.push({ id:"custom-" + Date.now(), name:v.name, icon:"✦", attr:v.attr, bonus:k.bonus,
        uses:k.uses, maxUses:k.uses, cooldown:k.cooldown, cdUntil:0, desc:v.desc, debuff:k.debuff,
        effect:v.effect || null, attrs:v.attrs || null, custom:true, verdict:{ requested:v.requested, maxBonus:v.maxBonus, seals:v.seals, trades:AUTH_V.trades.slice() } });
      t.customLib = L; AUTH_V = null; DRAFT = null; saveMeta(m); openAuthority(); refreshHallSystems();
      toast("〈" + v.name + "〉放進了技能庫。"); return;
    }
    return next(act, arg);
  };
  });
})();

