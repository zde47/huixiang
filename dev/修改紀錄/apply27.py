# 第 9 項：本機版「說書人之席」設定面板。網頁版（web/）不放任何這段程式。
import sys
ANCHOR='\ndocument.addEventListener("DOMContentLoaded", init);\n</script>'
JS=r'''
/* ===== apply27 · 說書人之席（只在本機版；設定交給同一台電腦上的 server.js，金鑰不留在頁面、不進存檔） ===== */
(function(){
  var TELLER_OPTS = [
    ["off", "規則之書", "不連外，照規則講述"],
    ["mock", "練習說書人", "不連網，只用來試流程"],
    ["groq", "Groq", "免費方案可用，需要金鑰"],
    ["anthropic", "Claude（Anthropic）", "需要金鑰"],
    ["openai", "相容服務", "Ollama、LM Studio 等，可不填金鑰"]
  ];
  var CFG = null;
  function tcFetch(url, body){
    var opt = body ? { method:"POST", headers:{ "content-type":"application/json" }, body:JSON.stringify(body) } : {};
    return fetch(url, opt).then(function(r){ return r.ok ? r.json() : null; });
  }
  function tcHtml(c){
    var opts = TELLER_OPTS.map(function(o){
      return "<option value='" + o[0] + "'" + (c.provider === o[0] ? " selected" : "") + ">" + esc(o[1]) + "｜" + esc(o[2]) + "</option>";
    }).join("");
    var keyState = c.hasKey ? (c.keyFrom === "game" ? "已有金鑰（這次在這裡填的，關掉程式就會忘記）" : "已有金鑰（來自 .env 或啟動設定）") : "還沒有金鑰";
    return "<p class='sys-note'>說書人替你把擲骰的結果說成故事。沒請說書人時，由規則之書照常講述，一樣能走完一整輪；說書人臨時說不出話，也會自動換回規則之書。</p>" +
      "<div class='skill-form tc-form'>" +
      "<label for='tc-provider'>由誰來說</label><select id='tc-provider'>" + opts + "</select>" +
      "<label for='tc-model'>說書人名號（模型名稱，留空用預設）</label><input id='tc-model' type='text' maxlength='120' autocomplete='off' spellcheck='false' value='" + esc(c.model || "") + "' />" +
      "<div id='tc-base-wrap'><label for='tc-base'>服務位址（Base URL，留空用預設）</label><input id='tc-base' type='text' maxlength='300' autocomplete='off' spellcheck='false' value='" + esc(c.baseUrl || "") + "' /></div>" +
      "<div id='tc-key-wrap'><label for='tc-key'>金鑰（只交給你電腦上的 server.js）</label><input id='tc-key' type='password' maxlength='400' autocomplete='new-password' spellcheck='false' placeholder='" + (c.hasKey ? "留空＝沿用現有金鑰" : "貼上金鑰") + "' />" +
      "<p class='sys-note' id='tc-keystate'>" + esc(keyState) + "</p></div>" +
      "<div class='tc-actions'><button type='button' class='btn' id='tc-save'>請這位說書人</button>" +
      "<button type='button' class='btn ghost' id='tc-test'>讓他試說一句</button>" +
      "<button type='button' class='btn ghost' id='tc-clear'>忘掉這次填的金鑰</button></div>" +
      "<p class='sys-note' id='tc-status' role='status' aria-live='polite'></p>" +
      "<p class='sys-note'>金鑰只存在這支程式的記憶體裡：不會出現在畫面、不會寫進存檔，關掉程式就要重填。想長期使用，請照交接文件寫進 .env。</p></div>";
  }
  function tcStatus(t){ var el = document.getElementById("tc-status"); if (el) el.textContent = t; }
  function tcSync(){
    var p = document.getElementById("tc-provider"); if (!p) return;
    var v = p.value;
    document.getElementById("tc-base-wrap").hidden = !(v === "openai" || v === "groq");
    document.getElementById("tc-key-wrap").hidden = !(v === "openai" || v === "groq" || v === "anthropic");
    var d = CFG && CFG.defaults ? CFG.defaults : { model:{}, baseUrl:{} };
    document.getElementById("tc-model").placeholder = d.model[v] ? ("預設：" + d.model[v]) : (v === "openai" ? "例如：qwen2.5" : "這位不需要");
    document.getElementById("tc-base").placeholder = d.baseUrl[v] ? ("預設：" + d.baseUrl[v]) : "";
  }
  var ERR = { provider:"沒有這位說書人。", model:"名號裡不能有空白或引號。", baseUrl:"服務位址要是 http 或 https 開頭的網址。", key:"金鑰格式看起來不對（太短，或含空白、引號）。" };
  function tcRecheck(){ if (typeof Teller === "object"){ Teller._misses = 0; Teller.on = false; Teller.init(); } }
  function openTellerSeat(){
    tcFetch("/api/teller/config").then(function(c){
      if (!c || !c.configurable){ toast("這裡沒有說書人可請，規則之書會照常講述。"); return; }
      CFG = c;
      openHomeModal("說書人之席", tcHtml(c));
      var key = document.getElementById("tc-key");
      document.getElementById("tc-provider").addEventListener("change", tcSync);
      tcSync();
      document.getElementById("tc-save").addEventListener("click", function(){
        var body = { provider:document.getElementById("tc-provider").value,
          model:document.getElementById("tc-model").value, baseUrl:document.getElementById("tc-base").value };
        if (key.value) body.key = key.value;
        tcStatus("說書人正在入座……");
        tcFetch("/api/teller/config", body).then(function(r){
          key.value = "";
          if (!r){ tcStatus("請不到說書人，規則之書會照常講述。"); return; }
          if (!r.ok){ tcStatus(ERR[r.error] || "設定沒有成功。"); return; }
          CFG = r;
          var ks = document.getElementById("tc-keystate");
          if (ks) ks.textContent = r.hasKey ? (r.keyFrom === "game" ? "已有金鑰（這次在這裡填的，關掉程式就會忘記）" : "已有金鑰（來自 .env 或啟動設定）") : "還沒有金鑰";
          key.placeholder = r.hasKey ? "留空＝沿用現有金鑰" : "貼上金鑰";
          tcRecheck();
          tcStatus(r.provider === "off" ? "改由規則之書講述。" : "說書人已入座。可以按「讓他試說一句」確認他聽得懂。");
        }).catch(function(){ key.value = ""; tcStatus("請不到說書人，規則之書會照常講述。"); });
      });
      document.getElementById("tc-test").addEventListener("click", function(){
        tcStatus("說書人清了清喉嚨……");
        tcFetch("/api/teller/config/test", {}).then(function(r){
          if (r && r.ok){ tcRecheck(); tcStatus("說書人聽懂了，接下來的旅程由他來說。"); }
          else if (r && r.error === "off") tcStatus("現在是規則之書在講述，不用試。");
          else { if (typeof Teller === "object") Teller.on = false; tcStatus("說書人沒有回應（金鑰、名號或位址可能不對）。旅程仍會由規則之書照常講述。"); }
        }).catch(function(){ tcStatus("說書人沒有回應，旅程仍會由規則之書照常講述。"); });
      });
      document.getElementById("tc-clear").addEventListener("click", function(){
        tcFetch("/api/teller/config", { provider:CFG.provider, model:CFG.model, baseUrl:CFG.baseUrl, clearKey:true }).then(function(r){
          if (r && r.ok){ CFG = r; key.value = "";
            var ks = document.getElementById("tc-keystate");
            if (ks) ks.textContent = r.hasKey ? "已有金鑰（來自 .env 或啟動設定）" : "還沒有金鑰";
            tcRecheck(); tcStatus("已忘掉這次填的金鑰。"); }
        });
      });
    }).catch(function(){ toast("這裡沒有說書人可請，規則之書會照常講述。"); });
  }
  window.openTellerSeat = openTellerSeat;
  document.addEventListener("DOMContentLoaded", function(){
    if (!/^https?:$/.test(location.protocol) || typeof fetch !== "function") return;
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
    tcFetch("/api/teller/config").then(function(c){
      if (!c || !c.configurable) return;
      var grid = document.querySelector(".hall-icons");
      if (!grid || document.getElementById("btn-teller-seat")) return;
      var st = document.createElement("style");
      st.textContent = ".tc-form select{ width:100%; min-height:44px; font:inherit; padding:8px; background:transparent; color:inherit; border:1px solid var(--line); }" +
        ".tc-form select option{ color:#111; } .tc-actions{ display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; } .tc-actions .btn{ flex:1 1 150px; }";
      document.head.appendChild(st);
      var b = document.createElement("button");
      b.type = "button"; b.className = "hall-icon"; b.id = "btn-teller-seat";
      b.setAttribute("aria-label", "說書人之席：選擇由誰講述");
      b.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 42V26a12 12 0 0 1 24 0v16"/><path d="M8 42h32"/><circle cx="24" cy="12" r="5"/><path d="M18 30h12M18 35h12"/></svg>' +
        '<span class="hi-name">說書人之席</span>';
      b.addEventListener("click", openTellerSeat);
      grid.appendChild(b);
    }).catch(function(){});
  });
})();
'''
for p in sys.argv[1:]:
    if p.replace("\\","/").split("/")[-2:-1] == ["web"]:
        print("skip web build:", p); continue
    s=open(p,encoding="utf-8").read()
    assert "apply27" not in s, "already"
    assert s.count(ANCHOR)==1
    s=s.replace(ANCHOR, JS+ANCHOR)
    open(p,"w",encoding="utf-8").write(s); print("patched", p)
