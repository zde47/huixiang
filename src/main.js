/* 唯一進入點：版號、初始化與事件綁定。 */
var GAME_VERSION = "v63";
if (typeof window !== "undefined") window.GAME_VERSION = GAME_VERSION;

/* ---------- 初始化 ---------- */
function randomSeed(){
  var s = "ECHO-";
  for (var i = 0; i < 6; i++) s += Math.floor(Math.random() * 10);
  return s;
}

function init(){
  $("desk-bg").src = ART.desk;
  $("book-cover-img").src = ART.cover;
  $("desk-zoom").insertAdjacentHTML("beforeend", regionParticles("forest"));
  $("start-stage").insertAdjacentHTML("afterbegin",
    artImg(ART.cover, "cover-img") + regionParticles("forest"));
  $("desk-scene").addEventListener("click", function(e){
    if (e.target.closest && e.target.closest("#btn-new-journey")) return;
    if (bookOpening && bookOpenDone){ bookOpenDone(); return; }
    if (homeHasSave) continueFromHome();
    else startGameFromHome();
  });
  $("desk-scene").addEventListener("keydown", function(e){
    if (e.key !== "Enter" && e.key !== " ") return;
    if (e.target.closest && e.target.closest("#btn-new-journey")) return;
    e.preventDefault();
    if (bookOpening && bookOpenDone){ bookOpenDone(); return; }
    if (homeHasSave) continueFromHome();
    else startGameFromHome();
  });
  $("btn-new-journey").addEventListener("click", function(e){
    e.stopPropagation();
    startGameFromHome();
  });
  $("btn-to-title").addEventListener("click", goTitle);
  $("btn-trial-gate").addEventListener("click", function(){ pendingNewTraveler = false; openHallCreate(false); });
  $("btn-hall-back").addEventListener("click", function(){ showHallHome(); window.scrollTo(0, 0); });
  $("btn-shelf-home").addEventListener("click", goTitle);
  $("shelf-transition").addEventListener("click", function(){
    if (shelfDone) shelfDone();
  });
  $("btn-codex-lobby").addEventListener("click", function(){ openHomeModal("殘響圖鑑", codexHtml()); });
  $("btn-help-lobby").addEventListener("click", function(){ openHomeModal("書中規矩", HELP_HTML); });
  $("home-modal-close").addEventListener("click", closeHomeModal);
  $("home-modal-backdrop").addEventListener("click", closeHomeModal);
  document.addEventListener("keydown", function(e){
    if (e.key === "Escape" && !$("home-modal").hidden) closeHomeModal();
  });
  $("btn-quests").addEventListener("click", openQuests);
  $("btn-safebox").addEventListener("click", openSafebox);
  $("btn-travelers").addEventListener("click", openTravelers);
  $("btn-grace").addEventListener("click", openGraceShop);
  $("btn-authority").addEventListener("click", function(){ AUTH_V = null; openAuthority(); });
  $("avatar-label").textContent = "選一張牌面（你的形象，共 " + IDENTITIES.length + " 張，可捲動）";
  var picker = $("avatar-picker");
  picker.innerHTML = IDENTITIES.map(function(it){
    var best = ATTRS.slice().sort(function(a,b){ return it.stats[b] - it.stats[a]; })[0];
    return '<button type="button" class="avatar-opt' + (it.id === selectedAvatar ? " selected" : "") +
      '" data-avatar="' + it.id + '" aria-pressed="' + (it.id === selectedAvatar) + '">' +
      '<span class="fig" style="display:block">' + playerArt(it.id) + "</span>" + esc(it.name) +
      "<small>擅長" + ATTR_NAME[best] + '<span class="ao-k"> · 起始道具</span><span class="ao-it">〈' + esc(it.item) + "〉</span></small></button>";
  }).join("");
  Array.prototype.forEach.call(picker.querySelectorAll("[data-avatar]"), function(btn){
    btn.addEventListener("click", function(){
      selectedAvatar = btn.getAttribute("data-avatar");
      var picked = null;
      IDENTITIES.forEach(function(it){ if (it.id === selectedAvatar) picked = it; });
      /* 牌面數值接上屬性分配；玩家自己動過配點就保留，不再蓋掉 */
      if (picked && !ALLOC_TOUCHED) setAllocFromStats(picked.stats);
      else if (picked) toast("你自己分配的屬性點保留不變。");
      Array.prototype.forEach.call(picker.querySelectorAll("[data-avatar]"), function(b){
        var on = b.getAttribute("data-avatar") === selectedAvatar;
        b.classList.toggle("selected", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
  });
  $("btn-enter").addEventListener("click", function(){
    showView("game");
    /* 開場（主神退去、霧縫裡的家門）先單獨顯示一頁，玩家按下才進第一區；
       以前會直接蓋過去，只留在日誌裡（擴充六十六） */
    try {
      var st = (S && S.story) || [], hi = -1;
      for (var i = st.length - 1; i >= 0; i--){ if (st[i].k === "h"){ hi = i; break; } }
      if (S && S.mode !== "tavern" && hi >= 0 && st[hi].t === "召喚"){
        var ns = st.slice(hi + 1).filter(function(e){ return e.k === "n"; });
        if (ns.length > 1){
          ns[0].t = ns.map(function(e){ return e.t; }).join("\n\n");
          S.story = st.slice(0, hi + 1).concat([ns[0]], st.slice(hi + 1).filter(function(e){ return e.k !== "n"; }));
        }
        S.phase = "interlude"; S.awaiting = false;
        S._openingStage = true; /* 開場頁舞台只有霧（story/scenes.js） */
        renderAll();
        renderChoices([{ label:"走進霧裡", primary:true, fn:function(){ presentInterlude(true); } }]);
        return;
      }
    } catch (e){}
    presentInterlude(true);
  });
  $("drawer-close").addEventListener("click", closeDrawer);
  $("drawer-backdrop").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeDrawer(); });
  Teller.init();
  /* 開發者工具（?dev=1）由 dev/devPanel.js 自行掛載與綁定 */
  renderAlloc();
  renderLobbyCodex();
  Array.prototype.forEach.call(document.querySelectorAll("[data-tab]"), function(b){
    b.addEventListener("click", function(){ switchDrawerTab(b.getAttribute("data-tab")); });
  });
  switchDrawerTab("pack");
  refreshPrevNote();
  var initTraveler = activeTraveler(loadMeta());
  if (initTraveler) prefillFromTraveler(initTraveler);
  refreshHallSystems();
  $("btn-summon").addEventListener("click", function(){
    var nameEl = $("char-name"), bgEl = $("char-bg");
    if (((nameEl && !nameEl.value.trim()) || (bgEl && !bgEl.value.trim())) && !$("btn-summon").dataset.emptyOk){
      $("btn-summon").dataset.emptyOk = "1";
      toast("名字或來歷留空，將以「無名旅人」出發。再按一次接受召喚確認。");
      if (nameEl && !nameEl.value.trim()) nameEl.focus({ preventScroll:true });
      return;
    }
    delete $("btn-summon").dataset.emptyOk;
    var v = $("seed-input").value.trim();
    var isNew = pendingNewTraveler;
    pendingNewTraveler = false;
    S = null;
    newRun(v || randomSeed(), currentCharInput(), { newTraveler:isNew });
    window.scrollTo(0, 0);
  });
  /* 放棄本輪確認流程只保留 story/understand.js 一套。 */
  $("btn-to-hall").addEventListener("click", function(){
    goHome();
    toast("這一趟路先停在這裡。在大廳按「接著走這一趟路」就能回來。");
  });
  document.addEventListener("click", function(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest("[data-sub]") : null;
    if (b) switchDrawerSub(b.getAttribute("data-sub"));
  });
  $("free-send").addEventListener("click", handleFree);
  var composing = false, composedAt = 0;
  var freeInput = $("free-input");
  freeInput.addEventListener("compositionstart", function(){ composing = true; });
  freeInput.addEventListener("compositionend", function(){ composing = false; composedAt = Date.now(); });
  freeInput.addEventListener("keydown", function(e){
    if (e.key !== "Enter") return;
    /* 中文輸入法選字/確認的 Enter 不能送出：Chrome 組字中 isComposing=true，
       Safari 先 compositionend 才 keydown，用短時間窗擋下，避免半句話被送出。 */
    if (composing || e.isComposing || e.keyCode === 229) return;
    if (Date.now() - composedAt < 80) return;
    e.preventDefault();
    handleFree();
  });
  $("btn-copy2").addEventListener("click", function(){ copyRecord($("copy-status2")); });
  $("btn-again").addEventListener("click", function(){
    if (S && S.mode === "tavern"){ startTavern(S.quest); return; }
    var ch = currentCharInput();
    newRun(randomSeed(), ch);
    window.scrollTo(0, 0);
  });
  $("btn-sameseed").addEventListener("click", function(){
    var sd = S ? S.seed : randomSeed();
    var ch = currentCharInput();
    newRun(sd, ch);
    window.scrollTo(0, 0);
  });
  $("btn-recap").addEventListener("click", openRecap);
  $("btn-home").addEventListener("click", function(){ goHome(true); });
  $("btn-newchar").addEventListener("click", function(){
    if (loadMeta().travelers.length >= 3){
      goHome();
      toast("眾魂之座已滿（最多 3 名旅人），先到「眾魂之座」移除或切換。");
      return;
    }
    pendingNewTraveler = true;
    goHome();
    $("char-name").value = "";
    $("char-bg").value = "";
    $("seed-input").value = "";
    ALLOC = { "力":11, "敏":11, "智":12, "魅":11, "感":11 }; ALLOC_TOUCHED = false;
    renderAlloc();
    openHallCreate(true);
  });
  $("recap-prev").addEventListener("click", function(){ recapGo(-1); });
  $("recap-next").addEventListener("click", function(){ recapGo(1); });
  $("recap-skip").addEventListener("click", function(){
    stopRecapPlay();
    recapStepTo(recapScenes.length - 1);
  });
  $("recap-close").addEventListener("click", function(){
    stopRecapPlay();
    pageTransitionTo("end");
  });
  $("recap-play").addEventListener("click", function(){
    if (recapTimer){ stopRecapPlay(); return; }
    if (recapIdx >= recapScenes.length - 1) recapIdx = 0;
    renderRecap();
    $("recap-play").textContent = "暫停閱讀";
    recapTimer = setInterval(function(){
      if (recapIdx >= recapScenes.length - 1){ stopRecapPlay(); return; }
      recapStepTo(recapIdx + 1);
      if (recapIdx >= recapScenes.length - 2) setTimeout(stopRecapPlay, 650);
    }, 3600);
  });
  document.addEventListener("keydown", function(e){
    if ($("view-recap").hidden) return;
    if (e.key === "ArrowRight") recapGo(1);
    else if (e.key === "ArrowLeft") recapGo(-1);
    else if (e.key === "Escape"){ stopRecapPlay(); pageTransitionTo("end"); }
  });
}


/* ============================================================
   擴充（五十二）：版號顯示——同步更新的依據
   一、版號單一來源常數 GAME_VERSION，兩份 html 一致；
       之後每次擴充只改這一處（編號＋日期）。
   二、封面／大廳角落小字顯示，方便截圖對版。
   三、說書人之席（設定）與書中規矩頁尾顯示完整版號，
       組員以版號確認同步；Pages 快取時對版號判斷新舊。
   玩家可見、低調呈現，不堆開發術語。不動存檔與玩法。
   ============================================================ */


/* 經全域 init 呼叫，讓 installHooks 的 dispatcher（artExtra stage）生效 */
document.addEventListener("DOMContentLoaded", function(){ init(); });
