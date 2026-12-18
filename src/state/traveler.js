/* 狀態層：旅人唯一 ID、舊檔遷移與新增旅人守衛。 */



/* v63：大廳按鈕中軸對齊＋同名新角色不套用舊檔案
成因一：v62 按鈕改 display:grid 卻沒定 grid-template-columns，
  隱含欄寬＝最寬子元素、欄位靠左，圖示/名稱/副標/小字各自在窄欄置中，
  視覺中心逐列左移（截圖歪斜）。修：單欄 minmax(0,1fr) 撐滿按鈕，
  子元素全寬置中，同一中軸。
成因二：新增旅人旗標只存在記憶體，且從試煉之門改創角表單時，
  grown 檔案會覆寫輸入（同名更看不出換了人），新角色被套成舊角色。
  修：旗標存 sessionStorage 跨導覽保留；表單與現行檔案不同（或同名
  但來歷/肖像不同）時先提示、再按一次建立全新同名角色，不套舊進度；
  旅人 ID 強制唯一，舊存檔缺 ID/重複 ID 自動遷移，同名檔案各自獨立。 */
(function(){

/* ---------- 大廳中軸 ---------- */
 



/* ---------- 旅人唯一 ID 與舊檔遷移 ---------- */
var seq = 0;
function newId(taken){
  var id;
  do {
    seq++;
    id = "t" + Date.now().toString(36) + seq.toString(36) +
      Math.floor(Math.random() * 0xffffffff).toString(36);
  } while (taken && taken[id]);
  return id;
}
function normalizeMeta(m){
  if (!m || !Array.isArray(m.travelers)) return m;
  var taken = {}, changed = false;
  m.travelers.forEach(function(t){
    if (!t || typeof t !== "object") return;
    if (!t.id || taken[t.id]){ t.id = newId(taken); changed = true; }
    taken[t.id] = 1;
  });
  if (!taken[m.activeId]){
    m.activeId = m.travelers.length ? m.travelers[0].id : null;
    changed = true;
  }
  if (changed && typeof saveMeta === "function") saveMeta(m);
  return m;
}
if (typeof loadMeta === "function"){
  
  registerHookStage("loadMeta", "state/traveler:loadMeta#1", 54.000, function(next){
    return function(){ return normalizeMeta(next.apply(this, arguments)); };
  });
}
if (typeof travelerFromSave === "function"){
  
  registerHookStage("travelerFromSave", "state/traveler:travelerFromSave#2", 54.001, function(next){
    return function(sv){
    var t = next.apply(this, arguments);
    var taken = {};
    try { loadMeta().travelers.forEach(function(x){ taken[x.id] = 1; }); } catch(e){}
    t.id = newId(taken);
    return t;
  };
  });
}

/* ---------- 新增旗標跨導覽保留 ---------- */
var PKEY = "huixiang_pending_new_traveler63";
function setPending(on){
  try {
    if (on) SessionAdapter.set(PKEY, "1");
    else SessionAdapter.remove(PKEY);
  } catch(e){}
  if (typeof pendingNewTraveler !== "undefined") pendingNewTraveler = !!on;
}
function getPending(){
  try { return SessionAdapter.get(PKEY) === "1"; } catch(e){ return false; }
}
if (getPending() && typeof pendingNewTraveler !== "undefined") pendingNewTraveler = true;
document.addEventListener("click", function(e){
  var t = e.target;
  if (!t || !t.closest) return;
  if (t.closest('[data-sys="traveler-new"]') || t.closest("#btn-newchar")) setPending(true);
  else if (t.closest("#btn-trial-gate") || t.closest('[data-sys="traveler-switch"]') ||
           t.closest('[data-sys="main-trial"]')) setPending(false);
}, true);

/* ---------- 同名/改表單：先提示，再按建立新角色 ---------- */
function inputDiffers(t){
  if (!t) return false;
  var name = ($("char-name").value || "").trim();
  var bg = ($("char-bg").value || "").trim();
  return name !== (t.name || "") || bg !== (t.bg || "") ||
    (typeof selectedAvatar !== "undefined" && selectedAvatar !== (t.avatar || "student"));
}
function guardSummon(e){
  var btn = $("btn-summon");
  if (!btn || e.target !== btn) return;
  if (getPending() || (typeof pendingNewTraveler !== "undefined" && pendingNewTraveler)){
    setPending(true); /* 讓原 handler 讀到旗標；handler 會自行清掉記憶體旗標 */
    try { SessionAdapter.remove(PKEY); } catch(err){}
    return;
  }
  var m, active;
  try { m = loadMeta(); active = activeTraveler(m); } catch(err){ return; }
  if (!active || !m.travelers.length) return;
  var name = ($("char-name").value || "").trim() || "無名旅人";
  var sameName = m.travelers.filter(function(t){ return t.name === name; });
  var grown = !!(active.grown || active.level > 1 || (active.skills && active.skills.length));
  var edited = inputDiffers(active);
  var sameNameEdited = sameName.some(function(t){ return inputDiffers(t); });
  if (!((grown && edited) || sameNameEdited)) return;
  if (btn.dataset.confirmNew63 === "1"){
    delete btn.dataset.confirmNew63;
    if (m.travelers.length >= 3){
      e.stopImmediatePropagation(); e.preventDefault();
      toast("眾魂之座已滿（最多 3 名旅人），先到「眾魂之座」移除或切換。");
      return;
    }
    setPending(true);
    try { SessionAdapter.remove(PKEY); } catch(err){}
    return; /* 放行原 handler，以新旅人建檔 */
  }
  e.stopImmediatePropagation(); e.preventDefault();
  btn.dataset.confirmNew63 = "1";
  toast(sameName.length
    ? "已有同名旅人「" + name + "」。再按一次「接受召喚」將建立新的同名角色（不套用舊進度/屬性/肖像）；想沿用舊角色請到「眾魂之座」切換。"
    : "創角內容與目前旅人「" + active.name + "」不同。再按一次「接受召喚」將建立新角色（不套用舊進度）；想沿用請改回原內容或到「眾魂之座」切換。");
}
document.addEventListener("click", guardSummon, true);
/* 表單再改動就取消確認，避免誤建 */
["char-name", "char-bg"].forEach(function(id){
  var el = $(id);
  if (el) el.addEventListener("input", function(){
    var b = $("btn-summon"); if (b){ delete b.dataset.confirmNew63; delete b.dataset.emptyOk; }
  });
});

/* ---------- newRun 守衛：新增不得落回舊檔案 ---------- */
if (typeof newRun === "function"){
  
  registerHookStage("newRun", "state/traveler:newRun#3", 54.002, function(next){
    return function(seedStr, charInput, opts){
    opts = opts || {};
    if (opts.newTraveler){
      var before = {};
      try { loadMeta().travelers.forEach(function(t){ before[t.id] = 1; }); } catch(e){}
      if (Object.keys(before).length >= 3){
        toast("眾魂之座已滿（最多 3 名旅人），先到「眾魂之座」移除或切換。");
        return false;
      }
      var r = next.apply(this, arguments);
      if (r !== false && S && before[S.travelerId]){
        /* 理論上不應發生；若發生，替新局換唯一 ID 並建檔，不污染舊檔案 */
        var m = loadMeta(), taken = {};
        m.travelers.forEach(function(t){ taken[t.id] = 1; });
        var prof = travelerFromSave({ charName:S.charName, charBg:S.charBg,
          identity:S.identity, stats:S.stats, traits:S.traits,
          weakness:S.weakness, level:1, xp:0, skills:[] });
        prof.id = newId(taken);
        m.travelers.push(prof); m.activeId = prof.id; saveMeta(m);
        S.travelerId = prof.id; S.level = 1; S.xp = 0; S.skills = [];
        if (typeof saveGame === "function") saveGame();
      }
      return r;
    }
    return next.apply(this, arguments);
  };
  });
}
})();
