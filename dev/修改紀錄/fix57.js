
/* ============================================================
   v57 開局三卡版面重組（產品規格）：
   左旅人卡跨兩列、右天賦／世界異象上下堆疊，總高對齊，
   不再中右卡矮一截、下方留白。內容垂直分布，屬性貼底對齊。
   手機單欄依內容高度。主支線規格沿用 v56 不動。
   ============================================================ */
(function(){
  if (document.getElementById("ui57-style")) return;
  var st = document.createElement("style");
  st.id = "ui57-style";
  st.textContent = [
    "@media (min-width:641px){",
    " #summon-cards.cards{display:grid!important;grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr)!important;grid-template-rows:1fr 1fr!important;align-items:stretch!important;gap:10px!important}",
    " #summon-cards .card{height:100%!important;min-height:0!important}",
    " #summon-cards .card:nth-child(1){grid-column:1!important;grid-row:1/3!important}",
    " #summon-cards .card:nth-child(2){grid-column:2!important;grid-row:1!important}",
    " #summon-cards .card:nth-child(3){grid-column:2!important;grid-row:2!important}",
    " #summon-cards .card .face{height:100%!important;box-sizing:border-box!important}",
    " #summon-cards .card .front{height:100%!important;box-sizing:border-box!important;display:flex!important;flex-direction:column!important}",
    /* 旅人卡：肖像名稱置頂、來歷特質居中、屬性貼底 */
    " #summon-cards .card:nth-child(1) .front{justify-content:flex-start!important;gap:7px!important}",
    " #summon-cards .card:nth-child(1) .desc{display:flex!important;flex-direction:column!important;flex:1 1 auto!important;gap:8px!important}",
    " #summon-cards .card:nth-child(1) .summon-bg{margin-top:2px!important}",
    " #summon-cards .card:nth-child(1) .summon-meta{margin-top:2px!important}",
    " #summon-cards .card:nth-child(1) .summon-stats{margin-top:auto!important}",
    /* 天賦／異象：內容垂直置中分布，不空洞 */
    " #summon-cards .card:nth-child(2) .front,#summon-cards .card:nth-child(3) .front{justify-content:center!important;gap:8px!important;padding-top:16px!important;padding-bottom:16px!important}",
    " #summon-cards .card:nth-child(2) .desc,#summon-cards .card:nth-child(3) .desc{margin:0!important}",
    " #summon-cards .card:nth-child(2) .summon-lines,#summon-cards .card:nth-child(3) .summon-lines{gap:5px!important}",
    "}",
    "@media (max-width:640px){",
    " #summon-cards.cards{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:none!important;gap:8px!important}",
    " #summon-cards .card{grid-column:auto!important;grid-row:auto!important;height:auto!important}",
    " #summon-cards .card .face,#summon-cards .card .front{height:auto!important}",
    " #summon-cards .card:nth-child(2) .front,#summon-cards .card:nth-child(3) .front{justify-content:flex-start!important}",
    "}"
  ].join("\n");
  document.head.appendChild(st);
})();
