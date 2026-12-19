/* 結算小說：請說書人把一輪寫成短篇。 */


/* ===== 擴充（三十六）· 結算頁：請說書人把這一輪寫成小說 ===== */
var NovelDesk = (function(){
  var cache = {}, busy = null;
  var LABEL = "✒ 請說書人把這一輪寫成小說", LABEL_READY = "✒ 翻開這一輪的小說", LABEL_BUSY = "✒ 說書人正在寫這一輪的小說……";
  var OUT = { crit:"大成功", success:"成功", fail:"失敗", fumble:"大失敗" };
  var FAIL = {
    file:"直接打開這本書時，說書人不在場。請從說書人的伺服器開啟本機版，再到大廳的說書人之席請他入席。",
    off:"說書人之席還空著。請一位說書人入席後，再回來按一次。",
    nokey:"說書人還沒拿到金鑰。請到說書人之席填好，再回來按一次。",
    key:"說書人的金鑰不對，請到說書人之席檢查。",
    model:"找不到說書人用的名號，請到說書人之席按「列出可用的名號」重新挑一個。",
    nomodel:"自己電腦上的服務裡還沒有任何模型，請先裝好一個。",
    net:"連不上說書人。如果用的是自己電腦上的說書人，請先把它打開。",
    timeout:"說書人寫了太久，這次沒寫完。可以再試一次，或換一位手腳快一點的說書人。",
    busy:"說書人太忙了（額度暫時用完），晚一點再試。",
    not_granted:"你沒有允許，說書人沒有入席。",
    empty:"這一輪還沒有可以寫的事。",
    bad:"說書人這次寫的稿子和這一輪發生的事對不上，書沒有收下。可以再請他寫一次。"
  };
  function key(){ return (typeof S === "object" && S) ? [S.seed, S.mode || "main", S.ending, S.turnsUsed, S.charName, (S.log || []).length].join("|") : ""; }
  function noDigits(t){ return String(t || "").replace(/[+\-−]?\s*\d+(\s*\/\s*\d+)?/g, "").replace(/[（(]\s*[）)]/g, "").replace(/\s+/g, " ").trim(); }
  function source(){
    var met = Object.keys(NPCS).filter(function(id){ return S.metNpc && S.metNpc[id]; }).map(function(id){ return NPCS[id].name; });
    var absent = REGIONS.filter(function(r){ return (S.regions || []).indexOf(r.id) < 0; }).map(function(r){ return r.guardian; });
    var list = (recapScenes && recapScenes.length) ? recapScenes : buildRecapScenes();
    var scenes = list.slice(0, 40).map(function(s){
      return { title:noDigits(String(s.title || "").replace(/^第\s*\d+\s*幕\s*·\s*/, "")),
        action:s.action ? safeQuote(String(s.action).replace(/^你：/, "")).slice(0, 80) : "",
        outcome:OUT[s.outcome] || "",
        text:String(s.text || "").slice(0, 240),
        changes:(s.deltas || []).slice(0, 4).map(noDigits).filter(Boolean) };
    });
    return { traveler:{ name:S.charName, bg:S.charBg, traits:(S.traits || []).map(function(t){ return t.name; }), weakness:S.weakness ? S.weakness.name : "" },
      mode:S.mode === "tavern" ? "tavern" : "main", route:(S.regions || []).map(regionName), npcs_met:met, absent_guardians:absent,
      scenes:scenes, ending:{ title:$("end-title").textContent, text:String($("end-story").textContent || "").slice(0, 500) } };
  }
  function refresh(){
    var b = document.getElementById("btn-novel"); if (!b) return;
    var k = key();
    b.textContent = cache[k] ? LABEL_READY : (busy && busy.k === k ? LABEL_BUSY : LABEL);
    b.classList.toggle("novel-on", !!(cache[k] || (typeof Teller === "object" && Teller.on)));
  }
  function modal(html){ openHomeModal("這一輪的小說", "<div class='novel-desk'>" + html + "</div>"); }
  function waiting(){ return !!document.getElementById("nv-wait") && !$("home-modal").hidden; }
  function on(id, fn){ var el = document.getElementById(id); if (el) el.addEventListener("click", fn); }
  function fallbackBtns(extra){ return "<div class='tc-actions'>" + (extra || "") + "<button type='button' class='btn ghost' id='nv-recap'>改翻故事回顧</button></div>"; }
  function bindFallback(){
    on("nv-recap", function(){ closeHomeModal(); openRecap(); });
    on("nv-retry", start);
    on("nv-seat", function(){ if (typeof window.openTellerSeat === "function") window.openTellerSeat(); });
  }
  function pending(){ modal("<p class='sys-note' id='nv-wait' role='status' aria-live='polite'>說書人正在照這一輪的紀錄提筆……寫一篇小說比說一句話久得多。可以先關掉這個視窗，寫好了會提醒你。</p>"); }
  function plainText(n){ return n.title + "\n\n" + n.chapters.map(function(c){ return c.title + "\n\n" + c.text; }).join("\n\n") + "\n"; }
  function show(n){
    modal("<article class='novel-book'><h3 class='novel-title'>" + esc(n.title) + "</h3>" +
      n.chapters.map(function(c){ return "<h4>" + esc(c.title) + "</h4>" + c.text.split(/\n+/).map(function(p){ return "<p>" + esc(p) + "</p>"; }).join(""); }).join("") +
      "</article><p class='sys-note'>這篇小說由說書人照這一輪的紀錄寫成，成敗與結局以規則之書為準。</p>" +
      "<div class='tc-actions'><button type='button' class='btn' id='nv-copy'>複製全文</button><button type='button' class='btn ghost' id='nv-save'>存成文字檔</button><button type='button' class='btn ghost' id='nv-again'>請說書人重寫</button></div>" +
      "<p class='sys-note' id='nv-status' role='status' aria-live='polite'></p>");
    var st = function(t){ var el = document.getElementById("nv-status"); if (el) el.textContent = t; };
    on("nv-copy", function(){
      var t = plainText(n), done = function(){ st("已複製全文。"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function(){ fallbackCopy(t); done(); });
      else { fallbackCopy(t); done(); }
    });
    /* 擴充（三十七）· 存檔可以換成別的做法（網頁版用頁面的存檔能力），拿不到就收起按鈕 */
    var sv = document.getElementById("nv-save");
    if (sv && NovelDesk.canSave === false) sv.hidden = true;
    on("nv-save", function(){
      var fname = (n.title.replace(/[\\/:*?"<>|]/g, "") || "回響大陸") + ".txt";
      if (typeof NovelDesk.saveFile === "function"){
        NovelDesk.saveFile(fname, plainText(n)).then(function(){ st("已經存成文字檔。"); }, function(e){
          var c = e && e.code;
          st(c === "declined" ? "沒有存檔。想留下來，可以再按一次或改用「複製全文」。"
            : c === "rate_limited" ? "存檔的確認還開著，稍等一下再試。"
            : "這裡沒辦法存檔，請改用「複製全文」。");
        });
        return;
      }
      try {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([plainText(n)], { type:"text/plain;charset=utf-8" }));
        a.download = (n.title.replace(/[\\/:*?"<>|]/g, "") || "回響大陸") + ".txt";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        st("已經存成文字檔。如果沒有出現存檔，請改用「複製全文」。");
      } catch (e){ st("這裡沒辦法存檔，請改用「複製全文」。"); }
    });
    on("nv-again", function(){ delete cache[key()]; refresh(); start(); });
  }
  function fail(code){
    var msg = FAIL[code] || FAIL.bad;
    var extra = (/^(off|nokey|key|model|nomodel)$/.test(code || "") && typeof window.openTellerSeat === "function")
      ? "<button type='button' class='btn' id='nv-seat'>打開說書人之席</button>" : "";
    if (!/^(file|off|nokey|empty)$/.test(code || "")) extra += "<button type='button' class='btn" + (extra ? " ghost" : "") + "' id='nv-retry'>再試一次</button>";
    modal("<p class='sys-note' role='status'>" + esc(msg) + "</p><p class='sys-note'>這一輪的故事仍然可以在「故事回顧」逐頁翻閱。</p>" + fallbackBtns(extra));
    bindFallback();
  }
  function start(){
    var k = key();
    if (busy && busy.k === k){ pending(); return; }
    var src;
    try { src = source(); } catch (e){ fail("bad"); return; }
    busy = { k:k }; refresh(); pending();
    Promise.resolve().then(function(){ return NovelDesk.request(src); })
      .then(function(r){ return r; }, function(){ return { ok:false, error:"net" }; })
      .then(function(r){
        busy = null;
        var endShown = key() === k && !$("view-end").hidden;
        if (r && r.ok && r.novel && r.novel.chapters && r.novel.chapters.length){
          cache[k] = r.novel; refresh();
          if (waiting()) show(r.novel); else if (endShown) toast("小說寫好了，按「翻開這一輪的小說」閱讀。");
        } else {
          refresh();
          if (waiting()) fail(r && r.error); else if (endShown) toast("說書人這次沒寫成小說，可以再請他一次。");
        }
      });
  }
  function open(){
    var k = key();
    if (cache[k]) return show(cache[k]);
    if (busy && busy.k === k) return pending();
    NovelDesk.gate(start);
  }
  
  
  
  (function(){
    
    registerHookStage("updateEndButtons", "teller/novel:updateEndButtons#1", 37.000, function(next){
      return function(){ var r = next.apply(this, arguments); refresh(); return r; };
    });
    function bind(){ var b = document.getElementById("btn-novel"); if (b && !b.__nv){ b.__nv = 1; b.addEventListener("click", open); } }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind); else bind();
  })();
  return { open:open, start:start, refresh:refresh, fail:fail, modal:modal, on:on,
    fallbackBtns:fallbackBtns, bindFallback:bindFallback, FAIL:FAIL, source:source, request:null, gate:null };
})();

/* 本機版：交給同一台電腦上的說書人伺服器 */
NovelDesk.gate = function(go){ go(); };

NovelDesk.requestCore = function(src){
  if (!/^https?:$/.test(location.protocol) || typeof fetch !== "function") return Promise.resolve({ ok:false, error:"file" });
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return Promise.resolve({ ok:false, error:"off" });
  return Teller._fetch("/api/teller/health", null, 4000).then(function(h){
    if (!h || !h.ok) return { ok:false, error:"off" };
    return Teller._fetch("/api/teller/novel", src, h.slow ? 450000 : 200000);
  }).catch(function(e){ return { ok:false, error:(e && e.name === "AbortError") ? "timeout" : "net" }; });
};

/* 公開入口單一定義：離席閘門（leave）→ BYOK 直連（byok）→ server Core。
   stage 未註冊時等同該層尚不存在。 */
NovelDesk.request = function(src){
  if (typeof TellerPipeline === "object" && TellerPipeline.isOff && TellerPipeline.isOff())
    return Promise.resolve({ ok:false, error:"off" });
  if (typeof TellerPipeline === "object" && TellerPipeline.byokConfigured &&
      TellerPipeline.byokConfigured() && TellerPipeline.novelByok)
    return TellerPipeline.novelByok(src);
  return NovelDesk.requestCore.apply(this, arguments);
};


