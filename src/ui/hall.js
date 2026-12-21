/* 介面：主神大廳與長期系統彈窗。 */

function refreshHallSystems(){
  var m = loadMeta(), t = activeTraveler(m);
  var sb = $("safebox-sub"), tv = $("travelers-sub"), gr = $("grace-sub");
  if (sb) sb.textContent = "匣中 " + m.safebox.items.length + "\u00a0/\u00a0" + m.safebox.cap + " 格";
  if (tv) tv.textContent = t ? (t.name + " · Lv." + t.level + "（" + m.travelers.length + "/3）") : "尚無旅人檔案";
  if (gr) gr.textContent = "恩賜點數 " + m.grace;
  var au = $("authority-sub");
  if (au) au.textContent = t ? (authorityPoints(t) ? "可領 " + authorityPoints(t) + " 份" : (Math.floor((t.level || 1) / 2) === 0 ? "Lv.2 解鎖" : "已領完")) : "主神賦予";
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
    parts.push("正在建立新的旅人檔案（眾魂之座 " + m.travelers.length + "/3），接受召喚後存入座位。");
  else if (t)
    parts.push("目前旅人：<b>" + esc(t.name) + "</b> · Lv." + t.level +
      (t.grown ? "（等級、技能與屬性沿用成長，屬性分配不另計）" : "（改名、換牌面與屬性分配會更新檔案）") +
      "。想換人，到大廳「眾魂之座」切換。");
  if (m.queue.length)
    parts.push("開局將帶入：" + esc(queueText(m)) + "（封存之匣取出／恩賜天平換得，帶入後消耗）。");
  el.innerHTML = parts.join("<br />");
  el.hidden = !parts.length;
}

function prefillFromTraveler(t){
  if (!t) return;
  $("char-name").value = t.name || "";
  $("char-bg").value = t.bg || "";
  selectAvatar(t.avatar || "student");
  setAllocFromStats(t.stats); ALLOC_TOUCHED = true;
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
    toast("已切換為「" + activeTraveler(m).name + "」，進試煉沿用其成長。");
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
    $("char-name").value = ""; $("char-bg").value = ""; $("seed-input").value = "";
    ALLOC = { "力":11, "敏":11, "智":12, "魅":11, "感":11 }; ALLOC_TOUCHED = false;
    renderAlloc(); refreshCreateNote(m);
    openHallCreate(true);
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
  var h = "<span class='locked-kicker'>他 界 之 門 · 試 煉 系 列</span>" +
    "<p class='locked-oracle'>「彼門之後，霧色殊異。」</p>" +
    sysNote("門後的試煉分成兩個系列。<b>酒館新手系列</b>是四件短委託，各有<b>天數期限</b>。" +
      "找貓依行動消耗時光，其餘委託判定成功走一段，失敗多耗一段。<b>碎片之路系列</b>要走過三個區域。" +
      "每位旅人<b>第一次通過</b>某場試煉，恩賜全額；之後再走同一場只算三成。" +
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
  h += "<div class='series-head'><b>碎片之路系列</b><span class='sys-tag'>主試煉</span>" +
    (t ? "<span class='sys-tag gold'>這位旅人已通過 " + nMain + " 次</span>" : "") + "</div>" +
    sysNote("回響大陸 · 三枚碎片：三個區域、三位守護者、三枚碎片，最後是歸還之門，約 16 幕。" +
      (nMain ? "這位旅人已通過 " + nMain + " 次，再走只算三成。" : (t ? "首次通過 · 恩賜全額。" : "")) +
      "從大廳正中央的試煉之門出發。");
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
      "開局前在這裡<b>取出帶入</b>，下一趟路（主試煉或酒館委託）開始時就會進背包。容量 <b>" + cap + " 格</b>" +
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
      "在大廳切換目前旅人，進主試煉或酒館委託都沿用其成長；舊存檔已自動遷移為第一名旅人。");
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
      "<div class='sys-seat-fig'>" + playerArt(t.avatar) + "</div>" +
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
  rows.push("⑤ 不同故事：碎片試煉 16 幕裡最多用 " + authUsesIn(16, sk.uses, sk.cooldown) + " 次；酒館委託約 6 幕，最多用 " +
    authUsesIn(6, sk.uses, sk.cooldown) + " 次。每一趟路開始時次數回滿。");
  if (sk.debuff) rows.push("⑥ 代價：" + sk.debuff + "。");
  if (v.effect) rows.push("⑦ 特色保留：" + v.effect.label + "——" +
    (v.effect.kind === "heal" ? "判定成功時回復 8 HP" : (v.effect.kind === "bond" ? "判定成功時羈絆 +1" : "判定成功時下一次判定 +1")) + "。");
  var tradeBtns = AUTH_TRADES.map(function(tr){
    var on = trades.indexOf(tr.id) >= 0;
    var noUses = tr.id === "uses" && v.uses <= 1;
    return "<button type='button' class='btn ghost sys-btn" + (on ? " on" : "") + "' data-sys='auth-trade' data-arg='" + tr.id + "'" + (noUses ? " disabled" : "") + ">" +
      (on ? "✔ " : "") + (noUses ? "次數已達下限 1 次，不能再換" : tr.label + "，威力 +1") + "</button>";
  }).join("");
  return "<div class='verdict-card'><span class='vc-k'>主 神 裁 定</span>" +
    "<div class='vc-name'>〈" + esc(v.name) + "〉</div>" +
    "<div class='vc-row'>你寫下的願望：〈" + esc(v.originalName) + "〉" + esc(v.desc) + "</div>" +
    rows.map(function(r){ return "<div class='vc-row'>" + authRow(r) + "</div>"; }).join("") +
    "<div class='vc-row'><b>想要更強？</b>自己提出代價，天平最多讓你多 +1（上限 +" + (v.maxBonus + 1) + "）。</div>" +
    "<div class='auth-trades'>" + tradeBtns + "</div>" +
    "<div style='margin-top:12px;display:flex;gap:8px;flex-wrap:wrap'>" +
    "<button type='button' class='btn sys-btn' data-sys='auth-accept'>接受這份權柄</button>" +
    "<button type='button' class='btn ghost sys-btn' data-sys='auth-back'>改寫願望</button>" +
    "<button type='button' class='btn ghost sys-btn' data-sys='auth-cancel'>取消</button></div></div>";
}

function authAction(act, arg){
  /* 其餘 auth-* 由下方權柄之座 hook 處理；這裡只留 auth-trade。 */
  var m = loadMeta(), t = activeTraveler(m);
  if (!t){ openAuthority(); return; }
  if (act === "auth-trade" && AUTH_V?.trades){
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
    sysNote("每一趟路的結算判語會換成<b>恩賜點數</b>累積（主試煉判語分 ÷ 25，酒館委託依結算另計）。" +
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
  "<h3>目標</h3><p>你被主神召喚，踏入試煉之地《回響大陸》：16 幕內走完 3 個區域（第一區 6 個事件，後兩區各 5 個），面對每區的守護者，集齊 3 枚歸還碎片，開啟歸還之門。HP 歸零會成為殘影，書提前合上。</p>" +
  "<h3>怎麼行動</h3><p>直接打字說你想怎麼做——交談、觀察、威脅、承諾、說謊、離開都可以；「不關我的事，我直接離開」也聽得懂。場景裡寫到的東西（銅齒輪、星塵碎片、水痕小路）都能碰；道具可以組合創意用法，例如把藥水混星塵粉當炸彈丟。也可以點建議卡填入輸入框，改字後再送出。聽不懂時，書會給你選項追問，不花時間。你的背景會被解析成特質與弱點，只在相關判定生效；說過的話會留下「回響」，霧中之人記得你做過什麼，也記得你問過什麼。</p>" +
  "<h3>判定</h3><p>日常行動多半免判定、直接推進（收穫打折）；有實質獎勵、危險、套話、關鍵抉擇與守護者試煉才擲 d20，每張建議卡下方標示為準。判定卡會先亮出 DC 與加值來源；失敗後若有命運骰子，會先顯示剛才擲出的點數再問你要不要重擲。寫出推理（證據＋結論）有機會直接跳過判定——抄建議卡原文不算。</p>" +
  "<h3>守護者試煉</h3><p>每位守護者會問一道試煉之問。回答時引用這片土地的殘響線索（證據）並說出你的結論，可直接通過；別區的線索不算，猜錯會被震退扣 HP 與判語。挑戰失敗不扣幕，但同一位守護者最多只能挑戰三次：每失敗一次，洞察 +1（最多 +2），威壓卻 -2，淨難度一次比一次高，還會多受一些傷、判語被扣；三次都失敗，守護者不再開門：你可以「以血換門」拿下碎片（最大 HP 永久 -15、判語重扣），或空手離開讓碎片落空。一般事件失敗也不是白走一趟：如果那一幕本身沒有損失，會折損 1 份補給（沒有補給就扣 4 HP）。HP 歸零就是迷失結局。</p>" +
  "<h3>成長</h3><p>升級可選屬性或新特質（卡片標示修正值變化），升級不會自動跳過一幕；每升 2 級，主神多給一份權柄，回大廳到「權柄之座」領：從技能庫選，或自己創一個，由主神用固定步驟裁定強度，太強的願望會被削弱或封印，也可以自己提出代價換更強。背包、旅人、圖鑑與日誌都在畫面上方的手冊裡；殘響圖鑑與本頁規矩，在大廳門前的圖示裡。</p>" +
  "<h3>裝備（武器、護具、飾物）</h3><p>武器、護具、飾物各有一格，只有裝在格上的那一件會生效，同一格的其他東西留在背包裡。開局會自動裝上手邊有的；之後在背包點道具按「換上」，或直接寫「換上鍛錘」「戴上護符」，換裝不花時間。護具能減輕判定失敗的傷害，較重的護具會讓敏捷判定稍差。</p>" +
  "<h3>他界之門（酒館委託）</h3><p>主試煉之外的短篇委託：找貓、採藥、打史萊姆、送信四選一，每件約 6 幕，用同一套自由輸入與判定。完成有結算判語、金幣與恩賜點數，旅人等級與技能也會成長。接委託會覆蓋目前進行中的一趟路，系統會先提醒你確認。</p>" +
  "<h3>封存之匣（保存道具）</h3><p>結局頁可以把背包道具存入匣中，跨局保存（容量 4 格，可用恩賜點數擴充到 6、8 格）。開局前在大廳「封存之匣」取出帶入，下一趟主試煉或酒館委託開始時就進背包；沒存入的道具會隨該趟路散去。</p>" +
  "<h3>眾魂之座（多名旅人）</h3><p>最多保存 3 名旅人檔案，名字、背景、肖像、屬性、等級經驗與技能各自獨立。在大廳切換目前旅人，進試煉沿用其成長；舊存檔已自動遷移為第一名旅人。結局頁「換一位旅人」或眾魂之座的空座，都可以新增旅人。</p>" +
  "<h3>恩賜天平（以判語換恩賜）</h3><p>每趟路的結算判語換成恩賜點數累積（主試煉判語分 ÷ 25，酒館委託依結算另計）。在大廳「恩賜天平」換補給、藥水、星塵粉、命運骰子等開局道具，價格明示、點數不足不能買，換得的道具下一趟路開局帶入。</p>" +
  "<h3>判語與收集</h3><p>每一趟路，主神都會落下 S/A/B/C 判語（守護者重試與推理猜錯會扣分）；路的盡頭、霧中之人、守護者與區域，會記進跨越每一趟路保存的殘響圖鑑（守護者共 6 位）。結局後可以翻開故事回顧逐頁重看，或把書放進書櫃回封面；複製冒險紀錄時，書脊會亮一下。</p></div>";


/* ---------- 權柄之座（組員建議）：自創權柄進技能庫、已選可放回、改寫願望保留原文、技能庫可刪除、自創後清空 ---------- */
/* 頂層宣告：下方 IIFE 賦值實作；嚴格模式下未宣告賦值會在載入時拋 ReferenceError */
var openAuthority;
(function(){
  if (typeof authAction !== "function") return;
  var DRAFT = null, DEL = null, LIB_MAX = 12;
  var authorityRequest = null;
  function proposalHtml(approved){
    var design = approved.design;
    var compared = approved.review.findings.map(function(finding){
      var event = /^E/.test(finding.eventId) ? AUTH_EVENT_NAMES[Number(finding.eventId.slice(1))-1] :
        { C01:"戰鬥後的精細操作",C02:"支撐後的救援",C03:"取證後的議價" }[finding.eventId];
      var reference = SKILL_LIBRARY.find(sk=>sk.id===finding.reference)?.name || "無技能";
      return "Lv." + finding.level + "・" + event + "・" + reference + "。" + finding.issue;
    });
    return "<div class='verdict-card'><h3>〈" + esc(design.name) + "〉</h3>" +
      sysNote("主神核准下列效果。可在新版找貓發動，每次從當階選用一項。") +
      design.stages.map(function(stage){
        return "<p><b>Lv." + stage.level + "</b>　" + esc(customStageText(stage)) + "</p>";
      }).join("") + sysNote(esc(design.verdict)) +
      compared.map(line=>sysNote(esc(line))).join("") +
      "<label for='auth-terms'>重新談判的條件</label><textarea id='auth-terms' maxlength='240' placeholder='寫下應調整的效果或願意承擔的代價'></textarea>" +
      "<div class='auth-trades'><button type='button' class='btn sys-btn' data-sys='auth-accept'>接受這份權柄</button>" +
      "<button type='button' class='btn ghost sys-btn' data-sys='auth-negotiate'>重新裁定</button>" +
      "<button type='button' class='btn ghost sys-btn' data-sys='auth-cancel'>取消草案</button></div>" +
      "<p role='status' id='auth-model-status'></p></div>";
  }
  async function requestAuthority(t, previous){
    if (authorityRequest) return;
    if (!Teller.on){ toast("說書人目前離線，已有的權柄仍可使用。"); return; }
    if (t.level < 2){ toast("升至 Lv.2 後才可提出權柄願望。"); return; }
    var status = $("auth-model-status");
    var request = { traveler:t.id, level:t.level, wish:DRAFT.desc };
    DRAFT.alternative = "";
    authorityRequest = request;
    status.textContent = "主神正在裁定並比對各階效果。";
    try {
      var response = await Teller._post("authority",{ request:{
        name:DRAFT.name,wish:DRAFT.desc,terms:DRAFT.terms || "",level:t.level,
        previous:previous?.design || null, owned:(t.skills || []).map(function(sk){
          var stage=customStage(sk.authority,t.level);
          return { name:sk.name,attr:sk.attr,bonus:sk.bonus,
            uses:stage?.uses || sk.maxUses, cooldown:stage?.cooldown || sk.cooldown,
            effects:stage?.effects.map(e=>e.type) || [],costs:stage?.costs || [] };
        })
      } },75000);
      if (authorityRequest !== request || !status.isConnected || $("home-modal").hidden ||
          activeTraveler(loadMeta())?.id !== request.traveler || activeTraveler(loadMeta())?.level !== request.level) return;
      if (response?.ok && verifiedAuthority(response.result,t.level,request.wish)){
        AUTH_V = { approved:response.result, traveler:t.id, level:t.level, wish:request.wish };
        openAuthority();
      } else {
        var authorityMessages={
          "authority-api":"說書人 API 呼叫失敗。可以稍後重試。",
          "authority-generation-format":"生成回覆格式不合格，技能尚未核定。",
          "authority-rules":"提案的效果、代價或成長規則超出引擎允許範圍。",
          "authority-balance":"程式無法在相關事件驗證提案有效，或偵測到過度優勢。",
          "authority-review-format":"獨立評審回覆缺少有效事件或比較依據。",
          "authority-review":"獨立評審要求調整。",
          "authority-context":"願望資料或重新談判的原草案無法驗證。",
          "authority-intent":"目前無法確認願望的核心與對象。",
          "authority-intent-mismatch":"目前的草案與願望不符，尚未核定。"
        };
        var authorityReasons={
          growth:"第一階須配合目前等級，後續每隔兩級成長。",
          "growth-core":"成長時至少保留前一階的一種核心效果。",
          bounds:"可縮小作用範圍、倍率或次數，並使用目錄支援的代價。",
          duplicate:"同一階不可重複列出同種效果或代價。",
          "resource-loop":"回復生命的權柄須採用其他代價，避免用回復抵銷自身消耗。",
          "brace-requires-root":"代替支撐物時需承擔至少兩幕的定身。",
          "unpriced-peak":"強效果需要明確代價，或限制為一次且至少冷卻三幕。",
          "unpriced-breadth":"同階有兩種效果時須有代價，且上限兩次。",
          "missing-execution-evidence":"至少一個相關事件須能實際發動每階效果。可調整距離、負重或適用對象。",
          "broad-dominance":"提案在多項相關事件都優於同級技能。可保留核心效果並限制使用頻率。"
        };
        var reasons = typeof response?.feedback === "string" ? response.feedback.split("、")
          .filter(code=>Object.hasOwn(authorityReasons,code)) : [];
        var details=Array.isArray(response?.details) ? response.details.slice(0,3).map(row=>{
          var field=safeRulingNote(row?.field), suggestion=safeRulingNote(row?.suggestion);
          function value(x){
            if (Array.isArray(x)) return x.map(value).filter(Boolean).join("、");
            if (x && typeof x==="object") return Object.entries(x).map(([k,v])=>safeRulingNote(k)+" "+value(v)).join("、");
            return typeof x==="number" ? String(x) : safeRulingNote(x) || "空白";
          }
          return field && suggestion ? field+" 目前為 "+value(row.actual)+"，允許 "+value(row.allowed)+"。"+suggestion : "";
        }).filter(Boolean).join(" ") : "";
        var note=safeRulingNote(response?.note || response?.result?.design?.verdict) ||
          details || reasons.map(code=>authorityReasons[code]).join(" ");
        rulingDiagnostic("authority",response?.stage || "result",response?.error || response?.result?.design?.kind || "invalid",
          { reasons:reasons,attempts:Array.isArray(response?.attempts) ? response.attempts.map(a=>({ phase:a.phase,error:a.error || a.outcome || "" })) : [] });
        status.textContent = ((response?.ok && ["unsupported","reject"].includes(response.result?.design?.kind)) ?
          "目前無法核定這個願望。" : authorityMessages[response?.error] || "核定結果無法驗證。") +
          (note ? " " + note : "") + (previous ? " 原草案仍可接受或重新談判。" : "");
        if (!previous && response?.ok && response.result?.design?.kind==="unsupported"){
          var alternative=safeRulingNote(response.result.alternative);
          if (alternative){
            DRAFT.alternative=alternative;
            var button=document.createElement("button");
            button.type="button";button.className="btn ghost sys-btn";button.dataset.sys="auth-alternative";
            button.textContent="以替代願望重新送審："+alternative;
            status.append(document.createElement("br"),button);
            button.addEventListener("click",()=>sysAction("auth-alternative",null,button));
          }
        }
      }
    } catch (err){
      if (authorityRequest === request) status.textContent = "說書人 API 連線失敗或逾時。可稍後重試。";
    } finally {
      if (authorityRequest === request) authorityRequest = null;
    }
  }
  function lib(t){
    t.customLib = t.customLib || [];
    /* 舊存檔：以前自創後直接帶在身上的權柄，補進技能庫，放回去也不會不見 */
    (t.skills || []).forEach(function(sk){
      if (sk.custom && !t.customLib.some(function(x){ return x.id === sk.id; })) t.customLib.push(JSON.parse(JSON.stringify(sk)));
    });
    return t.customLib;
  }
  function attrTxt(a){ return a === "all" ? "任意" : ATTR_NAME[a]; }
  function card(sk, pts, custom, level){
    var dis = pts ? "" : " disabled";
    var stage = customStage(sk.authority,level);
    var h = "<div class='auth-libcard'><button type='button' class='lvl-card sys-btn' data-sys='auth-lib' data-arg='" + esc(sk.id) + "'" + dis + ">" +
      "<span class='kind'>" + (custom ? "自 創" : "技 能 庫") + "</span><span class='mark'>" + esc(sk.icon || "✦") + "</span>" +
      "<span class='name'>" + esc(sk.name) + "</span><span class='desc'>" + (stage ?
      "Lv." + stage.level + " · " + esc(customStageText(stage)) + "<br />新版找貓" : esc(sk.desc || "") + "<br />" +
      attrTxt(sk.attr) + "判定 +" + sk.bonus + " · " + (sk.maxUses || sk.uses) + " 次 · 冷卻 " + sk.cooldown + " 幕" +
      (sk.debuff ? "<br />代價：" + esc(sk.debuff) : "")) + "</span></button>";
    if (custom){
      h += DEL === sk.id
        ? "<div class='auth-del'><button type='button' class='btn ghost sys-btn' data-sys='auth-delok' data-arg='" + esc(sk.id) + "'>確定抹去〈" + esc(sk.name) + "〉</button>" +
          "<button type='button' class='btn ghost sys-btn' data-sys='auth-delno'>留著</button></div>"
        : "<div class='auth-del'>" + (sk.authority ? "" : "<button type='button' class='btn ghost sys-btn' data-sys='auth-edit' data-arg='" + esc(sk.id) + "'>改寫</button>") +
          "<button type='button' class='btn ghost sys-btn' data-sys='auth-del' data-arg='" + esc(sk.id) + "'>從技能庫抹去</button></div>";
    }
    return h + "</div>";
  }
  openAuthority = function(){
    var m = loadMeta(), t = activeTraveler(m);
    var h = "<span class='locked-kicker'>權 柄 之 座 · 主 神 賦 予</span><p class='locked-oracle'>「走得越遠，我給得越多。」</p>";
    if (!t){
      h += sysNote("眾魂之座還沒有旅人。先走一趟試煉，讓霧記下你的名字，再回來領權柄。");
      openHomeModal("權柄之座", h); bindModalButtons(); return;
    }
    var before = JSON.stringify(t.customLib || null), L = lib(t);
    if (JSON.stringify(L) !== before) saveMeta(m);
    if (AUTH_V?.approved && (AUTH_V.traveler !== t.id || AUTH_V.level !== t.level)) { AUTH_V = null; DRAFT = null; }
    if (AUTH_V){
      h += AUTH_V.approved ? proposalHtml(AUTH_V.approved) : authReportHtml(AUTH_V.v,t,AUTH_V.trades);
      openHomeModal("權柄之座",h); bindModalButtons(); return;
    }
    var pts = authorityPoints(t), owned = t.skills || [];
    h += sysNote("旅人每升 2 級，主神多給一份權柄。從技能庫挑選帶在身上；放回技能庫就能換一份。帶在身上的權柄跟著這位旅人進每一趟試煉，開局時次數回滿。" +
      "目前旅人 <b>" + esc(t.name) + "</b> Lv." + (t.level || 1) + "，還能挑 <b>" + pts + "</b> 份。");
    h += "<div class='sys-row'><span class='sys-shop-main'><b>帶在身上的權柄</b><br /><small>" +
      (owned.length ? owned.map(function(sk){
        var stage = customStage(sk.authority,t.level);
        return esc((sk.icon || "✦") + " " + sk.name) + (stage ? "（Lv." + stage.level + "，新版找貓）" :
          "（" + (sk.attrs && sk.attrs.length ? skillAttrName(sk) : attrTxt(sk.attr)) + " +" + sk.bonus + " · " + (sk.maxUses || sk.uses) + " 次 · 冷卻 " + sk.cooldown + "）") +
          " <button type='button' class='btn ghost sys-btn auth-unpick' data-sys='auth-unpick' data-arg='" + esc(sk.id) + "'>放回技能庫</button>";
      }).join("<br />") : "還沒有。") + "</small></span></div>";
    if (!pts && Math.floor((t.level || 1) / 2) === 0){
      h += sysNote("升至 Lv.2 後解鎖第一格隨身權柄。");
    } else if (!pts && owned.length >= Math.floor((t.level || 1) / 2)){
      h += sysNote("下一份權柄在 Lv." + ((Math.floor((t.level || 1) / 2) + 1) * 2) + "。想換一份，先把身上的放回技能庫。");
    }
    var ids = owned.map(function(x){ return x.id; });
    var base = SKILL_LIBRARY.filter(function(x){ return ids.indexOf(x.id) < 0; });
    var mine = L.filter(function(x){ return ids.indexOf(x.id) < 0; });
    h += "<p class='sys-note'><b>技能庫</b>：" + (pts ? "挑一份帶在身上。" : (Math.floor((t.level || 1) / 2) === 0 ? "Lv.2 解鎖第一格後才能挑。" : "現在沒有空位，先放回一份才能挑。")) + "</p><div class='lvl-grid'>" +
      base.map(function(sk){ return card(sk, pts, false, t.level); }).join("") + mine.map(function(sk){ return card(sk, pts, true,t.level); }).join("") + "</div>";
    var d = DRAFT || { name:"", desc:"" };
    if (d.replaces){ var rp = L.filter(function(x){ return x.id === d.replaces; })[0]; if (rp) h += sysNote("正在改寫〈" + esc(rp.name) + "〉：重新交給規則天平裁定，接受後會取代技能庫裡原本那一份。"); }
    h += "<div class='skill-form'><b>自創權柄</b>" +
      "<label for='auth-name'>技能名稱</label><input id='auth-name' type='text' maxlength='24' autocomplete='off' value='" + esc(d.name) + "' />" +
      "<label for='auth-desc'>技能描述</label><textarea id='auth-desc' maxlength='240'>" + esc(d.desc) + "</textarea>" +
      "<label for='auth-terms'>願意承擔的代價（選填）</label><textarea id='auth-terms' maxlength='240'>" + esc(d.terms || "") + "</textarea>" +
      "<div class='auth-trades'><button type='button' class='btn sys-btn' data-sys='auth-create'>主神裁定與評審</button>" +
      "<button type='button' class='btn ghost sys-btn' data-sys='auth-eval'>離線規則天平</button></div>" +
      "<p role='status' id='auth-model-status'></p></div>";
    openHomeModal("權柄之座", h); bindModalButtons();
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
    if (act === "auth-cancel"){ authorityRequest = null; AUTH_V = null; DRAFT = null; openAuthority(); return; }
    if (act === "auth-alternative" && !authorityRequest && DRAFT?.alternative){
      DRAFT={ ...DRAFT,desc:DRAFT.alternative,alternative:"",terms:"" };
      AUTH_V=null;
      openAuthority();
      return requestAuthority(t,null);
    }
    if (act === "auth-edit"){
      var ed = L.filter(function(x){ return x.id === arg; })[0];
      if (ed?.authority) return;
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
    if (act === "auth-negotiate" && AUTH_V?.approved && AUTH_V.traveler === t.id && AUTH_V.level === t.level){
      if (authorityRequest) return;
      var terms = $("auth-terms").value.trim();
      if (!terms){ toast("請寫下想重新談判的條件。"); return; }
      DRAFT.terms = terms;
      return requestAuthority(t,AUTH_V.approved);
    }
    if (act === "auth-create" || act === "auth-eval"){
      if (authorityRequest) return;
      var name = stripTags(($("auth-name") || {}).value || "").trim();
      var desc = stripTags(($("auth-desc") || {}).value || "").trim();
      DRAFT = { name:name, desc:desc, terms:$("auth-terms").value.trim(), replaces:(DRAFT && DRAFT.replaces) || null };
      if (!name || !desc){ toast("先寫下技能名稱與描述，主神才能裁定。"); return; }
      if (L.length >= LIB_MAX && (act === "auth-create" || !DRAFT.replaces)){ toast("技能庫已經放滿了，先抹去一份自創權柄。"); return; }
      if (act === "auth-create") return requestAuthority(t,null);
      AUTH_V = { v:SkillEvaluator.evaluate(name, desc, t.level || 1), trades:[] };
      openAuthority(); return;
    }
    if (act === "auth-back"){
      if (AUTH_V && AUTH_V.v) DRAFT = { name:AUTH_V.v.originalName || (DRAFT && DRAFT.name) || "", desc:AUTH_V.v.desc || (DRAFT && DRAFT.desc) || "", replaces:(DRAFT && DRAFT.replaces) || null };
      AUTH_V = null; openAuthority(); return;
    }
    if (act === "auth-accept" && AUTH_V){
      if (AUTH_V.approved){
        if (authorityRequest || t.id !== AUTH_V.traveler || t.level !== AUTH_V.level || L.length >= LIB_MAX ||
            !verifiedAuthority(AUTH_V.approved,t.level,AUTH_V.wish)) return;
        var design = AUTH_V.approved.design;
        var signature = stages => JSON.stringify(stages.map(s=>[s.uses,s.cooldown,
          s.effects.map(e=>[e.type,e.attr,e.power,e.scope].join(":")).sort(),s.costs.map(c=>[c.type,c.amount].join(":")).sort()]));
        if (L.some(sk=>sk.authority && signature(sk.authority.stages) === signature(design.stages))){
          toast("技能庫已經保存相同的核定能力。"); return;
        }
        var entry = createCustomAuthority(design,"custom-" + newClientRunId());
        entry.review = AUTH_V.approved.review;
        entry.balanceVersion = AUTH_V.approved.balanceVersion;
        t.customLib = L.concat(entry);
        try { StorageAdapter.set(META_KEY,JSON.stringify(m)); }
        catch (err){ toast("這份權柄尚未存入。可以重試接受。"); return; }
        AUTH_V = null; DRAFT = null; openAuthority(); refreshHallSystems();
        toast("〈" + entry.name + "〉放進了技能庫。"); return;
      }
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

