
/* ============================================================
   v56 說書人之席離席（成因修）：
   v55「清除金鑰」只清 BYOK，隨後 Teller.init() 又回原有請法
   （server health／WebTeller pref）把 LLM 開回來，玩家回不到
   無 LLM。本層加明確「請說書人離席」：清 BYOK＋驗證標記、
   WebTeller pref 設 off、離席旗標擋住所有 init/_post/小說請求
   （含先前 health 非同步回呼），狀態顯示無說書人；主線與找貓
   自由輸入因 Teller.on=false 自然退規則引擎。重新請入座且
   驗證成功才解除旗標；驗證失敗若原本離席則恢復離席。
   ============================================================ */
(function(){
  if (typeof Teller !== "object") return;
  var OFF_KEY = "huixiang_teller_off_v1";
  var VKEY = "huixiang_byok_verified_v1";
  var OFF_TEXT = "說書人已離席。現在無說書人（無 LLM），由規則之書講述；主線與找貓自由輸入都照規則判讀。想再請說書人，照上面順序填金鑰入座即可。";
  var pendingInvite = false, wasOffBeforeInvite = false;

  function isOff(){
    try { return sessionStorage.getItem(OFF_KEY) === "1"; } catch (e){ return !!Teller._off56; }
  }
  function setOff(v){
    Teller._off56 = !!v;
    try {
      if (v) sessionStorage.setItem(OFF_KEY, "1");
      else sessionStorage.removeItem(OFF_KEY);
    } catch (e){}
  }
  function el(id){ return document.getElementById(id); }
  function setStatus(t){
    var s = el("by-status") || el("tc-status");
    if (s && s.textContent !== t) s.textContent = t;
  }
  function refreshSeatUI(){
    var leave = el("by-leave") || el("tc-leave");
    if (leave){
      leave.disabled = false;
      var lt = isOff() ? "已離席：無說書人（規則之書）" : "請說書人離席（無 LLM，規則之書）";
      if (leave.textContent !== lt) leave.textContent = lt;
      var ap = isOff() ? "true" : "false";
      if (leave.getAttribute("aria-pressed") !== ap) leave.setAttribute("aria-pressed", ap);
    }
    if (isOff()) setStatus(OFF_TEXT);
  }
  function leaveSeat(){
    pendingInvite = false; wasOffBeforeInvite = false;
    try { if (typeof ByokTeller === "object" && ByokTeller.clear) ByokTeller.clear(); } catch (e){}
    try {
      sessionStorage.removeItem("huixiang_byok_v1");
      sessionStorage.removeItem(VKEY);
    } catch (e){}
    try { if (typeof WebTeller === "object" && WebTeller.setPref) WebTeller.setPref("off"); } catch (e){}
    setOff(true);
    Teller.on = false;
    Teller.provider = null;
    Teller._misses = 0;
    Teller.missesByKind = {};
    Teller.lastError = null;
    Teller._disabled55 = false;
    Teller._disabledToast55 = false;
    var key = el("by-key");
    if (key){ key.value = ""; key.placeholder = "貼上金鑰"; }
    var sel = el("by-model");
    if (sel){ sel.innerHTML = "<option value=''>先測試連線，再選名號</option>"; sel.disabled = true; }
    var man = el("by-model-manual");
    if (man){ man.value = ""; man.disabled = true; }
    refreshSeatUI();
    setStatus(OFF_TEXT);
    try { if (typeof renderAll === "function" && typeof S === "object" && S && S.phase) renderAll(); } catch (e){}
    return true;
  }
  window.leaveTellerSeat56 = leaveSeat;
  Teller.leaveSeat = leaveSeat;
  Teller.isOff56 = isOff;

  /* 離席期間任何路徑都不得把 on 打開（含先前 health 非同步回呼） */
  try {
    var _on = !!Teller.on && !isOff();
    Object.defineProperty(Teller, "on", {
      configurable: true, enumerable: true,
      get: function(){ return isOff() ? false : _on; },
      set: function(v){ _on = isOff() ? false : !!v; }
    });
  } catch (e){ if (isOff()) Teller.on = false; }

  var prevInit56 = Teller.init;
  Teller.init = function(){
    if (isOff()){ Teller.on = false; Teller.provider = null; return; }
    return prevInit56.apply(this, arguments);
  };
  var prevPost56 = Teller._post;
  Teller._post = function(){
    if (isOff()){
      Teller.on = false;
      var e = new Error("teller-off"); e.code = "off";
      return Promise.reject(e);
    }
    return prevPost56.apply(this, arguments);
  };
  if (typeof Teller.tellerState55 === "function"){
    var prevState56 = Teller.tellerState55;
    Teller.tellerState55 = function(){ return isOff() ? "off" : prevState56.apply(this, arguments); };
  }
  if (typeof NovelDesk === "object" && NovelDesk.request){
    var prevNovel56 = NovelDesk.request;
    NovelDesk.request = function(src){
      if (isOff()) return Promise.resolve({ ok:false, error:"off" });
      return prevNovel56.apply(this, arguments);
    };
  }

  function ensureLeaveButton(anchorId, leaveId){
    var anchor = el(anchorId);
    if (!anchor || el(leaveId)) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "btn ghost"; b.id = leaveId;
    b.textContent = "請說書人離席（無 LLM，規則之書）";
    b.addEventListener("click", function(ev){
      ev.preventDefault(); ev.stopPropagation();
      leaveSeat();
    });
    if (anchor.parentNode) anchor.parentNode.appendChild(b);
  }
  function patchSeat56(){
    ensureLeaveButton("by-clear", "by-leave");
    ensureLeaveButton("tc-save", "tc-leave");
    refreshSeatUI();
    /* 重新入座驗證失敗：原本離席就恢復離席，不被原有請法接手 */
    var s = el("by-status");
    if (pendingInvite && s && /已設定但未驗證/.test(s.textContent)){
      pendingInvite = false;
      if (wasOffBeforeInvite){
        try { sessionStorage.removeItem(VKEY); } catch (e){}
        setOff(true); Teller.on = false; Teller.provider = null;
        s.textContent += " 已恢復離席，無說書人，由規則之書講述。";
        refreshSeatUI();
      }
    }
    if (pendingInvite && s && /已驗證，說書人已入座/.test(s.textContent)){
      pendingInvite = false; wasOffBeforeInvite = false;
      setOff(false);
      refreshSeatUI();
    }
  }

  /* capture 攔截：清除金鑰＝離席；請入座先解除旗標讓驗證能跑 */
  document.addEventListener("click", function(ev){
    var t = ev.target && ev.target.closest ? ev.target.closest("button") : null;
    if (!t) return;
    if (t.id === "by-clear"){
      ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
      leaveSeat();
      setStatus("已清除金鑰並離席。現在無說書人（無 LLM），由規則之書講述。");
    } else if (t.id === "by-save"){
      var keyEl = el("by-key");
      var hasKey = !!(keyEl && keyEl.value.trim()) ||
        (typeof ByokTeller === "object" && ByokTeller.configured && ByokTeller.configured());
      if (hasKey){
        wasOffBeforeInvite = isOff();
        pendingInvite = true;
        setOff(false); /* 驗證成功維持解除；失敗由 patchSeat56 恢復 */
      }
    } else if (t.id === "tc-save" || t.id === "tc-test"){
      var prov = el("tc-provider");
      if (prov && prov.value === "off"){
        /* 原有請法選規則之書：存檔後仍離席；先設旗標擋 recheck */
        setTimeout(leaveSeat, 0);
      } else if (prov) {
        setOff(false); pendingInvite = false;
      }
    }
  }, true);

  if (typeof MutationObserver === "function" && document.body){
    new MutationObserver(function(){ patchSeat56(); })
      .observe(document.body, { childList:true, subtree:true, characterData:true });
  }
  patchSeat56();
  if (isOff()){ Teller.on = false; Teller.provider = null; }
  else Teller.init();
})();

/* ============================================================
   v56 介面一致（產品規格）：
   開局三卡高度依內容（拿掉 aspect-ratio/min-height 撐高）、
   旅人卡拆來歷／特質弱點道具／屬性行；主線與支線（找貓等
   委託）卡片、按鈕、輸入、狀態列、對話框同規格。
   ============================================================ */
(function(){
  if (document.getElementById("ui56-style")) return;
  var st = document.createElement("style");
  st.id = "ui56-style";
  st.textContent = [
    /* 開局三卡緊湊 */
    "#view-summon{padding:12px 12px 28px!important}",
    "#view-summon .book-frame{padding:14px 14px 16px!important}",
    "#view-summon h1{font-size:1.28rem!important;line-height:1.35!important}",
    "#view-summon .sub{font-size:.86rem!important;margin:2px 0 10px!important;line-height:1.5!important}",
    "#view-summon .summon-stage{height:218px!important;margin-bottom:10px!important}",
    "#view-summon .summon-stage .hero{width:138px!important;bottom:8px!important}",
    "#summon-cards.cards{align-items:start!important;gap:10px!important}",
    "#summon-cards .card{aspect-ratio:auto!important;min-height:0!important;height:auto!important}",
    "#summon-cards .card .face{padding:12px 12px 13px!important;gap:6px!important;justify-content:flex-start!important;overflow:visible!important}",
    "#summon-cards .card .back{position:absolute!important;inset:0!important;justify-content:center!important}",
    "#summon-cards .card .front{position:relative!important;inset:auto!important;min-height:0!important;text-align:left!important;align-items:stretch!important}",
    "#summon-cards .kind{font-size:.72rem!important;letter-spacing:.24em!important;text-align:center!important}",
    "#summon-cards .name{font-size:1.12rem!important;line-height:1.3!important;text-align:center!important;overflow-wrap:anywhere!important}",
    "#summon-cards .fig{width:56px!important;height:56px!important;margin:0 auto!important;flex:0 0 auto!important}",
    "#summon-cards .fig .art-img{width:100%!important;height:100%!important;object-fit:cover!important}",
    "#summon-cards .desc{font-size:.84rem!important;line-height:1.55!important;color:var(--ink-soft)!important}",
    "#summon-cards .summon-bg{margin:0!important;text-align:center!important;color:var(--ink)!important;overflow-wrap:anywhere!important}",
    "#summon-cards .summon-meta{display:grid!important;gap:3px!important;margin-top:2px!important;font-family:'Noto Sans TC',sans-serif!important;font-size:.8rem!important;line-height:1.45!important;color:var(--ink-soft)!important}",
    "#summon-cards .summon-meta b{color:var(--gold)!important;font-weight:700!important;margin-right:6px!important;white-space:nowrap!important}",
    "#summon-cards .summon-stats{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:4px!important;margin-top:4px!important;padding-top:8px!important;border-top:1px solid var(--line-soft)!important}",
    "#summon-cards .summon-stats span{text-align:center!important;font-family:'Noto Sans TC',sans-serif!important;font-size:.8rem!important;line-height:1.35!important;color:var(--ink-soft)!important;white-space:nowrap!important}",
    "#summon-cards .summon-stats b{display:block!important;font-size:.72rem!important;color:var(--gold)!important}",
    "#summon-cards .summon-lines{margin:0!important;display:grid!important;gap:3px!important;text-align:center!important;overflow-wrap:anywhere!important}",
    "#view-summon #btn-enter{margin-top:10px!important;padding:11px!important;font-size:1.02rem!important;min-height:48px!important}",
    "@media (max-width:640px){",
    " #view-summon{padding:8px 8px 22px!important}#view-summon .book-frame{padding:11px 10px 12px!important}",
    " #view-summon .summon-stage{height:176px!important}#view-summon .summon-stage .hero{width:112px!important}",
    " #summon-cards.cards{grid-template-columns:minmax(0,1fr)!important;gap:8px!important}",
    " #summon-cards .card .front{padding:10px 12px 11px!important}",
    " #summon-cards .kind,#summon-cards .name,#summon-cards .summon-bg{text-align:left!important}",
    " #summon-cards .fig{width:46px!important;height:46px!important;margin:0!important}",
    " #summon-cards .summon-lines{text-align:left!important}",
    " #summon-cards .desc{font-size:.86rem!important}",
    "}",
    /* 主線／支線同規格：舞台、狀態列、對話、卡片、按鈕、輸入 */
    "html body #view-game .stage{height:min(46dvh,440px)!important;min-height:260px!important}",
    "html body #view-game .statusbar{font-size:.84rem!important;line-height:1.4!important;padding:6px 10px!important;gap:3px 10px!important;flex-wrap:wrap!important}",
    "html body #view-game .statusbar button{min-height:36px!important;padding:4px 10px!important;font-size:.82rem!important}",
    "html body #view-game .dialogue,html body #view-game #cat-scene-info{border:1px solid var(--line)!important;background:var(--paper-3)!important;padding:12px 14px!important;min-height:0!important;line-height:1.55!important}",
    "html body #view-game #cat-scene-info{border-bottom:none!important}",
    "html body #view-game .dialogue .d-title{font-size:.76rem!important;letter-spacing:.16em!important;margin-bottom:3px!important}",
    "html body #view-game .dialogue .d-text{font-size:1.02rem!important;line-height:1.6!important}",
    "html body #view-game .dialogue .d-sub{font-size:.82rem!important;line-height:1.5!important}",
    "html body #view-game .choices,html body #view-game[data-cat-view] #choices .cat-action-grid{gap:8px!important}",
    "html body #view-game .choices{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))!important}",
    "html body #view-game[data-cat-view] #choices .cat-action-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))!important}",
    "html body #view-game .choice-btn,html body #view-game[data-cat-view] #choices .cat-action-grid .choice-btn{min-height:48px!important;padding:10px 12px!important;font-size:.96rem!important;line-height:1.45!important;gap:8px!important;align-items:center!important}",
    "html body #view-game .choice-btn:disabled,html body #view-game[data-cat-view] #choices .cat-action-grid .choice-btn:disabled{opacity:.62!important;color:var(--ink-soft)!important}",
    "html body #view-game .choice-btn .note{font-size:.8rem!important;line-height:1.45!important}",
    "html body #view-game .suggest-grid{gap:8px!important}",
    "html body #view-game .suggest-card{min-height:0!important;padding:10px 12px!important;gap:4px!important}",
    "html body #view-game .suggest-card .stext{font-size:.96rem!important;line-height:1.5!important}",
    "html body #view-game .suggest-card .smeta{font-size:.78rem!important;line-height:1.45!important}",
    "html body #view-game .inputrow{gap:8px!important;margin-top:10px!important}",
    "html body #view-game .inputrow.big input,html body #view-game .inputrow input{min-height:48px!important;padding:10px 12px!important;font-size:1rem!important;line-height:1.4!important}",
    "html body #view-game .inputrow.big button,html body #view-game .inputrow button{min-height:48px!important;padding:0 18px!important;font-size:.98rem!important;white-space:nowrap!important}",
    "html body #view-game #quest-core-feedback{font-size:.82rem!important;line-height:1.45!important}",
    "@media (max-width:640px){",
    " html body #view-game .stage{height:38dvh!important;min-height:236px!important}",
    " html body #view-game .statusbar{font-size:.8rem!important;padding:5px 7px!important;gap:2px 7px!important}",
    " html body #view-game .statusbar button{min-height:34px!important;padding:3px 7px!important;font-size:.78rem!important}",
    " html body #view-game .dialogue,html body #view-game #cat-scene-info{padding:10px 11px!important}",
    " html body #view-game .dialogue .d-text{font-size:.98rem!important}",
    " html body #view-game .choices,html body #view-game[data-cat-view] #choices .cat-action-grid,html body #view-game .suggest-grid{grid-template-columns:minmax(0,1fr)!important;gap:7px!important}",
    " html body #view-game .choice-btn,html body #view-game[data-cat-view] #choices .cat-action-grid .choice-btn{min-height:46px!important;padding:9px 11px!important;font-size:.94rem!important}",
    " html body #view-game .inputrow.big input,html body #view-game .inputrow input{min-height:46px!important;font-size:1rem!important}",
    " html body #view-game .inputrow.big button,html body #view-game .inputrow button{min-height:46px!important;padding:0 14px!important}",
    "}"
  ].join("\n");
  document.head.appendChild(st);
  /* 找貓樣式後注入時，把統一規格移到它之後，覆蓋順序才成立 */
  if (typeof MutationObserver === "function"){
    new MutationObserver(function(){
      var cat = document.getElementById("cat-view-style");
      if (cat && st.compareDocumentPosition(cat) & Node.DOCUMENT_POSITION_FOLLOWING)
        document.head.appendChild(st);
    }).observe(document.head, { childList:true });
  }

  function esc56(t){
    return String(t == null ? "" : t).replace(/[&<>"']/g, function(c){
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function compactSummon(){
    var box = document.getElementById("summon-cards");
    if (!box || typeof S !== "object" || !S) return;
    var cards = box.querySelectorAll(".card");
    if (cards.length !== 3) return;
    var ident = (typeof IDENTITIES !== "undefined" ? IDENTITIES : [])
      .filter(function(x){ return x.id === S.identity; })[0] || {};
    var traits = (S.traits || []).map(function(t){ return "〈" + t.name + "〉"; }).join(" ");
    var stats = (typeof ATTRS !== "undefined" ? ATTRS : []).map(function(a){
      return "<span><b>" + esc56(a) + "</b>" + esc56(S.stats && S.stats[a]) + "</span>";
    }).join("");
    var d0 = cards[0].querySelector(".desc");
    if (d0) d0.innerHTML =
      "<p class='summon-bg'>「" + esc56(S.charBg) + "」" +
      (S.bgCut ? "<br>（書頁劃掉了幾句不屬於來歷的話）" : "") + "</p>" +
      "<span class='summon-meta'>" +
      (traits ? "<span><b>特質</b>" + esc56(traits) + "</span>" : "") +
      (S.weakness ? "<span><b>弱點</b>〈" + esc56(S.weakness.name) + "〉</span>" : "") +
      (ident.item ? "<span><b>起始道具</b>〈" + esc56(ident.item) + "〉</span>" : "") +
      "</span>" +
      (stats ? "<span class='summon-stats'>" + stats + "</span>" : "");
    [1, 2].forEach(function(i){
      var d = cards[i].querySelector(".desc");
      if (!d) return;
      var lines = d.textContent.split("。").map(function(s){ return s.trim(); }).filter(Boolean);
      d.innerHTML = "<span class='summon-lines'>" + lines.map(function(s){
        return "<span>" + esc56(s) + "。</span>";
      }).join("") + "</span>";
    });
  }
  if (typeof showSummonReveal === "function"){
    var prevReveal56 = showSummonReveal;
    showSummonReveal = function(){
      var r = prevReveal56.apply(this, arguments);
      try { compactSummon(); } catch (e){}
      return r;
    };
  }
  window.__compactSummon56 = compactSummon;
})();
