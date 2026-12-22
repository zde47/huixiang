/* 介面：劇情文字像霧一樣一字一字浮現；點一下或按鍵立刻整段顯示。 */


/* ============================================================
   擴充（六十七）：文字從霧裡浮現
   - 對話框的劇情文字（.d-text）換成新段落時，一個字一個字從模糊、
     半透明慢慢變清楚；整段大約兩秒半內顯示完，長段落會自動加快。
   - 顯示中點一下畫面任何地方，或按 Enter／空白鍵／Esc：整段立刻顯示完，
     這一下不會按到選項；再按一下才是真的操作。
   - 顯示中，選項按鈕、骰子結果、數值變化先淡下去，文字出完才出現。
   - 系統設定「減少動態效果」、或在「霧中之路」面板切成「直接顯示」時，
     文字整段直接出現。
   - AI 說書人串流時，文字是一直往後長的：已經出現的字不重來，只接著浮現新的字。
   - renderDialogue 每次重畫都會把文字蓋回純文字；這裡記住開始時間，
     用負的動畫延遲接續，重畫不會讓動畫從頭再來。
   只改顯示方式，不改文字內容、判定與流程。
   ============================================================ */

var FogText = (function(){
  var KEY = "hx_text_instant";
  var DUR = 520;                 /* 一個字從霧裡變清楚要多久 */
  var cur = { text:"", start:0, from:0, step:20, done:true };
  var timer = null;

  function instantPref(){ try { return StorageAdapter.get(KEY) === "1"; } catch (e){ return false; } }
  function reduced(){
    if (typeof window === "undefined" || !window.matchMedia) return true;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches || instantPref();
  }
  function stepFor(n){ return Math.max(12, Math.min(30, Math.round(2400 / Math.max(1, n)))); }
  function escCh(c){ return c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c; }
  function box(){ return document.querySelector("#dialogue .d-text"); }
  function setRevealing(on){
    if (document.body) document.body.classList.toggle("fog-revealing", !!on);
  }
  function finish(){
    if (timer){ clearTimeout(timer); timer = null; }
    if (cur.done) return;
    cur.done = true;
    var b = box();
    if (b && b.textContent === cur.text) b.textContent = cur.text;
    setRevealing(false);
  }
  function apply(){
    var b = box();
    if (!b){ setRevealing(false); return; }
    var text = b.textContent || "";
    var now = Date.now();
    if (!text || reduced()){ cur = { text:text, start:now, from:0, step:20, done:true }; setRevealing(false); return; }
    if (text !== cur.text){
      if (cur.text && text.indexOf(cur.text) === 0){
        /* 串流：文字往後長。還在浮現就接著浮現；已經出完，就只讓新長出來的字浮現 */
        if (cur.done) cur = { text:text, start:now, from:Array.from(cur.text).length, step:20, done:false };
        else cur.text = text;
      } else {
        cur = { text:text, start:now, from:0, step:stepFor(Array.from(text).length), done:false };
      }
    }
    if (cur.done){ setRevealing(false); return; }
    var chars = Array.from(text), elapsed = now - cur.start, html = "";
    for (var i = 0; i < chars.length; i++){
      if (i < cur.from){ html += escCh(chars[i]); continue; }
      if (chars[i] === "\n"){ html += "\n"; continue; }
      html += '<span class="fog-ch" style="animation-delay:' + ((i - cur.from) * cur.step - elapsed) + 'ms">' + escCh(chars[i]) + "</span>";
    }
    b.innerHTML = html;
    setRevealing(true);
    var left = (chars.length - cur.from - 1) * cur.step + DUR - elapsed;
    if (timer) clearTimeout(timer);
    timer = setTimeout(finish, Math.max(0, left));
  }
  function revealing(){ return !cur.done; }
  function toggleHtml(){
    var on = !instantPref();
    return '<p class="sans fog-pref" style="font-size:.8rem;color:var(--ink-soft);margin:8px 0 0">劇情文字：' +
      '<button type="button" class="btn ghost fog-toggle" data-fog-toggle="1">' + (on ? "慢慢浮現（點一下改成直接顯示）" : "直接顯示（點一下改成慢慢浮現）") + "</button></p>";
  }
  function setInstant(v){ try { StorageAdapter.set(KEY, v ? "1" : "0"); } catch (e){} }
  return { apply:apply, finish:finish, revealing:revealing, toggleHtml:toggleHtml, setInstant:setInstant, instantPref:instantPref };
})();


/* 對話框每次畫完，接著讓新文字浮現 */
(function(){
  if (typeof renderDialogue !== "function") return;
  registerHookStage("renderDialogue", "ui/fogText:renderDialogue#1", 90.000, function(next){
    return function(){
      var r = next.apply(this, arguments);
      try { FogText.apply(); } catch (e){}
      return r;
    };
  });
})();


/* 顯示中：點一下、按 Enter／空白鍵／Esc 先把整段顯示完，這一下不算操作 */
(function(){
  if (typeof document === "undefined") return;
  function typingTarget(t){ return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable); }
  document.addEventListener("click", function(e){
    var t = e.target;
    if (t && t.closest && t.closest("[data-fog-toggle]")){
      FogText.setInstant(!FogText.instantPref());
      t.textContent = FogText.instantPref() ? "直接顯示（點一下改成慢慢浮現）" : "慢慢浮現（點一下改成直接顯示）";
      FogText.finish();
      return;
    }
    if (!FogText.revealing()) return;
    FogText.finish();
    /* 程式觸發的點擊（測試、自動操作）照常往下走；玩家真的點的這一下只用來顯示完整段 */
    if (e.isTrusted && !typingTarget(t)){ e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener("keydown", function(e){
    if (!FogText.revealing() || typingTarget(e.target)) return;
    if (e.key === "Enter" || e.key === " " || e.key === "Escape"){
      FogText.finish();
      if (e.isTrusted){ e.preventDefault(); e.stopPropagation(); }
    }
  }, true);
})();
