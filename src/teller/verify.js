/* 說書人之席：入座驗證與失敗可見。 */



/* ============================================================
   v55 LLM P0+P1（成因修）：
   一、入座真測試：選定模型跑 intent+narrate 斷言通過才算已驗證；
       狀態分已設定未驗證／已驗證／已停用，換供應商清金鑰欄。
   二、失敗可見：lastError、分類計數、退場 toast 一次。
   三、保護代價句：ctx 帶 revealed/price、must_keep、protectedTail 補回。
   四、守護者 coreIdx 修復、問句短路不花判讀呼叫。
   五、技能明示規則天平非說書人；找貓明示只判讀自由輸入。
   ============================================================ */
(function(){
  if (typeof Teller !== "object") return;
  var VKEY = "huixiang_byok_verified_v1";
  var ERR55 = { key:"金鑰不對或無權限", model:"找不到這個名號", busy:"額度用完或太忙",
    timeout:"判讀逾時", format:"回覆格式不合格", "net-cors":"連不上（網路或 CORS）",
    http:"服務回了不尋常的答覆", bad:"這次沒說好", off:"還沒填金鑰",
    "quest-format":"找貓判讀格式不合格", "quest-context":"找貓情境過大" };
  function verifiedCfg(){
    try { return JSON.parse(SessionAdapter.get(VKEY) || "null"); } catch(e){ return null; }
  }
  function isVerified(){
    if (typeof ByokTeller !== "object" || !ByokTeller.configured()) return false;
    var c = ByokTeller.publicCfg(), v = verifiedCfg();
    return !!(v && c && v.provider === c.provider && v.model === c.model);
  }
  function setVerified(c){
    try {
      if (c) SessionAdapter.set(VKEY, JSON.stringify({ provider:c.provider, model:c.model }));
      else SessionAdapter.remove(VKEY);
    } catch(e){}
  }
  Teller.lastError = null;
  Teller.missesByKind = {};
  Teller._disabledToast55 = false;
  /* stage 註冊：公開函式只在 client.js 定義一次，這裡只填具名 stage */
  TellerPipeline.stateByok = function(teller){
    if (typeof ByokTeller === "object" && ByokTeller.configured())
      return teller.on ? (isVerified() ? "verified" : "configured") : (teller.lastError ? "disabled" : "configured");
    return teller.on ? "verified" : "off";
  };
  TellerPipeline.verifyGate = function(teller){
    return isVerified() && !teller._disabled55;
  };
  /* ctx 帶三表帳本：已揭曉與代價，模型不得重複揭曉或丟掉代價句 */
  TellerPipeline.ctxStory = function(teller, c){
    try {
      var st = (typeof Story53 === "object" && Story53.st) ? Story53.st() : null;
      c.story = { revealed: st ? Object.keys(st.revealed || {}) : [],
        price: !!(st && st.price), priceWarned: !!(st && st.priceWarned) };
    } catch(e){ c.story = { revealed:[], price:false }; }
  };
  var PRICE_TAIL = "碎片落進掌心時，你腦子裡有什麼輕輕斷了——媽媽在廚房喊你名字的聲音，水壺叫得尖，她喊的那個調子，你想不起來了。記得她會喊，記不得怎麼喊。";
  TellerPipeline.postPrepare = function(teller, kind, body){
    try {
      if (kind === "narrate"){
        var st = (typeof Story53 === "object" && Story53.st) ? Story53.st() : null;
        body.must_keep = body.must_keep || [];
        if (st && st.price && body.must_keep.indexOf(PRICE_TAIL) < 0) body.must_keep.push(PRICE_TAIL);
        if (body.template && body.template.indexOf("喊你名字") >= 0 && body.must_keep.indexOf(PRICE_TAIL) < 0)
          body.must_keep.push(PRICE_TAIL);
        if (!body.ctx) body.ctx = teller.ctx();
        if (body.ctx && !body.ctx.story) body.ctx.story = { revealed: st ? Object.keys(st.revealed || {}) : [], price: !!(st && st.price) };
      }
    } catch(e){}
  };
  TellerPipeline.postSettleOk = function(teller, kind, body, j){
    if (j && j.ok){
      teller.missesByKind[kind] = 0;
      if (kind === "narrate" && typeof j.text === "string" && body.must_keep){
        body.must_keep.forEach(function(t){
          if (t && j.text.indexOf("喊你名字") < 0) j.text += t; /* protectedTail */
        });
      }
      return j;
    }
    var code = (j && (j.error || j.reason)) || "bad";
    throw Object.assign(new Error(code), { code:code });
  };
  TellerPipeline.postSettleErr = function(teller, kind, e){
    var code = (e && e.code) || (e && /timeout/i.test(e.message || "") ? "timeout" : "bad");
    teller.lastError = { kind:kind, code:code, at:Date.now() };
    teller.missesByKind[kind] = (teller.missesByKind[kind] || 0) + 1;
    var total = Object.keys(teller.missesByKind).reduce(function(a,k){ return a + teller.missesByKind[k]; }, 0);
    if ((teller._misses >= 4 || total >= 4) && teller.on){
      teller.on = false; teller._disabled55 = true;
      if (!teller._disabledToast55){
        teller._disabledToast55 = true;
        if (typeof toast === "function")
          toast("說書人連續失手（" + (ERR55[code] || code) + "），已停用，接下來由規則之書講述。可到說書人之席重新驗證。");
      }
    }
    throw e;
  };
  /* 守護者 coreIdx：tellCore 被去重改寫找不到時，整段當 template 改寫，不靜默失效 */
  TellerPipeline.narrateAdjust = function(entry, core, coreIdx, cfg, outcome, deltas, invBefore){
    if (entry && coreIdx < 0 && entry.t)
      return [entry, entry.t, 0, cfg, outcome, deltas, invBefore];
    return null;
  };
  /* 守護者問句短路：不先花一次判讀再丟棄 */
  TellerPipeline.routeGuardianQuestion = function(teller, raw){
    var text = String(raw || "").trim();
    if (typeof S === "object" && S && S.phase === "guardian" &&
        /(嗎|呢|為什麼|為何|怎麼|什麼|誰|哪裡|是不是|可不可以|能不能)[？?。\s]*$/.test(text) &&
        typeof handleFreeInner === "function"){
      try { handleFreeInner(text); } catch(err){ if (typeof recoverFromError === "function") recoverFromError(err); }
      if (typeof scrollDialogue === "function") scrollDialogue();
      return true;
    }
    return false;
  };
  /* 入座真測試 */
  async function verifySeat(provider, model, key, status){
    var finishInvite = TellerPipeline.beginByokInvite?.();
    setVerified(null);
    Teller.on = false;
    ByokTeller.set({ provider:provider, model:model, key:key });
    var stage = "判讀";
    status("正在驗證說書人判讀……");
    var ctx = { phase:"explore", inventory:[], all_items:[], other_guardians:[], story:{ revealed:[], price:false } };
    try {
      var intent = await ByokTeller.call("intent", { text:"我仔細觀察四周的霧", ctx:ctx }, 30000);
      if (finishInvite?.() === false) return false;
      if (!intent?.ok || !intent.result?.kind) throw Object.assign(new Error("format"), { code:"format" });
      stage = "敘事";
      status("判讀已通過，正在驗證敘事……");
      var narration = await ByokTeller.call("narrate", { ctx:ctx, input:"我仔細觀察四周的霧",
        template:"你蹲下來，霧貼著地面慢慢流，遠處有水聲。你把手按在濕冷的石頭上，等霧散開一點。",
        outcome:"成功", gained:[], lost:[], changes:[] }, 30000);
      if (!narration?.ok || typeof narration.text !== "string" || narration.text.length < 8)
        throw Object.assign(new Error("format"), { code:"format" });
      if (finishInvite?.(true) === false) return false;
      setVerified({ provider:provider, model:model });
      Teller._misses = 0; Teller.missesByKind = {}; Teller.lastError = null;
      Teller._disabled55 = false; Teller._disabledToast55 = false; Teller.init();
      status("已驗證，說書人已入座（" + ByokTeller.PROVIDERS[provider].label + "・" + model + "），接下來的旅程由他來說。找貓委託只判讀自由輸入，場景敘事仍照書中寫好的文字。");
      return true;
    } catch(e){
      if (finishInvite?.() === false) return false;
      var code = (e && e.code) || "bad";
      var diagnostic = [stage + "驗證失敗"];
      if (e?.httpStatus) diagnostic.push("HTTP " + e.httpStatus);
      if (e?.providerStatus) diagnostic.push(e.providerStatus);
      Teller.lastError = { kind:"verify",code:code,stage:stage,httpStatus:e?.httpStatus,providerStatus:e?.providerStatus,at:Date.now() };
      setVerified(null); Teller.on = false;
      var retry = e?.retryAfter > 0 ? "。供應商建議等待 " + e.retryAfter + " 秒" : "";
      status("已設定但未驗證（" + diagnostic.join(" · ") + "）。" +
        (e?.hint || ERR55[code] || code) + retry + "。旅程由規則之書講述。");
      return false;
    }
  }
  window.__verifySeat55 = verifySeat;
  /* 設定介面守衛：換供應商清金鑰、入座攔截真測試、狀態分級文案 */
  function patchSeat(){
    var prov = document.getElementById("by-provider");
    var keyEl = document.getElementById("by-key");
    var save = document.getElementById("by-save");
    var statusEl = document.getElementById("by-status");
    if (!prov || prov.__v55) return;
    prov.__v55 = 1;
    prov.addEventListener("change", function(){
      if (keyEl){ keyEl.value = ""; keyEl.placeholder = "貼上這家的金鑰"; }
      setVerified(null);
    }, true);
    if (statusEl && typeof ByokTeller === "object" && ByokTeller.configured() && !isVerified())
      statusEl.textContent = "已設定但未驗證：請照順序測試並請入座，通過判讀與敘事驗證後才由說書人講述；在此之前由規則之書講述。";
    if (save){
      save.addEventListener("click", function(ev){
        var provider = prov.value;
        var key = keyEl ? keyEl.value.trim() : "";
        var cur = ByokTeller._load();
        if (!key && cur && cur.provider === provider) key = cur.key;
        if (!key) return; /* 交原介面提示 */
        ev.preventDefault(); ev.stopImmediatePropagation();
        var man = document.getElementById("by-model-manual");
        var sel = document.getElementById("by-model");
        var model = (man && man.value.trim()) || (sel && sel.value) || ByokTeller.PROVIDERS[provider].model;
        if (/\s/.test(key) || key.length < 8){
          if (statusEl) statusEl.textContent = "金鑰格式看起來不對（太短，或含空白）。";
          return;
        }
        save.disabled = true;
        verifySeat(provider, model, key, function(t){ if (statusEl) statusEl.textContent = t;
            if (typeof window.__refreshSeatLeave === "function") window.__refreshSeatLeave(); })
          .then(function(){ save.disabled = false; if (keyEl && keyEl.value.trim() === key){
              keyEl.value = "";
              if (ByokTeller.configured()) keyEl.placeholder = "已有一把金鑰，留空沿用";
            }
            if (typeof window.__refreshSeatLeave === "function") window.__refreshSeatLeave(); });
      }, true);
    }
  }
  /* 文案明示與找貓錯誤類別 */
  function patchText(){
    try {
      document.querySelectorAll(".sys-note,.hint-card,#by-status,#quest-core-feedback").forEach(function(el){
        if (el.__v55t === el.textContent) return;
        var t = el.textContent;
        t = t.replace(/連上了，這家有 (\d+) 位名號可挑。選好後按「請這位說書人」。/,
          "名號列表連上了，這家有 $1 位名號可挑（尚未驗證判讀）。選好後按「請這位說書人」，會再驗證判讀與敘事。");
        t = t.replace("說書人未能判讀，可以重試或使用固定選項。",
          "說書人未能判讀（" + (ERR55[Teller.lastError && Teller.lastError.code] || "格式不合格") + "），可以重試或使用固定選項。找貓只判讀自由輸入，敘事照書中文字。");
        if (t !== el.textContent) el.textContent = t;
        el.__v55t = el.textContent;
      });
    } catch(e){}
    patchSeat();
  }
  /* 不掛全頁觀察器：席位開啟與狀態切換時由 openSeat／狀態函式直接呼叫。 */
  window.__refreshSeatVerify = patchText;
  patchText();
  Teller.init();
})();
