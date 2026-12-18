/* 介面：書本封面、翻書轉場與放進書櫃。 */

function refreshPrevNote(){
  var prev = null, hasSave = false;
  try {
    hasSave = !!StorageAdapter.get(SAVE_KEY);
    prev = JSON.parse(StorageAdapter.get(PREV_KEY) || "null");
  } catch(e){}
  homeHasSave = hasSave;
  var blink = $("home-blink");
  if (blink) blink.textContent = hasSave ? "點擊任意處繼續冒險" : "點擊任意處開始";
  var nj = $("btn-new-journey");
  if (nj) nj.hidden = !hasSave;
  $("desk-scene").setAttribute("aria-label",
    hasSave ? "回響大陸：點擊任意處繼續冒險" : "回響大陸：點擊任意處開始");
  var pn = $("prev-note");
  if (prev){
    pn.hidden = false;
    pn.textContent = "前行者「" + prev.identity + "」，止於「" + prev.ending +
      "」（命運刻印 " + prev.seed + "）。霧中諾瓦，猶記其容。";
  } else pn.hidden = true;
  renderLobbyCodex();
  refreshHallSystems();
}

function reducedMotion(){
  return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

var pageTransTimers = [];

function pageTransitionTo(view, after){
  if (reducedMotion()){
    showView(view);
    if (after) after();
    window.scrollTo(0, 0);
    return;
  }
  var ov = $("page-transition");
  pageTransTimers.forEach(clearTimeout);
  pageTransTimers = [];
  ov.hidden = false;
  ov.classList.remove("in", "out");
  void ov.offsetWidth;
  ov.classList.add("in");
  pageTransTimers.push(setTimeout(function(){
    showView(view);
    if (after) after();
    window.scrollTo(0, 0);
    ov.classList.remove("in");
    ov.classList.add("out");
  }, 400));
  pageTransTimers.push(setTimeout(function(){
    ov.hidden = true;
    ov.classList.remove("in", "out");
  }, 820));
}

var bookOpening = false, bookOpenTimer = null, bookOpenDone = null;

var homeHasSave = false;

function diveIntoBook(done){
  if (bookOpening) return;
  var finish = function(){
    bookOpening = false;
    if (bookOpenTimer){ clearTimeout(bookOpenTimer); bookOpenTimer = null; }
    bookOpenDone = null;
    done();
    setTimeout(function(){ $("desk-scene").classList.remove("diving"); }, 60);
  };
  bookOpenDone = finish;
  if (reducedMotion()){ finish(); return; }
  bookOpening = true;
  $("desk-scene").classList.add("diving");
  bookOpenTimer = setTimeout(finish, 2150);
}

function startGameFromHome(){
  diveIntoBook(function(){
    showHallHome();
    showView("start");
    window.scrollTo(0, 0);
    var frame = document.querySelector("#view-start .book-frame");
    if (frame){
      frame.classList.remove("page-enter");
      void frame.offsetWidth;
      frame.classList.add("page-enter");
    }
  });
}

function continueFromHome(){
  diveIntoBook(function(){
    if (!loadGame()){
      showView("home");
      refreshPrevNote();
      toast("存檔讀取失敗，請重新開始。");
    }
  });
}

var shelfBusy = false, shelfTimer = null, shelfDone = null;

function buildShelf(){
  var rows = document.querySelectorAll("[data-shelf-row]");
  if (!rows.length || rows[0].children.length) return;
  var colors = ["#17352a","#3a2410","#4a2c14","#243447","#3d1f2a","#2c3a1e","#54401c","#1e2e3a","#402a3a"];
  var heights = [82,74,88,78,84,72,86,76,80,90,75,83,79];
  Array.prototype.forEach.call(rows, function(row, ri){
    var html = "", count = ri === 1 ? 16 : 18;
    for (var i = 0; i < count; i++){
      if (ri === 1 && i === 6) html += '<span class="shelf-slot" id="shelf-slot"></span>';
      html += '<span class="spine" style="height:' + heights[(i + ri * 3) % heights.length] +
        '%;background:' + colors[(i * 2 + ri) % colors.length] + '"></span>';
    }
    row.innerHTML = html;
  });
}

function shelfTransition(done){
  if (shelfBusy) return;
  if (reducedMotion()){ done(); return; }
  buildShelf();
  var ov = $("shelf-transition"), book = $("shelf-book"), slot = $("shelf-slot");
  if (!ov || !book || !slot){ done(); return; }
  $("shelf-book-img").src = ART.cover;
  ov.hidden = false;
  ov.classList.remove("play");
  void ov.offsetWidth;
  ov.classList.remove("leaving");
  var bh = book.offsetHeight || 1, bw = book.offsetWidth || 1;
  var cr = $("shelf-case").getBoundingClientRect(), sr = slot.getBoundingClientRect();
  var scale = Math.max(.12, sr.height / bh);
  /* 書背在空位裡的寬度 = 空位寬度：厚度換算回原尺寸 */
  var thick = Math.max(24, Math.min(bw * .4, (sr.width - 2) / scale));
  book.style.setProperty("--thick", thick.toFixed(1) + "px");
  book.style.setProperty("--shelf-dx", ((sr.left + sr.width / 2) - (cr.left + cr.width / 2)) + "px");
  book.style.setProperty("--shelf-dy", ((sr.top + sr.height / 2) - (cr.top + cr.height / 2)) + "px");
  book.style.setProperty("--shelf-scale", scale.toFixed(4));
  book.style.setProperty("--shelf-mid", Math.min(.8, (1 + scale) / 2).toFixed(4));
  shelfBusy = true;
  var finish = function(){
    if (!shelfBusy) return;
    shelfBusy = false; shelfDone = null;
    if (shelfTimer){ clearTimeout(shelfTimer); shelfTimer = null; }
    done();
    /* 封面已在底下就位，書櫃再慢慢淡出，不是一刀切換 */
    ov.classList.remove("show");
    ov.classList.add("leaving");
    setTimeout(function(){
      if (shelfBusy) return;
      ov.hidden = true;
      ov.classList.remove("play", "leaving");
    }, 520);
  };
  shelfDone = finish;
  void ov.offsetWidth;
  ov.classList.add("show");
  ov.classList.add("play");
  shelfTimer = setTimeout(finish, 2300);
}

function shelfMiniToast(){
  if (reducedMotion()) return;
  var old = document.querySelector(".shelf-mini");
  if (old) old.remove();
  var el = document.createElement("div");
  el.className = "shelf-mini";
  el.innerHTML = '<span class="mini-spine"></span><span>已放進書櫃</span>';
  document.body.appendChild(el);
  setTimeout(function(){ el.remove(); }, 1750);
}

function goTitle(){
  stopRecapPlay();
  closeDrawer();
  $("desk-scene").classList.remove("diving");
  shelfTransition(function(){
    refreshPrevNote();
    showView("home");
    window.scrollTo(0, 0);
  });
}



  /* v60 封面選1桌面石門：桌面場景 + 直式石門封面不裁切 + 標題對比。 */
  (function(){
     
    
    
  })();
