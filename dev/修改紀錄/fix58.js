/* ============================================================
   v58 全遊戲介面共用規格（產品級一致，修成因不逐處補洞）：
   成因：11 個 style 區塊＋找貓後注入樣式各自定尺寸，卡片
   aspect-ratio/min-height 撐高、grid 不等高、按鈕規格漂移、
   hover 在觸控黏住、長字溢出。本層為最後注入的共用規格：
   1) 所有 grid 等高拉伸、卡片 flex 直欄、說明填滿、尾列貼底
   2) 按鈕/輸入/分頁統一高度與內距，主支線同規格
   3) 文字一律可斷行、min-width:0、圖片不溢出
   4) hover 只在可 hover 裝置、focus-visible 金框、disabled 明確
   5) 彈窗/抽屜 dvh 上限內捲動，手機 390 單欄或等分不擠
   ============================================================ */
(function(){
  if (document.getElementById("ui58-style")) return;
  var st = document.createElement("style");
  st.id = "ui58-style";
  st.textContent = [
    ":root{--ui-gap:10px;--ui-pad:12px;--ui-btn-h:48px;--ui-btn-pad:10px 14px;--ui-font:.96rem;--ui-small:.84rem}",
    "*,*::before,*::after{box-sizing:border-box!important}",
    "html,body{max-width:100%!important;overflow-x:hidden!important}",
    "img,svg,video{max-width:100%!important}",
    "button,input,select,textarea{font:inherit!important;min-width:0!important}",
    "input,select,textarea{font-size:1rem!important}",
    "select{color-scheme:dark!important;background:var(--paper-3)!important;color:var(--ink)!important;border:1px solid var(--line)!important}",
    "select option,select optgroup{background:#1b2b22!important;color:#ece1c6!important}",
    "select option:checked{background:#2a4234 linear-gradient(0deg,#2a4234,#2a4234)!important;color:#f2e8d0!important}",
    "select option:hover,select option:focus{background:#28452f!important;color:#f2e8d0!important}",
    "select:disabled,select option:disabled{background:#16241d!important;color:#8f8468!important;opacity:1!important}",
    /* 共用按鈕規格（狀態列小按鈕、屬性加減、背包格除外，另定） */
    ".btn,.choice-btn,.shop-btn,.dungeon-card,.hall-icon,.trial-gate,.suggest-card,.lvl-card,.avatar-opt,.sys-btn,.recap-controls .btn,.end-actions .btn{min-height:var(--ui-btn-h)!important;padding:var(--ui-btn-pad)!important;font-size:var(--ui-font)!important;line-height:1.45!important;overflow-wrap:anywhere!important}",
    ".btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:8px!important;text-align:center!important}",
    "button:disabled{opacity:.55!important;cursor:not-allowed!important;transform:none!important}",
    "button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--gold)!important;outline-offset:2px!important}",
    "@media (hover:none){.choice-btn:hover,.lvl-card:hover,.suggest-card:hover,.hall-icon:hover,.trial-gate:hover{transform:none!important}}",
    /* 所有卡片 grid：等高、內容填滿、尾列貼底 */
    ".cards,.lvl-grid,.suggest-grid,.shop-row,.dungeon-grid,.codex-grid,.hall-icons,.sys-slots,.sys-seats,.avatar-row,.choices{align-items:stretch!important;gap:var(--ui-gap)!important}",
    ".card,.lvl-card,.suggest-card,.shop-btn,.dungeon-card,.codex-card,.hall-icon,.sys-slot,.sys-seat,.avatar-opt{height:100%!important;min-width:0!important;display:flex!important;flex-direction:column!important}",
    ".lvl-card .desc,.suggest-card .stext,.dungeon-card .dc-desc,.sys-slot-desc,.codex-card .cd{flex:1 1 auto!important;overflow-wrap:anywhere!important}",
    ".suggest-card .smeta,.sys-seat .sys-btn,.codex-card .cn{margin-top:auto!important}",
    ".lvl-card{aspect-ratio:auto!important;min-height:0!important;justify-content:flex-start!important}",
    ".suggest-card{min-height:0!important}",
    ".shop-btn{align-items:flex-start!important;text-align:left!important;justify-content:flex-start!important}",
    ".hall-icon{align-items:center!important;justify-content:center!important;text-align:center!important}",
    ".avatar-opt{align-items:stretch!important;text-align:center!important}",
    ".codex-card{align-items:stretch!important;text-align:center!important}",
    /* 舞台/對話/狀態列主支線一致 */
    "#view-game .stage{height:min(46dvh,440px)!important;min-height:260px!important}",
    ".summon-stage,.mini-stage,.end-stage{height:min(36dvh,320px)!important;min-height:200px!important}",
    "#view-game .statusbar{display:flex!important;flex-wrap:wrap!important;align-items:center!important;gap:4px 10px!important;padding:7px 10px!important;font-size:var(--ui-small)!important;line-height:1.4!important}",
    "#view-game .statusbar button{min-height:36px!important;padding:4px 10px!important;font-size:.82rem!important}",
    "#view-game .dialogue,#view-game #cat-scene-info{padding:12px 14px!important;min-height:0!important;line-height:1.55!important;overflow-wrap:anywhere!important}",
    "#view-game .choices{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))!important}",
    "#view-game .inputrow{display:flex!important;gap:8px!important;margin-top:10px!important;align-items:stretch!important}",
    "#view-game .inputrow input{flex:1 1 auto!important;min-height:var(--ui-btn-h)!important;padding:10px 12px!important}",
    "#view-game .inputrow button{flex:0 0 auto!important;min-height:var(--ui-btn-h)!important;padding:0 18px!important;white-space:nowrap!important}",
    ".bubble{max-width:min(72%,340px)!important;overflow-wrap:anywhere!important}",
    /* 創角 */
    ".char-form input[type=text],.char-form textarea,.skill-form textarea,.skill-form input{width:100%!important;padding:11px 12px!important;min-height:48px!important}",
    ".alloc-rows{grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:7px!important;align-items:stretch!important}",
    ".alloc-cell{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:space-between!important;gap:2px!important;padding:8px 2px!important}",
    ".alloc-cell .pm{margin-top:auto!important}",
    ".alloc-cell .pm button{width:34px!important;height:36px!important;min-height:36px!important}",
    ".avatar-row{grid-template-columns:repeat(4,minmax(0,1fr))!important;max-height:min(52dvh,478px)!important;overflow-y:auto!important}",
    /* 大廳/系統/說書人/圖鑑/規矩彈窗與抽屜 */
    ".home-modal{padding:14px!important}",
    ".home-modal-card{width:min(760px,100%)!important;max-height:min(88dvh,900px)!important;overflow:auto!important;padding:18px!important;overflow-wrap:anywhere!important}",
    ".home-modal-head{display:flex!important;align-items:center!important;gap:12px!important}",
    ".home-modal-head h2{flex:1 1 auto!important;min-width:0!important;overflow-wrap:anywhere!important}",
    ".home-modal-close{flex:0 0 auto!important;width:46px!important;height:46px!important;min-height:46px!important;padding:0!important}",
    "#drawer{width:min(430px,100vw)!important;max-height:100dvh!important;overflow-y:auto!important}",
    ".drawer-head{display:flex!important;align-items:center!important;gap:8px!important}",
    ".drawer-head h2{flex:1 1 auto!important;min-width:0!important}",
    ".drawer-tabs,.sub-tabs{display:grid!important;gap:6px!important}",
    ".drawer-tabs{grid-template-columns:repeat(4,minmax(0,1fr))!important}",
    ".sub-tabs{grid-template-columns:repeat(auto-fit,minmax(64px,1fr))!important}",
    ".drawer-tabs button,.sub-tabs button{min-height:44px!important;padding:8px 4px!important;overflow-wrap:anywhere!important}",
    ".pack-grid{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:7px!important}",
    ".pack-slot{aspect-ratio:1/1!important;min-height:0!important;height:auto!important;padding:0!important}",
    ".equip-row{grid-template-columns:repeat(3,minmax(0,1fr))!important;align-items:stretch!important}",
    ".codex-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important}",
    ".sys-slots{grid-template-columns:repeat(auto-fill,minmax(min(100%,160px),1fr))!important}",
    ".sys-seats{grid-template-columns:repeat(3,minmax(0,1fr))!important}",
    ".sys-row{display:flex!important;flex-wrap:wrap!important;gap:8px!important;align-items:stretch!important}",
    ".sys-row .sys-btn{flex:1 1 160px!important}",
    /* 結局/回顧 */
    ".end-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:var(--ui-gap)!important;align-items:stretch!important}",
    ".end-actions .btn{width:100%!important;height:100%!important}",
    ".recap-caption{min-height:0!important;padding:14px 16px!important;overflow-wrap:anywhere!important}",
    ".recap-controls{display:flex!important;flex-wrap:wrap!important;gap:8px!important}",
    ".recap-controls .btn{flex:1 1 118px!important;max-width:none!important}",
    ".btn.big{font-size:1.08rem!important;padding:13px!important;width:100%!important}",
    ".hall-icon{min-height:142px!important;padding:16px 6px 12px!important;justify-content:flex-start!important}",
    ".trial-gate{padding:20px 16px 16px!important}",
    ".home-modal-card{display:flex!important;flex-direction:column!important;overflow:hidden!important}",
    ".home-modal-head{position:sticky!important;top:0!important;z-index:2!important;background:var(--paper)!important;padding-bottom:8px!important}",
    "#home-modal-body{overflow:auto!important;overscroll-behavior:contain!important;min-height:0!important}",
    "@media (min-width:641px){.hall-icons{grid-template-columns:repeat(4,minmax(0,1fr))!important;max-width:760px!important}#view-game #choices{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important}.shop-row{grid-template-columns:repeat(4,minmax(0,1fr))!important}.lvl-card{min-height:150px!important}}",
    "#view-game #choices>.hint-card,#view-game #choices>.suggest-grid,#view-game #choices>section,#view-game #choices>details{grid-column:1/-1!important}",
    ".actor .fig{max-height:92%!important}.actor img{max-height:100%!important;object-fit:contain!important}",
    ".hi-plain{min-height:2.6em!important}",
    ".toast{max-width:min(92vw,560px)!important;overflow-wrap:anywhere!important;pointer-events:none!important}",
    /* 支線審計 P1：行動區是上下堆疊容器，卡片格線才分欄（修找貓左右並排留白） */
    "#view-game #choices{display:flex!important;flex-direction:column!important;gap:8px!important}",
    "#view-game #choices>*{grid-column:1/-1!important;width:100%!important;min-width:0!important}",
    "#view-game #choices .cat-action-grid,#view-game .suggest-grid{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))!important;gap:8px!important;align-items:stretch!important}",
    "#view-game .dialogue{min-height:76px!important}",
    "#view-game .suggest-card{min-height:104px!important}",
    "#view-game .inputrow button{min-width:92px!important}",
    "#view-game summary,.skill-chip{min-height:44px!important;display:inline-flex!important;align-items:center!important}",
    "@media (max-height:720px){#view-game .stage{height:min(32dvh,300px)!important;min-height:200px!important}}",
    /* 封面/大廳不被版號遮擋 */
    "#view-home,.desk-scene{max-width:100%!important}",
    ".desk-scene{min-height:min(92dvh,800px)!important;padding:26px 14px 44px!important}",
    "@media (max-width:640px){",
    " :root{--ui-gap:8px;--ui-btn-h:46px;--ui-btn-pad:9px 11px;--ui-font:.94rem}",
    " #view-game .stage{height:38dvh!important;min-height:236px!important}",
    " .summon-stage,.mini-stage,.end-stage{height:30dvh!important;min-height:176px!important}",
    " #view-game .choices,#view-game .suggest-grid,.lvl-grid,.dungeon-grid,.sys-seats,.end-actions{grid-template-columns:minmax(0,1fr)!important}",
    " .shop-row{grid-template-columns:repeat(2,minmax(0,1fr))!important}",
    " .hall-icons{grid-template-columns:repeat(2,minmax(0,1fr))!important}",
    " .hall-icons>.hall-icon:last-child:nth-child(odd){grid-column:1/-1!important}",
    " .avatar-row{grid-template-columns:repeat(3,minmax(0,1fr))!important;max-height:46dvh!important}",
    " .codex-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px!important}",
    " .alloc-rows{gap:4px!important}.alloc-cell .pm button{width:28px!important}",
    " .home-modal{padding:8px!important}.home-modal-card{padding:14px 12px calc(16px + env(safe-area-inset-bottom,0px))!important;max-height:92dvh!important}",
    " .bubble{max-width:78%!important;right:4%!important}",
    " .recap-controls .btn{flex:1 1 30%!important;padding:9px 6px!important}",
    " .desk-scene{min-height:92dvh!important;padding:20px 10px 44px!important}",
    " #view-game .statusbar button{min-height:44px!important}",
    " #view-game .dialogue .d-sub,#view-game .choice-btn .note,#view-game .suggest-card .smeta{font-size:.82rem!important}",
    " #view-game .suggest-card{min-height:0!important}",
    " #view-game #choices .cat-action-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}",
    "}"
  ].join("\n");
  document.head.appendChild(st);
  /* 後注入樣式（找貓等）不得蓋過共用規格：保持本層在最後 */
  if (typeof MutationObserver === "function" && document.head){
    new MutationObserver(function(){
      if (document.head.lastElementChild !== st) document.head.appendChild(st);
    }).observe(document.head, { childList:true });
  }
})();

/* v58 圖鑑總數單一來源修正：成為過的人計入總進度 */
(function(){ if(typeof codexProgress!=="function"||typeof END_IDENTITIES==="undefined")return;
 var cp58=codexProgress; codexProgress=function(c){ var p=cp58(c); try{ var got=(c&&c.identities)||(typeof loadCodex==="function"?(loadCodex().identities||{}):{});
 p.total+=END_IDENTITIES.length; p.got+=END_IDENTITIES.filter(function(I){return got[I.id];}).length; }catch(e){} return p; }; })();
