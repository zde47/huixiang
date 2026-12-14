# 網頁版：讓玩家用自己的 Claude 帳號說故事（claude.ai 頁面的 sample 能力）。預設仍是規則之書。
# 用法：python3 apply28_web.py server.js web/index.html
# 判讀、敘事、NPC 的提示與事後檢查直接從 server.js 搬進頁面，和本機版同一套。
import sys, re
srv, web = sys.argv[1], sys.argv[2]
S = open(srv, encoding="utf-8").read()
a = S.index("/* ---------------- 共用常數")
b = S.index("/* ---------------- 供應者")
c = S.index("async function handleApi(kind, body){")
d = S.index("\nconst server = http.createServer")
shared = S[a:b] + S[c:d]
assert "process." not in shared and "require(" not in shared and "</script" not in shared.lower()
OLD = '''/* 網頁版只用規則引擎：不呼叫任何語言模型，也不用觀看者的 Claude 帳號。
   說書人介面（Teller）保留給本機版接後端用，這裡維持關閉。 */
Teller.init = function(){ this.on = false; };
Teller._post = function(){ return Promise.reject(new Error("teller-off")); };
'''
NEW = '''/* 網頁版說書人：預設只用規則引擎。玩家在大廳「說書人之席」選了「用我的 Claude 帳號說故事」，
   才透過 claude.ai 頁面的 sample 能力、用玩家自己的帳號和額度呼叫；不經任何後端、頁面裡沒有金鑰。
   判讀、敘事、NPC 的提示與事後檢查和本機版 server.js 同一套（建置時從 server.js 搬進來）。
   任何失敗（拒絕授權、額度用完、逾時、回答不合格）都退回規則引擎。 */
var WebTeller = (function(){
''' + shared + '''
  var SAMPLE = null, PREF_KEY = "huixiang_teller_v1", tired = false;
  function pref(){ try { return localStorage.getItem(PREF_KEY) === "claude" ? "claude" : "off"; } catch (e){ return "off"; } }
  function setPref(v){ try { localStorage.setItem(PREF_KEY, v === "claude" ? "claude" : "off"); } catch (e){} }
  var current = null;
  async function runJob(kind, job){
    if (!SAMPLE) throw new Error("no-sample");
    var input = job.system + "\\n\\n" + job.user + "\\n\\n只輸出一個 JSON 物件，不要其他文字。";
    var r = await SAMPLE(input, { modelTier:"quick", cache:false, signal: current ? current.signal : undefined });
    return parseJsonLoose(r && r.text);
  }
  function call(kind, body, ms){
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    current = ctl;
    var timer;
    var limit = new Promise(function(_, rej){ timer = setTimeout(function(){ if (ctl) ctl.abort(); rej(new Error("timeout")); }, ms); });
    return Promise.race([handleApi(kind, body), limit]).then(function(j){ clearTimeout(timer); return j; },
      function(e){ clearTimeout(timer); throw e; });
  }
  return {
    available:function(){ return !!SAMPLE; },
    wanted:function(){ return pref() === "claude"; },
    tired:function(){ return tired; },
    setPref:setPref,
    setSample:function(s){ SAMPLE = s || null; },
    markTired:function(){ tired = true; },
    call:call
  };
})();
Teller.init = function(){ this.on = !!(WebTeller.available() && WebTeller.wanted() && !WebTeller.tired()); };
Teller._post = function(kind, body, ms){
  var self = this;
  if (!this.on) return Promise.reject(new Error("teller-off"));
  return WebTeller.call(kind, body, Math.max(ms || 12000, 12000) + 8000).then(function(j){
    if (j && j.ok){ self._misses = 0; return j; }
    throw new Error("teller-miss");
  }).catch(function(e){
    self._misses++;
    if (e && (e.code === "rate_limited" || e.code === "not_granted")){
      WebTeller.markTired(); self.on = false;
      if (typeof toast === "function") toast(e.code === "rate_limited" ? "說書人累了，接下來由規則之書講述。" : "說書人沒有入座，旅程由規則之書講述。");
    }
    if (self._misses >= 4) self.on = false; /* 連續失手就安靜退場，整局改用規則引擎 */
    throw e;
  });
};
'''
W = open(web, encoding="utf-8").read()
assert W.count(OLD) == 1 and "WebTeller" not in W
W = W.replace(OLD, NEW)

SEAT = r'''
/* ===== apply28 · 網頁版說書人之席：規則之書，或用玩家自己的 Claude 帳號說故事 ===== */
(function(){
  function seatHtml(){
    var on = WebTeller.wanted();
    return "<p class='sys-note'>說書人替你把擲骰的結果說成故事。成敗、數值和獎勵永遠由規則之書決定，說書人只負責把話說好。</p>" +
      "<div class='skill-form tc-form'>" +
      "<div class='tc-choice' role='radiogroup' aria-label='由誰來說'>" +
      "<button type='button' class='btn" + (on ? " ghost" : "") + "' id='tw-off' role='radio' aria-checked='" + !on + "'>規則之書（預設）</button>" +
      "<button type='button' class='btn" + (on ? "" : " ghost") + "' id='tw-claude' role='radio' aria-checked='" + on + "'>用我的 Claude 帳號說故事</button></div>" +
      "<p class='sys-note'>選了 Claude 之後，說書人會用<b>你自己</b>的 Claude 帳號和額度，回應會比規則之書慢一點。第一次會跳出 Claude 的確認，按允許才會開始。說書人說不出話、額度用完或你沒有允許時，旅程會自動換回規則之書，照樣能走完。</p>" +
      "<div class='tc-actions'><button type='button' class='btn ghost' id='tw-test'>讓他試說一句</button></div>" +
      "<p class='sys-note' id='tw-status' role='status' aria-live='polite'></p></div>";
  }
  function status(t){ var el = document.getElementById("tw-status"); if (el) el.textContent = t; }
  function testOnce(){
    if (!WebTeller.available()){ status("這裡請不到說書人，旅程由規則之書講述。"); return; }
    status("說書人清了清喉嚨……");
    WebTeller.call("intent", { text:"我仔細觀察四周的霧", ctx:{ phase:"explore", inventory:[], all_items:[], npcs:[] } }, 30000)
      .then(function(j){
        if (j && j.ok && j.result && j.result.kind){ Teller._misses = 0; Teller.init(); status("說書人聽懂了，接下來的旅程由他來說。"); }
        else { Teller.on = false; status("說書人這次沒說好，旅程仍由規則之書講述，可以再試一次。"); }
      }, function(e){
        Teller.on = false;
        if (e && e.code === "not_granted") status("你沒有允許，旅程由規則之書講述。想改變心意，再按一次「用我的 Claude 帳號說故事」。");
        else if (e && e.code === "rate_limited") status("說書人累了（額度暫時用完），旅程由規則之書講述，晚點再試。");
        else status("說書人沒有回應，旅程仍由規則之書講述。");
      });
  }
  function openSeat(){
    openHomeModal("說書人之席", seatHtml());
    document.getElementById("tw-off").addEventListener("click", function(){
      WebTeller.setPref("off"); Teller.on = false; openSeat(); status("改由規則之書講述。");
    });
    document.getElementById("tw-claude").addEventListener("click", function(){
      WebTeller.setPref("claude"); openSeat(); testOnce();
    });
    document.getElementById("tw-test").addEventListener("click", testOnce);
  }
  function addIcon(){
    var grid = document.querySelector(".hall-icons");
    if (!grid || document.getElementById("btn-teller-seat")) return;
    var st = document.createElement("style");
    st.textContent = ".tc-choice{ display:flex; flex-wrap:wrap; gap:8px; margin-top:6px; } .tc-choice .btn{ flex:1 1 180px; }" +
      ".tc-actions{ display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; } .tc-actions .btn{ flex:1 1 150px; }";
    document.head.appendChild(st);
    var b = document.createElement("button");
    b.type = "button"; b.className = "hall-icon"; b.id = "btn-teller-seat";
    b.setAttribute("aria-label", "說書人之席：選擇由誰講述");
    b.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 42V26a12 12 0 0 1 24 0v16"/><path d="M8 42h32"/><circle cx="24" cy="12" r="5"/><path d="M18 30h12M18 35h12"/></svg>' +
      '<span class="hi-name">說書人之席</span><span class="hi-sub">由誰講述</span><span class="hi-plain">說書人設定</span>';
    b.addEventListener("click", openSeat);
    grid.appendChild(b);
  }
  window.openTellerSeat = openSeat;
  if (window.claude && typeof window.claude.use === "function"){
    window.claude.use("sample").then(function(s){
      if (!s) return;
      WebTeller.setSample(s);
      if (typeof Teller === "object") Teller.init();
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addIcon); else addIcon();
    }, function(){});
  }
})();
'''
ANCHOR = '\ndocument.addEventListener("DOMContentLoaded", init);\n</script>'
assert W.count(ANCHOR) == 1
W = W.replace(ANCHOR, SEAT + ANCHOR)
open(web, "w", encoding="utf-8").write(W)
print("ok web")
