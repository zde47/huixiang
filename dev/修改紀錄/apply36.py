#!/usr/bin/env python3
"""apply36：說書人之席多擴充幾家供應商與本地 LLM。
本機版：換掉 apply27 的說書人之席（分成雲端／自己電腦上兩組、列出可用名號、清楚的失敗原因），
        自己電腦上的說書人等待時間放寬三倍。
網頁版：說書人之席加一行說明，其他說書人請用本機版（網頁版不收金鑰）。
用法：python3 apply36.py index.html web/index.html （已套用過的檔案會跳過）
"""
import sys

MARK = "擴充（三十五）"

START = "/* ===== apply27 · 說書人之席（只在本機版；"
END = "/* ============================================================\n   擴充（三十）"

NEW_SEAT = r'''/* ===== 擴充（三十五）：說書人之席（只在本機版；設定交給同一台電腦上的 server.js，金鑰不留在頁面、不進存檔）
   多家雲端說書人＋裝在自己電腦上的說書人。見 dev/修改紀錄/apply36.py ===== */
(function(){
  var TELLER_GROUPS = [
    ["不請說書人", [
      ["off", "規則之書", "照規則講述，不連外"],
      ["mock", "練習說書人", "不連網，只用來試流程"]]],
    ["雲端說書人（需要金鑰）", [
      ["anthropic", "Claude（Anthropic）", ""],
      ["openai-api", "OpenAI", ""],
      ["gemini", "Google Gemini", ""],
      ["groq", "Groq", "回應快"],
      ["deepseek", "DeepSeek", ""],
      ["openrouter", "OpenRouter", "一把金鑰可用很多家"],
      ["mistral", "Mistral", ""]]],
    ["裝在自己電腦上（免金鑰）", [
      ["ollama", "Ollama", ""],
      ["lmstudio", "LM Studio", ""],
      ["llamacpp", "llama.cpp 伺服器", ""],
      ["openai", "其他相容服務", "vLLM、自架服務等，可填金鑰"]]]
  ];
  var LOCAL = { ollama:1, lmstudio:1, llamacpp:1 };
  var CFG = null;
  function cat(v){ return (CFG && CFG.catalog && CFG.catalog[v]) || {}; }
  function tcFetch(url, body){
    var opt = body ? { method:"POST", headers:{ "content-type":"application/json" }, body:JSON.stringify(body) } : {};
    return fetch(url, opt).then(function(r){ return r.ok ? r.json() : null; });
  }
  function keyStateText(v){
    var c = cat(v);
    if (!c.hasKey) return "還沒有金鑰" + (c.keyEnv ? "（也可以寫進 .env 的 " + c.keyEnv + "）" : "");
    return c.keyFrom === "game" ? "已有金鑰（這次在這裡填的，關掉程式就會忘記）" : "已有金鑰（來自 .env 或啟動設定）";
  }
  function tcHtml(c){
    var opts = TELLER_GROUPS.map(function(g){
      return "<optgroup label='" + esc(g[0]) + "'>" + g[1].filter(function(o){ return !c.providers || c.providers.indexOf(o[0]) >= 0; }).map(function(o){
        return "<option value='" + o[0] + "'" + (c.provider === o[0] ? " selected" : "") + ">" + esc(o[1]) + (o[2] ? "｜" + esc(o[2]) : "") + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
    return "<p class='sys-note'>說書人替你把擲骰的結果說成故事。成敗、數值和獎勵永遠由規則之書決定。沒請說書人時，由規則之書照常講述，一樣能走完一整輪；說書人臨時說不出話，也會自動換回規則之書。</p>" +
      "<div class='skill-form tc-form'>" +
      "<label for='tc-provider'>由誰來說</label><select id='tc-provider'>" + opts + "</select>" +
      "<p class='sys-note' id='tc-local-note' hidden>先打開這個程式並下載一個模型。名號留空，就用你電腦上第一個已安裝的模型。自己電腦上的說書人說得比較慢，等他的時間會放寬。</p>" +
      "<div id='tc-model-wrap'><label for='tc-model'>說書人名號（模型名稱，留空用預設）</label><input id='tc-model' type='text' maxlength='120' autocomplete='off' spellcheck='false' list='tc-model-list' value='' />" +
      "<datalist id='tc-model-list'></datalist>" +
      "<div class='tc-actions'><button type='button' class='btn ghost' id='tc-list'>列出可用的名號</button></div></div>" +
      "<div id='tc-base-wrap'><label for='tc-base'>服務位址（Base URL，留空用預設）</label><input id='tc-base' type='text' maxlength='300' autocomplete='off' spellcheck='false' value='' /></div>" +
      "<div id='tc-key-wrap'><label for='tc-key'>金鑰（只交給你電腦上的 server.js）</label><input id='tc-key' type='password' maxlength='400' autocomplete='new-password' spellcheck='false' />" +
      "<p class='sys-note' id='tc-keystate'></p></div>" +
      "<div class='tc-actions'><button type='button' class='btn' id='tc-save'>請這位說書人</button>" +
      "<button type='button' class='btn ghost' id='tc-test'>讓他試說一句</button>" +
      "<button type='button' class='btn ghost' id='tc-clear'>忘掉這次填的金鑰</button></div>" +
      "<p class='sys-note' id='tc-status' role='status' aria-live='polite'></p>" +
      "<p class='sys-note'>金鑰只存在這支程式的記憶體裡，每家各記一把：不會出現在畫面、不會寫進存檔，關掉程式就要重填。想長期使用，請照交接文件寫進 .env。</p></div>";
  }
  function tcStatus(t){ var el = document.getElementById("tc-status"); if (el) el.textContent = t; }
  function el(id){ return document.getElementById(id); }
  function tcSync(keepValues){
    var p = el("tc-provider"); if (!p) return;
    var v = p.value, c = cat(v);
    var compat = !!c.compat, local = !!LOCAL[v];
    el("tc-model-wrap").hidden = (v === "off" || v === "mock");
    el("tc-base-wrap").hidden = !compat;
    el("tc-key-wrap").hidden = !(c.needKey || v === "openai");
    el("tc-local-note").hidden = !local;
    el("tc-clear").hidden = !(c.needKey || v === "openai");
    var d = CFG && CFG.defaults ? CFG.defaults : { model:{}, baseUrl:{} };
    if (!keepValues){
      var same = CFG && v === CFG.provider;
      el("tc-model").value = same ? (CFG.model && CFG.model !== d.model[v] ? CFG.model : "") : "";
      el("tc-base").value = same ? (CFG.baseUrl && CFG.baseUrl !== d.baseUrl[v] ? CFG.baseUrl : "") : "";
      el("tc-model-list").innerHTML = "";
    }
    el("tc-model").placeholder = d.model[v] ? ("預設：" + d.model[v]) : (compat ? "留空＝用第一個已安裝的模型" : "這位不需要");
    el("tc-base").placeholder = d.baseUrl[v] ? ("預設：" + d.baseUrl[v]) : "";
    el("tc-key").placeholder = c.hasKey ? "留空＝沿用現有金鑰" : (v === "openai" ? "沒有就留空" : "貼上金鑰");
    el("tc-keystate").textContent = keyStateText(v);
  }
  var ERR = { provider:"沒有這位說書人。", model:"名號裡不能有空白或引號。", baseUrl:"服務位址要是 http 或 https 開頭的網址。", key:"金鑰格式看起來不對（太短，或含空白、引號）。" };
  function failText(code){
    var local = LOCAL[(el("tc-provider") || {}).value];
    var t = {
      nokey:"這位說書人需要金鑰：先貼上金鑰，再按「請這位說書人」。",
      key:"金鑰不對，或這把金鑰沒有權限。",
      model:"找不到這個名號：按「列出可用的名號」挑一個，或留空用預設。",
      nomodel:"你電腦上的說書人還沒有任何模型，先在程式裡下載一個再試。",
      net: local ? "連不到你電腦上的說書人：請確認程式已經打開、服務已經啟動，位址和連接埠也對。" : "連不上這家服務：請檢查網路，或服務位址有沒有打錯。",
      timeout: local ? "說書人想太久了。可以換一個小一點的模型再試。" : "說書人想太久了，晚點再試一次。",
      busy:"這家服務現在太忙，或額度用完了，晚點再試。",
      format:"說書人回了話，但說得不成樣子。換一個名號試試。",
      bad:"說書人回了話，但說得不成樣子。換一個名號試試。"
    }[code];
    return (t || "說書人沒有回應（金鑰、名號或位址可能不對）。") + "旅程仍會由規則之書照常講述。";
  }
  function tcRecheck(){ if (typeof Teller === "object"){ Teller._misses = 0; Teller.on = false; Teller.init(); } }
  function openTellerSeat(){
    tcFetch("/api/teller/config").then(function(c){
      if (!c || !c.configurable){ toast("這裡沒有說書人可請，規則之書會照常講述。"); return; }
      CFG = c;
      openHomeModal("說書人之席", tcHtml(c));
      var key = el("tc-key");
      el("tc-provider").addEventListener("change", function(){ tcSync(false); tcStatus(""); });
      tcSync(false);
      el("tc-save").addEventListener("click", function(){
        var body = { provider:el("tc-provider").value, model:el("tc-model").value, baseUrl:el("tc-base").value };
        if (key.value) body.key = key.value;
        tcStatus("說書人正在入座……");
        tcFetch("/api/teller/config", body).then(function(r){
          key.value = "";
          if (!r){ tcStatus("請不到說書人，規則之書會照常講述。"); return; }
          if (!r.ok){ tcStatus(ERR[r.error] || "設定沒有成功。"); return; }
          CFG = r;
          tcSync(true);
          tcRecheck();
          tcStatus(r.provider === "off" ? "改由規則之書講述。" : "說書人已入座。可以按「讓他試說一句」確認他聽得懂。");
        }).catch(function(){ key.value = ""; tcStatus("請不到說書人，規則之書會照常講述。"); });
      });
      el("tc-test").addEventListener("click", function(){
        if (CFG && el("tc-provider").value !== CFG.provider){ tcStatus("先按「請這位說書人」，再讓他試說一句。"); return; }
        tcStatus("說書人清了清喉嚨……" + (LOCAL[CFG.provider] ? "（自己電腦上的說書人，第一次開口可能要等一下）" : ""));
        tcFetch("/api/teller/config/test", {}).then(function(r){
          if (r && r.ok){ tcRecheck(); tcStatus("說書人聽懂了，接下來的旅程由他來說。" + (r.model && !CFG.model ? "（用的是 " + r.model + "）" : "")); }
          else if (r && r.error === "off") tcStatus("現在是規則之書在講述，不用試。");
          else { if (typeof Teller === "object") Teller.on = false; tcStatus(failText(r && r.error)); }
        }).catch(function(){ tcStatus(failText("")); });
      });
      el("tc-list").addEventListener("click", function(){
        var body = { provider:el("tc-provider").value, baseUrl:el("tc-base").value };
        tcStatus("正在問這家有哪些說書人……");
        tcFetch("/api/teller/config/models", body).then(function(r){
          if (!r || !r.ok){ tcStatus(r && r.error === "nokey" ? "要先填好金鑰並按「請這位說書人」，才能列出名號。" : failText(r && r.error)); return; }
          var list = el("tc-model-list");
          list.innerHTML = r.models.map(function(m){ return "<option value='" + esc(m) + "'></option>"; }).join("");
          tcStatus(r.models.length ? "找到 " + r.models.length + " 個名號" + (r.models.length <= 6 ? "：" + r.models.join("、") : "") + "。點名號欄就能挑。" : "這家目前沒有可用的名號。");
          el("tc-model").focus();
        }).catch(function(){ tcStatus(failText("net")); });
      });
      el("tc-clear").addEventListener("click", function(){
        var v = el("tc-provider").value;
        tcFetch("/api/teller/config", { provider:v, model:el("tc-model").value, baseUrl:el("tc-base").value, clearKey:true }).then(function(r){
          if (r && r.ok){ CFG = r; key.value = ""; tcSync(true); tcRecheck(); tcStatus("已忘掉這次填的金鑰。"); }
        });
      });
    }).catch(function(){ toast("這裡沒有說書人可請，規則之書會照常講述。"); });
  }
  window.openTellerSeat = openTellerSeat;
  /* 自己電腦上的說書人：等他的時間放寬三倍 */
  if (typeof Teller === "object" && typeof Teller._post === "function"){
    var tp = Teller._post;
    Teller._post = function(kind, body, ms){ return tp.call(this, kind, body, (ms || 12000) * (this.slow ? 3 : 1)); };
  }
  document.addEventListener("DOMContentLoaded", function(){
    if (!/^https?:$/.test(location.protocol) || typeof fetch !== "function") return;
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
    tcFetch("/api/teller/config").then(function(c){
      if (!c || !c.configurable) return;
      var grid = document.querySelector(".hall-icons");
      if (!grid || document.getElementById("btn-teller-seat")) return;
      var st = document.createElement("style");
      st.textContent = ".tc-form select{ width:100%; min-height:44px; font:inherit; padding:8px; background:transparent; color:inherit; border:1px solid var(--line); }" +
        ".tc-form select option, .tc-form select optgroup{ color:#111; } .tc-actions{ display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; } .tc-actions .btn{ flex:1 1 150px; }" +
        ".tc-form [hidden]{ display:none !important; }";
      document.head.appendChild(st);
      var b = document.createElement("button");
      b.type = "button"; b.className = "hall-icon"; b.id = "btn-teller-seat";
      b.setAttribute("aria-label", "說書人之席：選擇由誰講述");
      b.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 42V26a12 12 0 0 1 24 0v16"/><path d="M8 42h32"/><circle cx="24" cy="12" r="5"/><path d="M18 30h12M18 35h12"/></svg>' +
        '<span class="hi-name">說書人之席</span><span class="hi-sub">由誰講述</span><span class="hi-plain">說書人設定</span>';
      b.addEventListener("click", openTellerSeat);
      grid.appendChild(b);
    }).catch(function(){});
  });
})();

'''

SLOW_OLD = "self.on = !!(j && j.ok);"
SLOW_NEW = "self.on = !!(j && j.ok); self.slow = !!(j && j.slow);"

WEB_OLD = "說書人只負責把話說好。</p>"
WEB_NEW = "說書人只負責把話說好。</p><p class='sys-note'>想請其他說書人，例如 Gemini、DeepSeek，或裝在自己電腦上的 Ollama、LM Studio，請改用本機版。</p>"

def patch(path):
    s = open(path, encoding="utf-8").read()
    if MARK in s or "其他說書人，例如 Gemini" in s:
        print(path, "已套用過，跳過"); return
    if START in s:
        a = s.index(START); b = s.index(END, a)
        s = s[:a] + NEW_SEAT + s[b:]
        assert s.count(SLOW_OLD) == 1, "Teller.init"
        s = s.replace(SLOW_OLD, SLOW_NEW)
        kind = "本機版"
    else:
        assert s.count(WEB_OLD) == 1, "web seat"
        s = s.replace(WEB_OLD, WEB_NEW)
        kind = "網頁版"
    open(path, "w", encoding="utf-8").write(s)
    print(path, kind, "完成")

for f in sys.argv[1:]:
    patch(f)
