/* ============================================================
   擴充（五十二）：版號顯示——同步更新的依據
   一、版號單一來源常數 GAME_VERSION，兩份 html 一致；
       之後每次擴充只改這一處（編號＋日期）。
   二、封面／大廳角落小字顯示，方便截圖對版。
   三、說書人之席（設定）與書中規矩頁尾顯示完整版號，
       組員以版號確認同步；Pages 快取時對版號判斷新舊。
   玩家可見、低調呈現，不堆開發術語。不動存檔與玩法。
   ============================================================ */

var GAME_VERSION = "擴充（五十二）· 2026-12-17";
window.GAME_VERSION = GAME_VERSION;

(function(){
  function badge(){
    if (document.getElementById("game-version")) return;
    var el = document.createElement("div");
    el.id = "game-version";
    el.textContent = GAME_VERSION;
    el.setAttribute("aria-label", "版本：" + GAME_VERSION);
    el.style.cssText = "position:fixed;right:10px;bottom:8px;z-index:60;" +
      "font-size:11px;letter-spacing:.08em;color:rgba(232,220,188,.55);" +
      "text-shadow:0 1px 3px rgba(0,0,0,.8);pointer-events:none;" +
      "font-family:inherit;user-select:none;";
    document.body.appendChild(el);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", badge);
  else badge();

  /* 設定頁尾版號：說書人之席與書中規矩開啟時附上 */
  var prevOpen = window.openHomeModal;
  if (typeof prevOpen === "function"){
    window.openHomeModal = function(title, bodyHtml){
      if ((title === "說書人之席" || title === "書中規矩") &&
          String(bodyHtml).indexOf("game-version-note") < 0){
        bodyHtml += "<p class='sys-note game-version-note' " +
          "style='margin-top:14px;opacity:.65;font-size:.82em'>" +
          "這一版：" + GAME_VERSION +
          "。和組員對版時看這裡；若與最新版不同，請重新整理頁面。</p>";
      }
      return prevOpen(title, bodyHtml);
    };
  }
})();
