/* 說書人之席：離席（無 LLM 規則之書）。 */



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
    try { return SessionAdapter.get(OFF_KEY) === "1"; } catch (e){ return !!Teller._off56; }
  }
  function setOff(v){
    Teller._off56 = !!v;
    try {
      if (v) SessionAdapter.set(OFF_KEY, "1");
      else SessionAdapter.remove(OFF_KEY);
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
    /* 未設金鑰且已離席／規則之書：沒有金鑰可清，收起「清除金鑰」，
       只留一顆已離席狀態鈕，避免兩顆看起來同功能。 */
    var clear = el("by-clear");
    if (clear){
      var hasKey = typeof ByokTeller === "object" && ByokTeller.configured && ByokTeller.configured();
      clear.hidden = !hasKey;
    }
    if (leave) leave.classList.toggle("seat-off", isOff());
    if (isOff()) setStatus(OFF_TEXT);
  }
  function leaveSeat(){
    pendingInvite = false; wasOffBeforeInvite = false;
    try { if (typeof ByokTeller === "object" && ByokTeller.clear) ByokTeller.clear(); } catch (e){}
    try {
      SessionAdapter.remove("huixiang_byok_v1");
      SessionAdapter.remove(VKEY);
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

  /* 離席閘門 stage：init／_post／tellerState55／NovelDesk.request
     的管線（client.js／novel.js）最外層先查 isOff，不再逐一包裝。 */
  if (typeof TellerPipeline === "object") TellerPipeline.isOff = isOff;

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
        try { SessionAdapter.remove(VKEY); } catch (e){}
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

  /* 不掛全頁觀察器：席位開啟與狀態切換時直接呼叫。 */
  window.__refreshSeatLeave = patchSeat56;
  patchSeat56();
  if (isOff()){ Teller.on = false; Teller.provider = null; }
  else Teller.init();
})();
