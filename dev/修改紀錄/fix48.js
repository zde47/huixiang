/* ============================================================
   擴充（四十八）：說書人之席流程改序——先填金鑰、測試、再選模型
   - 順序：選供應商 → 填金鑰 → 按「測試連線」用金鑰呼叫供應商
     models 列表接口，成功把可用模型填入下拉選單（預選預設模型）
     → 選模型 → 按「請這位說書人」入座。
   - 測試失敗（金鑰/CORS/額度分開提示）時，模型下拉保留預設名號，
     另開放手動填寫欄位備援，不擋死。
   - 未測試就按請入座：先提示建議先測試，再按一次以預設名號入座。
   - 金鑰規則不變：只存 sessionStorage、不進存檔/日誌/錯誤訊息；
     測試階段金鑰只留在表單，按請入座才寫入 sessionStorage。
   - 清除金鑰、原有請法入口、失敗退規則引擎、防注入、存檔相容不變。
   ============================================================ */
(function(){
  if (typeof ByokTeller !== "object") return;

  /* ---- 用金鑰列出可用模型 ---- */
  ByokTeller.listModels = function(provider, key){
    var p = ByokTeller.PROVIDERS[provider];
    if (!p || !key){ var e0 = new Error("off"); e0.code = "off"; return Promise.reject(e0); }
    var headers = {};
    if (p.kind === "anthropic"){
      headers["x-api-key"] = key;
      headers["anthropic-version"] = "2023-06-01";
      headers["anthropic-dangerous-direct-browser-access"] = "true";
    } else {
      headers.authorization = "Bearer " + key;
      if (provider === "openrouter") headers["x-title"] = "huixiang";
    }
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function(){ if (ctl) ctl.abort(); }, 20000);
    var opt = { method:"GET", headers:headers };
    if (ctl) opt.signal = ctl.signal;
    function fail(code){ var e = new Error(code); e.code = code; throw e; }
    return fetch(p.base + "/models", opt).then(function(r){
      clearTimeout(timer);
      return r.json().catch(function(){ return null; }).then(function(j){
        if (!r.ok) fail(r.status === 401 || r.status === 403 ? "key" :
          r.status === 429 ? "busy" : r.status === 404 ? "model" : "http");
        var data = (j && Array.isArray(j.data)) ? j.data : [];
        var seen = {}, out = [];
        data.forEach(function(m){
          var id = String((m && (m.id || m.name)) || "").trim();
          if (provider === "gemini") id = id.replace(/^models\//, "");
          if (!id || seen[id]) return;
          seen[id] = 1;
          out.push({ id:id, label:String((m && (m.display_name || m.name)) || id).replace(/^models\//, "") });
        });
        if (!out.length) fail("format");
        return out;
      });
    }, function(){
      clearTimeout(timer);
      fail(ctl && ctl.signal.aborted ? "timeout" : "net-cors");
    });
  };

  /* ---- 說書人之席：新順序介面（取代四十七的介面，保留原有請法入口） ---- */
  var prevSeat = window.openTellerSeat; /* 四十七的介面，內含原有請法入口 */
  function el(id){ return document.getElementById(id); }
  var ERR = {
    key:"金鑰不對，或這把金鑰沒有權限。請檢查後再試，或換一家。",
    model:"這家服務找不到名號列表。可以手動填名號，或換一家。",
    busy:"這家服務現在太忙，或額度用完了，晚點再試。",
    timeout:"說書人想太久了，晚點再試一次。",
    format:"連上了，但名號列表讀不懂。可以手動填名號，或換一家。",
    http:"這家服務回了不尋常的答覆。可以手動填名號，或換一家。",
    "net-cors":"連不上這家服務：可能是網路問題，也可能是這家不允許瀏覽器直連（CORS）。請換一家試試（例如 Groq 或 OpenRouter）。",
    bad:"這次沒連好。可以再試一次，或手動填名號。",
    off:"還沒填金鑰。"
  };
  function seatHtml(){
    var cur = ByokTeller.publicCfg();
    var opts = Object.keys(ByokTeller.PROVIDERS).map(function(k){
      var p = ByokTeller.PROVIDERS[k];
      return "<option value='" + k + "'" + (cur && cur.provider === k ? " selected" : "") + ">" + esc(p.label) + "</option>";
    }).join("");
    return "<p class='sys-note'>說書人替你把擲骰的結果說成故事。成敗、數值和獎勵永遠由規則之書決定，說書人只負責把話說好。沒請說書人時，由規則之書照常講述，一樣能走完一整輪。</p>" +
      "<div class='skill-form tc-form'>" +
      "<p class='sys-note'><b>用自己的金鑰請說書人</b>：先選由誰來說、貼上金鑰，按「測試連線」確認連得上，再從名單裡挑一位名號請入座。金鑰只存在你的瀏覽器裡，關掉分頁就消失；不會上傳、不會寫進存檔。沒填金鑰，旅程照常由規則之書講述。</p>" +
      "<label for='by-provider'>一、由誰來說</label><select id='by-provider'>" + opts + "</select>" +
      "<label for='by-key'>二、金鑰（只存在你的瀏覽器，關分頁消失）</label>" +
      "<input id='by-key' type='password' maxlength='400' autocomplete='off' spellcheck='false' placeholder='" + (cur ? "已有一把金鑰，留空沿用" : "貼上金鑰") + "' />" +
      "<div class='tc-actions'><button type='button' class='btn' id='by-test'>三、測試連線</button></div>" +
      "<label for='by-model'>四、說書人名號（測試連線後從名單挑）</label>" +
      "<select id='by-model' disabled><option value=''>先測試連線，再選名號</option></select>" +
      "<label for='by-model-manual'>手動填名號（測試失敗時備援，填了以這個為準）</label>" +
      "<input id='by-model-manual' type='text' maxlength='120' autocomplete='off' spellcheck='false' disabled />" +
      "<div class='tc-actions'><button type='button' class='btn' id='by-save'>五、請這位說書人</button>" +
      "<button type='button' class='btn ghost' id='by-clear'>清除金鑰</button></div>" +
      "<p class='sys-note' id='by-status' role='status' aria-live='polite'>" + (cur ? "說書人已入座（" + esc(ByokTeller.PROVIDERS[cur.provider].label) + "・" + esc(cur.model) + "）。想換人，照上面順序重新請一次。" : "") + "</p>" +
      (typeof prevSeat === "function" ? "<div class='tc-actions'><button type='button' class='btn ghost' id='by-orig'>其他請法（原有設定）</button></div>" : "") +
      "</div>";
  }
  function openSeat(){
    openHomeModal("說書人之席", seatHtml());
    var tested = false, testFailed = false, warned = false;
    function status(t){ var e = el("by-status"); if (e) e.textContent = t; }
    function provider(){ return el("by-provider").value; }
    function readKey(){
      var key = el("by-key").value.trim();
      var cur = ByokTeller._load();
      if (!key && cur && cur.provider === provider()) key = cur.key;
      return key;
    }
    function resetModel(msg){
      tested = false; testFailed = false; warned = false;
      var sel = el("by-model");
      sel.innerHTML = "<option value=''>先測試連線，再選名號</option>";
      sel.disabled = true;
      var man = el("by-model-manual");
      man.value = ""; man.disabled = true;
      man.placeholder = "預設：" + ByokTeller.PROVIDERS[provider()].model;
      if (msg) status(msg);
    }
    el("by-provider").addEventListener("change", function(){ resetModel("換了一家，請貼上這家的金鑰再測試連線。"); });
    el("by-key").addEventListener("input", function(){ if (tested || testFailed) resetModel("金鑰改了，請重新測試連線。"); });
    el("by-test").addEventListener("click", function(){
      var key = readKey();
      if (!key){ status("先貼上金鑰，再按「測試連線」。沒金鑰時，旅程由規則之書講述。"); return; }
      if (/\s/.test(key) || key.length < 8){ status("金鑰格式看起來不對（太短，或含空白）。"); return; }
      var btn = el("by-test"); btn.disabled = true;
      status("說書人清了清喉嚨……");
      ByokTeller.listModels(provider(), key).then(function(models){
        btn.disabled = false;
        tested = true; testFailed = false; warned = false;
        var def = ByokTeller.PROVIDERS[provider()].model;
        var cur = ByokTeller._load();
        var want = (cur && cur.provider === provider() && models.some(function(m){ return m.id === cur.model; })) ? cur.model : def;
        var sel = el("by-model");
        sel.innerHTML = models.map(function(m){
          return "<option value='" + esc(m.id) + "'" + (m.id === want ? " selected" : "") + ">" +
            esc(m.label === m.id ? m.id : m.label + "（" + m.id + "）") + "</option>";
        }).join("");
        if (!models.some(function(m){ return m.id === want; })) sel.selectedIndex = 0;
        sel.disabled = false;
        el("by-model-manual").disabled = false;
        status("連上了，這家有 " + models.length + " 位名號可挑。選好後按「請這位說書人」。");
      }, function(e){
        btn.disabled = false;
        tested = false; testFailed = true; warned = false;
        var def = ByokTeller.PROVIDERS[provider()].model;
        var sel = el("by-model");
        sel.innerHTML = "<option value='" + esc(def) + "' selected>預設名號：" + esc(def) + "</option>";
        sel.disabled = false;
        el("by-model-manual").disabled = false;
        status((ERR[e && e.code] || ERR.bad) + "仍可用預設名號或手動填名號請入座；旅程也會由規則之書照常講述。");
      });
    });
    el("by-save").addEventListener("click", function(){
      var key = readKey();
      if (!key){ status("先貼上金鑰，再請說書人入座。沒金鑰時，旅程由規則之書講述。"); return; }
      if (/\s/.test(key) || key.length < 8){ status("金鑰格式看起來不對（太短，或含空白）。"); return; }
      if (!tested && !testFailed && !warned){
        warned = true;
        status("還沒測試連線。建議先按「測試連線」確認連得上、再挑名號；想直接用預設名號入座，再按一次「請這位說書人」。");
        return;
      }
      var manual = el("by-model-manual").value.trim();
      var model = manual || el("by-model").value || ByokTeller.PROVIDERS[provider()].model;
      ByokTeller.set({ provider:provider(), model:model, key:key });
      el("by-key").value = ""; el("by-key").placeholder = "已有一把金鑰，留空沿用";
      if (typeof Teller === "object"){ Teller._misses = 0; Teller.init(); }
      status("說書人已入座（" + ByokTeller.PROVIDERS[provider()].label + "・" + model + "），接下來的旅程由他來說。");
    });
    el("by-clear").addEventListener("click", function(){
      ByokTeller.clear();
      el("by-key").value = ""; el("by-key").placeholder = "貼上金鑰";
      if (typeof Teller === "object"){ Teller.on = false; Teller.init(); }
      resetModel("已清除金鑰，改由規則之書講述（或原有請法）。");
    });
    var orig = el("by-orig");
    if (orig) orig.addEventListener("click", function(){
      prevSeat();
      var b = el("by-orig");
      if (b) b.click();
    });
    resetModel();
    var cur = ByokTeller.publicCfg();
    if (cur) status("說書人已入座（" + ByokTeller.PROVIDERS[cur.provider].label + "・" + cur.model + "）。想換人，照上面順序重新請一次。");
  }
  window.openTellerSeat = openSeat;
  /* 大廳圖示由四十七建立、點擊時呼叫當時的 openSeat；改綁到新介面 */
  function rebind(){
    var b = document.getElementById("btn-teller-seat");
    if (!b) return false;
    if (!b.__byok48){
      b.__byok48 = 1;
      var clone = b.cloneNode(true);
      clone.__byok = 1; /* 擋四十七的 ensureIcon 再把舊介面綁回來 */
      clone.__byok48 = 1;
      b.parentNode.replaceChild(clone, b);
      clone.addEventListener("click", openSeat);
    }
    return true;
  }
  function place(){
    if (rebind()) return;
    var tries = 0, iv = setInterval(function(){ if (rebind() || ++tries > 60) clearInterval(iv); }, 250);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", place); else place();
})();
