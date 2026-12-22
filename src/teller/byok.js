/* 說書人 BYOK 直連（金鑰只存 sessionStorage，不進前端原始碼）。 */


/* ============================================================
   擴充（四十七）：自帶金鑰（BYOK）直連說書人
   - 玩家在大廳「說書人之席」填自己的金鑰，瀏覽器直接呼叫供應商 API，
     讓公開網頁（GitHub Pages 等靜態主機）也能展示 LLM 接口。
   - 金鑰只存 sessionStorage（關分頁消失），不進存檔、不進日誌/匯出、
     不出現在錯誤訊息；絕不寫進檔案。
   - 提示詞、schema、事後檢查與 server.js / web 版 WebTeller 同一套
     （下方整段自 web 版搬入；改提示詞時 server.js、web/index.html 與此處要同步）。
   - 沒填金鑰：維持原路徑（本機後端 /api/teller、web 版 window.claude）。
   - 逾時/失敗/回傳不合格/CORS 被擋：一律退回規則引擎。
   ============================================================ */
var ByokTeller = (function(){
  var SS_KEY = "huixiang_byok_v1";
  /* 預設模型與位址照 server.js CATALOG */
  var PROVIDERS = {
    groq:      { label:"Groq", kind:"compat", base:"https://api.groq.com/openai/v1", model:"qwen/qwen3.8-27b", json:"object" },
    gemini:    { label:"Google Gemini", kind:"compat", base:"https://generativelanguage.googleapis.com/v1beta/openai", model:"gemini-3.8-flash", json:"schema", effort:true },
    openrouter:{ label:"OpenRouter", kind:"compat", base:"https://openrouter.ai/api/v1", model:"openrouter/auto", json:"object" },
    anthropic: { label:"Claude（Anthropic）", kind:"anthropic", base:"https://api.anthropic.com/v1", model:"claude-opus-5-5" }
  };
  var intentPrompt = TellerPrompts.intentPrompt, narratePrompt = TellerPrompts.narratePrompt,
      npcPrompt = TellerPrompts.npcPrompt, novelPrompt = TellerPrompts.novelPrompt,
      scenePrompt = TellerPrompts.scenePrompt, validateIntent = TellerPrompts.validateIntent,
      checkStory = TellerPrompts.checkStory, checkNovel = TellerPrompts.checkNovel,
      checkScene = TellerPrompts.checkScene, parseJsonLoose = TellerPrompts.parseJsonLoose,
      contentText55 = TellerPrompts.contentText55, classifyHttp55 = TellerPrompts.classifyHttp55,
      clean = TellerPrompts.clean, CHEAT_RE = TellerPrompts.CHEAT_RE;
  function load(){
    try {
      var raw = SessionAdapter.get(SS_KEY);
      if (!raw) return null;
      var c = JSON.parse(raw);
      if (!c || !PROVIDERS[c.provider] || !c.key) return null;
      return { provider:c.provider, model:String(c.model || PROVIDERS[c.provider].model), key:String(c.key) };
    } catch (e){ return null; }
  }
  function save(c){
    try {
      if (!c) SessionAdapter.remove(SS_KEY);
      else SessionAdapter.set(SS_KEY, JSON.stringify({ provider:c.provider, model:c.model, key:c.key }));
    } catch (e){}
  }
  function configured(){ return !!load(); }
  function publicCfg(){ var c = load(); return c ? { provider:c.provider, model:c.model, hasKey:true } : null; }
  function err(code){ var e = new Error(code); e.code = code; return e; }
  function requestError(response){
    var failure = TellerPrompts.providerFailure55(response.status,response.j,response.retryAfter);
    return Object.assign(err(failure.code),failure);
  }
  function canRetryFormat(response){
    return [400,422].includes(response.status) && classifyHttp55(response.status,response.j) === "http";
  }
  function httpJson(url, opt, ms, signal){
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function(){ if (ctl) ctl.abort(); }, ms || 20000);
    var o = {}; for (var k in opt) o[k] = opt[k];
    if (ctl) o.signal = ctl.signal;
    if (signal && ctl){ if (signal.aborted) ctl.abort(); else signal.addEventListener("abort", function(){ ctl.abort(); }, { once:true }); }
    return fetch(url, o).then(function(r){
      clearTimeout(timer);
      return r.json().catch(function(){ return null; }).then(function(j){
        return { status:r.status,ok:r.ok,j:j,retryAfter:r.headers?.get("Retry-After") };
      });
    }, function(e){
      clearTimeout(timer);
      /* 瀏覽器把 CORS 擋下與斷網都丟 TypeError，無法可靠分辨，統一標 net-cors 讓 UI 提示換一家 */
      throw err(ctl && ctl.signal.aborted ? "timeout" : "net-cors");
    });
  }
async function handleApi(kind, body, signal){
  const ctx = (body && typeof body.ctx === "object" && body.ctx) || {};
  const run = (k,j,p) => runJob(k,j,p,signal);
  if (kind === "authority") return handleCustomAuthority(body.request,run);
  if (kind === "intent"){
    if (ctx.task?.protocol === RULING_VERSION) return handleRuling(ctx.task,body.text,run);
    const text = clean(body.text, 240);
    if (!text) return { ok:false };
    if (ctx.task && ctx.task.protocol === QuestIntentProtocol.protocol)
      return QuestIntentProtocol.handle(ctx.task, text, function(k, j, p){ return runJob(k, j, p, signal); });
    if (CHEAT_RE.test(text)) return { ok:true, result:{ kind:"cheat", intent:null, attr:null, echo:null, items:[], background:"none", risky:false, clarify:[], summary:"" } };
    const raw = await runJob("intent", intentPrompt(ctx, text), { text, ctx }, signal);
    try { return { ok:true, result: validateIntent(raw, ctx) }; }
    catch (e){ return { ok:false, error:"format", reason:"bad-intent" }; }
  }
  if (kind === "narrate"){
    const raw = await runJob("narrate", narratePrompt(ctx, body), body, signal);
    const chk = checkStory(raw && raw.text, ctx, body.gained || [], { template: body.template });
    return chk.ok ? { ok:true, text:chk.text } : { ok:false, reason:chk.reason };
  }
  if (kind === "novel"){
    const job = novelPrompt(body);
    if (!job.journey.scenes.length) return { ok:false, error:"empty" };
    const raw = await runJob("novel", job, job.journey, signal);
    const chk = checkNovel(raw, job.journey);
    return chk.ok ? { ok:true, novel:chk.novel, trimmed:chk.trimmed } : { ok:false, error:"bad", reason:chk.reason };
  }
  if (kind === "scene"){
    if (!body.event || !Array.isArray(body.effects) || !body.effects.length) return { ok:false };
    const raw = await runJob("scene", scenePrompt(ctx, body), body, signal);
    const chk = checkScene(raw, ctx, body);
    return chk.ok ? { ok:true, opening:chk.opening, options:chk.options } : { ok:false, reason:chk.reason };
  }
  if (kind === "npc"){
    const raw = await runJob("npc", npcPrompt(ctx, body), body, signal);
    const chk = checkStory(raw && raw.text, Object.assign({}, ctx, { speaker: body.persona && body.persona.name }), [], { allowDigits:true });
    if (!chk.ok) return { ok:false, reason:chk.reason };
    if (/(給你|送你)[^。」]{0,6}(碎片|金幣|道具)/.test(chk.text)) return { ok:false, reason:"gift" };
    return { ok:true, text:chk.text };
  }
  return { ok:false };
}

  /* 直連供應商：格式照 server.js callOpenAI / callAnthropic */
  async function runJob(kind, job, payload, signal){
    var c = load();
    if (!c) throw err("off");
    var p = PROVIDERS[c.provider], model = c.model || p.model;
    var ms = job.timeout || 20000;
    if (p.kind === "anthropic"){
      var anthropicHeaders = { "content-type":"application/json", "x-api-key":c.key,
          "anthropic-version":"2023-06-01", "anthropic-dangerous-direct-browser-access":"true" },
          params = { model:model, max_tokens:job.maxTokens || 2000, system:job.system, output_config:{ format:{ type:"json_schema", schema:job.schema } },
            messages:[{ role:"user", content:job.user + "\n\n只輸出一個 JSON 物件，不要其他文字。" }] };
      var sendAnthropic = () => httpJson(p.base + "/messages", {
        method:"POST",headers:anthropicHeaders,body:JSON.stringify(params)
      },ms,signal);
      var r = await sendAnthropic();
      if (job.strictRuling && canRetryFormat(r)){
        delete params.output_config;
        r = await sendAnthropic();
      }
      if (!r.ok) throw requestError(r);
      if (r.j && r.j.stop_reason === "refusal") throw err("format");
      var text = contentText55({ content: r.j && r.j.content });
      if (job.strictRuling) return text;
      try { return parseJsonLoose(text); } catch (e){ throw err("format"); }
    }
    var messages = [{ role:"system", content:job.system }, { role:"user", content:job.user }];
    var full = { model:model, messages:messages, temperature:job.temperature ?? 0.2, max_tokens: job.maxOut || job.maxTokens || 2000 };
    full.response_format = { type:"json_schema", json_schema:{ name:"teller", strict:false, schema:job.schema } };
    if (!/^gpt-4\.1(?:-|$)/i.test(model) && (p.effort || /qwen3|deepseek|gpt-[56]|^o[134]/i.test(model))) full.reasoning_effort = "low";
    var headers = { "content-type":"application/json", authorization:"Bearer " + c.key };
    if (c.provider === "openrouter") headers["x-title"] = "huixiang";
    var rr = await httpJson(p.base + "/chat/completions", { method:"POST", headers:headers, body:JSON.stringify(full) }, ms, signal);
    if (canRetryFormat(rr)){
      var full2 = Object.assign({}, full, { response_format:{ type:"json_object" } });
      rr = await httpJson(p.base + "/chat/completions", { method:"POST", headers:headers, body:JSON.stringify(full2) }, ms, signal);
    }
    if (canRetryFormat(rr))
      rr = await httpJson(p.base + "/chat/completions", { method:"POST", headers:headers, body:JSON.stringify({ model:model, messages:messages, max_tokens:full.max_tokens }) }, ms, signal);
    if (!rr.ok) throw requestError(rr);
    var msg = rr.j && rr.j.choices && rr.j.choices[0] && rr.j.choices[0].message;
    var content = contentText55(msg);
    if (job.strictRuling) return content;
    if (!content) throw err("format");
    try { return parseJsonLoose(content); } catch (e){ throw err("format"); }
  }
  function call(kind, body, ms){
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function(){ if (ctl) ctl.abort(); }, ms || 20000);
    return handleApi(kind, body, ctl ? ctl.signal : null).then(function(j){ clearTimeout(timer); return j; },
      function(e){ clearTimeout(timer); throw (ctl && ctl.signal.aborted) ? err("timeout") : e; });
  }
  function test(){
    return call("intent", { text:"我仔細觀察四周的霧", ctx:{ phase:"explore", inventory:[], all_items:[], npcs:[] } }, 30000)
      .then(function(j){ return { ok: !!(j && j.ok && j.result && j.result.kind), error: j && j.ok ? null : "bad" }; },
        function(e){ return { ok:false, error:(e && e.code) || "net-cors" }; });
  }
  return { PROVIDERS:PROVIDERS, configured:configured, publicCfg:publicCfg,
    set:function(c){ save(c); }, clear:function(){ save(null); }, call:call, test:test, _load:load };
})();


/* ---- BYOK stage 註冊：有金鑰才走直連，否則管線走基礎路徑 ----
   公開函式（Teller.init／_post、NovelDesk.request）只在
   client.js／novel.js 定義一次，這裡只填具名 stage。 */
(function(){
  if (typeof Teller !== "object" || typeof TellerPipeline !== "object") return;
  TellerPipeline.byokConfigured = function(){ return ByokTeller.configured(); };
  TellerPipeline.byokPost = function(teller, kind, body, ms){
    var self = teller;
    return ByokTeller.call(kind, body, Math.max(ms || 12000, 12000) + 8000).then(function(j){
      if (kind === "authority" || body.ctx?.task?.protocol === RULING_VERSION) return j;
      if (j && j.ok){ self._misses = 0; return j; }
      throw new Error("teller-miss");
    }).catch(function(e){
      if (kind === "authority" || body.ctx?.task?.protocol === RULING_VERSION) throw e;
      self._misses++;
      if (self._misses >= 4 && ByokTeller.configured()){ /* 連續失手先退規則引擎，金鑰保留可再試 */ self.on = false; }
      throw e;
    });
  };
  TellerPipeline.novelByok = function(src){
    return ByokTeller.call("novel", src, 240000).then(function(j){
      return j && j.ok ? j : { ok:false, error:(j && j.error) || "bad" };
    }, function(e){ return { ok:false, error:(e && e.code) || "net-cors" }; });
  };
  Teller.init();
})();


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
        if (!r.ok) fail(classifyHttp55(r.status, j));
        var data = (j && Array.isArray(j.data)) ? j.data : [];
        var seen = {}, out = [];
        data.forEach(function(m){
          var id = String((m && (m.id || m.name)) || "").trim();
          if (provider === "gemini") id = id.replace(/^models\//, "");
          if (!id || seen[id] || /embed|whisper|tts|rerank|guard|moderation/i.test(id)) return;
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

  /* ---- 說書人之席：公開入口單一定義（新順序介面；原有請法直呼 server Core） ---- */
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
      "<p class='sys-note' id='by-status' role='status' aria-live='polite'>" + (cur ? "說書人已就座（" + esc(ByokTeller.PROVIDERS[cur.provider].label) + "・" + esc(cur.model) + "）。想換人，照上面順序重新請一次。" : "目前是規則之書（無 LLM）講述。想請說書人，照上面順序填金鑰。") + "</p>" +
      (typeof window.openTellerSeatServerCore === "function" ? "<div class='tc-actions'><button type='button' class='btn ghost' id='by-orig'>其他請法（原有設定）</button></div>" : "") +
      "</div>";
  }
  function openSeat(){
    openHomeModal("說書人之席", seatHtml());
    var tested = false, testFailed = false, warned = false;
    function status(t){ var e = el("by-status"); if (e) e.textContent = t;
      if (typeof window.__refreshSeatVerify === "function") window.__refreshSeatVerify();
      if (typeof window.__refreshSeatLeave === "function") window.__refreshSeatLeave(); }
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
      var testedProvider = provider();
      function sameTest(){
        btn.disabled = false;
        return el("by-test") === btn && provider() === testedProvider && readKey() === key;
      }
      status("說書人清了清喉嚨……");
      ByokTeller.listModels(testedProvider, key).then(function(models){
        if (!sameTest()) return;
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
        if (!sameTest()) return;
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
      if (typeof window.openTellerSeatServerCore === "function") window.openTellerSeatServerCore();
    });
    resetModel();
    var cur = ByokTeller.publicCfg();
    if (cur) status("說書人已就座（" + ByokTeller.PROVIDERS[cur.provider].label + "・" + cur.model + "）。想換人，照上面順序重新請一次。");
    if (typeof window.__refreshSeatVerify === "function") window.__refreshSeatVerify();
    if (typeof window.__refreshSeatLeave === "function") window.__refreshSeatLeave(true);
  }
  window.openTellerSeat = openSeat;
  /* 大廳圖示：seat.js（server 設定可用時）或這裡建立，點擊一律開公開入口；
     __tellerSeatBound 保證只綁一次，不再 clone 換綁。 */
  function ensureIcon(){
    var grid = document.querySelector(".hall-icons");
    if (!grid) return false;
    var b = document.getElementById("btn-teller-seat");
    if (!b){
      b = document.createElement("button");
      b.type = "button"; b.className = "hall-icon"; b.id = "btn-teller-seat";
      b.setAttribute("aria-label", "說書人之席：選擇由誰講述");
      b.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 42V26a12 12 0 0 1 24 0v16"/><path d="M8 42h32"/><circle cx="24" cy="12" r="5"/><path d="M18 30h12M18 35h12"/></svg>' +
        '<span class="hi-name">說書人之席</span><span class="hi-sub">由誰講述</span><span class="hi-plain">說書人設定</span>';
      grid.appendChild(b);
    }
    if (!b.__tellerSeatBound){ b.__tellerSeatBound = 1; b.addEventListener("click", openSeat); }
    return true;
  }
  function place(){
    if (ensureIcon()) return;
    var tries = 0, iv = setInterval(function(){ if (ensureIcon() || ++tries > 60) clearInterval(iv); }, 250);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", place); else place();
})();
